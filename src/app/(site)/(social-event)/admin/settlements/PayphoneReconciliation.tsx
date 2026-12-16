"use client";

import { useEffect, useState } from "react";
import { FileUp } from "lucide-react";
import { isAxiosError } from "axios";
import { eventApi } from "@/api/event.api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readPayphoneGlobalReport, type PayphoneReportEntry as Entry } from "./payphone-global-report";

type EventOption = { id: string; title: string; user: { username: string } | null };
type Result = Entry & (
  { status: "reconciled" | "already_reconciled" | "out_of_scope" | "not_found" } |
  { status: "difference"; settlementId: string; expectedProcessingCents: number; reportReference: string }
);
type Batch = { reference: string; currency: string; results: Result[] };

type Preview = Batch & { eventId: string; entries: Entry[]; previewToken: string; ignored: number };

const labels = {
  reconciled: "Conciliada",
  already_reconciled: "Ya conciliada",
  out_of_scope: "Fuera del evento o moneda",
  not_found: "Sin compra coincidente",
  difference: "Diferencia",
} as const;

function parseReport(report: string): Entry[] {
  const lines = report.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 500) throw new Error("Pega entre 1 y 500 transacciones por lote.");
  const references = new Set<string>();
  return lines.map((line, index) => {
    const columns = line.split(/[\t;]/.test(line) ? /[\t;]/ : ",");
    const [id, amount, extra] = columns.map(value => value.trim());
    if (extra !== undefined || !id || id.length > 120 || !/^\d{1,8}(?:[.,]\d{1,2})?$/.test(amount ?? "")) {
      throw new Error(`Revisa la fila ${index + 1}. Usa ID de transacción y costo total separados por coma, tabulador o punto y coma.`);
    }
    if (references.has(id)) throw new Error(`La transacción de la fila ${index + 1} está repetida.`);
    references.add(id);
    const [whole, fraction = ""] = amount.replace(",", ".").split(".");
    return { transactionId: id, actualProcessingCents: Number(whole) * 100 + Number(fraction.padEnd(2, "0")) };
  });
}

const currency = "USD";

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(amount / 100);

function errorMessage(error: unknown, fallback: string) {
  return isAxiosError<{ message?: string }>(error) ? error.response?.data?.message ?? fallback : error instanceof Error ? error.message : fallback;
}

export function PayphoneReconciliation({ initialEventId = "", onUpdated }: { initialEventId?: string; onUpdated: () => Promise<void> }) {
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventId, setEventId] = useState(initialEventId);
  const [mode, setMode] = useState<"excel" | "manual">("excel");
  const [file, setFile] = useState<File>();
  const [dragging, setDragging] = useState(false);
  const [reference, setReference] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const [batch, setBatch] = useState<Batch>();
  const [adjustment, setAdjustment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    eventApi.get<EventOption[]>("/settlements/admin/events", { signal: controller.signal })
      .then(({ data }) => setEvents(data))
      .catch(() => { if (!controller.signal.aborted) setError("No se pudieron cargar los eventos."); });
    return () => controller.abort();
  }, []);

  function clearResults() {
    setPreview(undefined);
    setBatch(undefined);
    setAdjustment("");
    setError("");
  }

  function selectFile(files: FileList | null) {
    clearResults();
    setFile(undefined);
    if (!files?.length) return;
    const selected = files[0];
    if (files.length !== 1 || !/\.xlsx$/i.test(selected.name) || !selected.size || selected.size > 2 * 1024 * 1024) {
      setError("Selecciona un solo archivo .xlsx de hasta 2 MB.");
      return;
    }
    setFile(selected);
    setReference(previous => previous.trim() ? previous : selected.name.slice(0, 120));
  }

  const batchPath = (scope: { eventId: string; currency: string }) =>
    `/settlements/admin/events/${encodeURIComponent(scope.eventId)}/settlements/${encodeURIComponent(scope.currency)}/payphone-reconciliation`;

  async function previewReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !eventId || !reference.trim() || (mode === "excel" && !file)) return;
    const form = new FormData(event.currentTarget);
    const reportReference = reference.trim();
    clearResults();
    setBusy(true);
    try {
      const { entries, ignored } = mode === "excel" && file
        ? await readPayphoneGlobalReport(file, currency)
        : { entries: parseReport(String(form.get("report") ?? "")), ignored: 0 };
      const scope = { eventId, currency };
      const { data } = await eventApi.post<{ results: Result[]; previewToken: string }>(
        batchPath(scope) + "/preview", { reference: reportReference, entries },
      );
      setPreview({ ...scope, reference: reportReference, entries, ignored, ...data });
    } catch (cause) {
      setError(errorMessage(cause, "No se pudo generar la vista previa."));
    } finally {
      setBusy(false);
    }
  }

  async function applyPreview() {
    if (!preview || busy) return;
    const { entries, previewToken, reference, currency } = preview;
    setError("");
    setBusy(true);
    try {
      const { data } = await eventApi.post<Result[]>(batchPath(preview), { reference, entries, previewToken });
      setBatch({ reference, currency, results: data });
      setPreview(undefined);
      await onUpdated();
    } catch (cause) {
      setPreview(undefined);
      setError(errorMessage(cause, "No se pudo conciliar el reporte. Genera una nueva vista previa."));
    } finally {
      setBusy(false);
    }
  }

  async function saveDifference(event: React.FormEvent<HTMLFormElement>, row: Extract<Result, { status: "difference" }>) {
    event.preventDefault();
    if (!batch || busy) return;
    const reason = String(new FormData(event.currentTarget).get("reason")).trim();
    if (!reason) return;
    setError("");
    setBusy(true);
    try {
      await eventApi.patch(`/settlements/admin/sales/${encodeURIComponent(row.settlementId)}/processing-fee`, {
        actualProcessingCents: row.actualProcessingCents, expectedProcessingCents: row.expectedProcessingCents,
        reference: row.reportReference, reason,
      });
      setBatch({ ...batch, results: batch.results.map(item => item.transactionId === row.transactionId ? { ...item, status: "reconciled" } : item) });
      setAdjustment("");
      await onUpdated();
    } catch (cause) {
      setError(errorMessage(cause, "No se pudo registrar el ajuste."));
    } finally {
      setBusy(false);
    }
  }

  return <section className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6" aria-labelledby="payphone-batch-heading">
    <div>
      <h2 id="payphone-batch-heading" tabIndex={-1} className="text-lg font-semibold">Conciliación por lote de PayPhone</h2>
      <p className="text-sm text-muted-foreground">Revisa las ventas del Reporte global antes de conciliar.</p>
    </div>
    <div role="group" aria-label="Formato del reporte" className="inline-flex flex-wrap gap-1 rounded-lg border bg-background p-1">
      <Button type="button" variant="ghost" aria-pressed={mode === "excel"} className={mode === "excel" ? "brand-button brand-button-motion" : undefined} disabled={busy}
        onClick={() => { clearResults(); setMode("excel"); }}>Subir Excel</Button>
      <Button type="button" variant="ghost" aria-pressed={mode === "manual"} className={mode === "manual" ? "brand-button brand-button-motion" : undefined} disabled={busy}
        onClick={() => { clearResults(); setMode("manual"); }}>Pegar transacciones</Button>
    </div>
    <form onSubmit={previewReport} className="space-y-4">
      <fieldset disabled={busy} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
        <label className="grid gap-1 text-sm">Evento
          <select required value={eventId} onChange={event => { clearResults(); setEventId(event.target.value); }}
            className="min-h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-ring">
            <option value="">Selecciona un evento</option>
            {events.map(event => <option key={event.id} value={event.id}>{event.title}{event.user ? ` · @${event.user.username}` : ""}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Moneda<Input value={currency} disabled /></label>
        <label className="grid gap-1 text-sm sm:col-span-2">Referencia del reporte
          <Input name="reference" placeholder="Ej: Lote-Payphone-Dic16" value={reference} required maxLength={120}
            onChange={event => { clearResults(); setReference(event.target.value); }} />
        </label>
        {mode === "excel" ? <div className="min-w-0 space-y-1 text-sm sm:col-span-2">
          <label htmlFor="payphone-report-file" className="block">Reporte global de PayPhone</label>
          <div className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed bg-background px-4 py-5 text-center focus-within:ring-2 focus-within:ring-primary ${dragging ? "border-primary" : "border-input"}`}
            onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={event => {
              event.preventDefault();
              setDragging(false);
              if (!busy) selectFile(event.dataTransfer.files);
            }}>
            <input id="payphone-report-file" type="file" accept=".xlsx" className="absolute inset-0 size-full cursor-pointer opacity-0"
              aria-describedby="payphone-excel-format payphone-file-name" onChange={event => {
                selectFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
            <FileUp aria-hidden="true" className="size-5 text-primary" />
            <span className="font-medium">Seleccionar archivo .xlsx o arrastrar aquí</span>
            <span id="payphone-excel-format" className="text-xs text-muted-foreground">Archivo .xlsx de hasta 2 MB. Se incluyen ingresos e-commerce aprobados en USD.</span>
            <span id="payphone-file-name" aria-live="polite" className="max-w-full break-all text-sm text-primary">{file?.name}</span>
          </div>
        </div> : <label className="grid gap-1 text-sm sm:col-span-2">
          IDs de transacción PayPhone y costos (CSV)
          <textarea name="report" required maxLength={75000} rows={5} placeholder={"94560823, 0.06\n94560824, 0.13"} aria-describedby="payphone-report-format"
            onChange={clearResults} className="brand-scrollbar min-w-0 rounded-md border border-input bg-background p-3 font-mono focus-visible:outline-2 focus-visible:outline-ring" />
          <span id="payphone-report-format" className="text-xs text-muted-foreground">Selecciona el evento y escribe una referencia. Copia el ID de PayPhone desde Ventas pagadas recientes o el Reporte global y agrega el costo total con IVA, una fila por venta y sin encabezado. Se admite coma, tabulador o punto y coma.</span>
        </label>}
      </fieldset>
      <div className="flex justify-end border-t pt-3">
        <Button type="submit" className="brand-button brand-button-motion" disabled={busy || !eventId || !reference.trim() || (mode === "excel" && !file)}>Ver vista previa</Button>
      </div>
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {preview && <section aria-labelledby="payphone-preview-heading" className="space-y-3">
      <h3 id="payphone-preview-heading" className="font-semibold">Vista previa del lote</h3>
      <p role="status" className="text-sm">Coincidencias {preview.results.filter(row => row.status === "reconciled").length} · Diferencias {preview.results.filter(row => row.status === "difference").length} · Fuera del evento o moneda {preview.results.filter(row => row.status === "out_of_scope").length} · Sin compra coincidente {preview.results.filter(row => row.status === "not_found").length} · Ya conciliadas {preview.results.filter(row => row.status === "already_reconciled").length}</p>
      {preview.ignored > 0 && <p className="text-sm text-muted-foreground">Filas omitidas por estado, tipo de operación, tipo de transacción o moneda · {preview.ignored}</p>}
      <ul className="brand-scrollbar max-h-96 space-y-2 overflow-y-auto">
        {preview.results.map(row => <li key={row.transactionId} className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
          <span className="break-all font-mono">{row.transactionId}</span>
          <Badge variant="outline">{row.status === "reconciled" ? "Coincidencia" : labels[row.status]}</Badge>
          <span>Reporte · {money(row.actualProcessingCents, preview.currency)}</span>
          {row.status === "difference" && <span>Costo registrado o calculado · {money(row.expectedProcessingCents, preview.currency)}</span>}
        </li>)}
      </ul>
      <Button type="button" className="brand-button brand-button-motion" disabled={busy || !preview.results.some(row => row.status === "reconciled" || row.status === "difference")}
        onClick={() => void applyPreview()}>Conciliar coincidencias</Button>
    </section>}
    {batch && <div className="space-y-3">
      <p role="status" className="text-sm">Reporte {batch.reference} · {batch.results.filter(row => row.status === "reconciled").length} conciliadas en este lote</p>
      <ul className="brand-scrollbar max-h-96 space-y-2 overflow-y-auto">
        {batch.results.map(row => <li key={row.transactionId} className="space-y-2 rounded-lg border p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="break-all font-mono">{row.transactionId}</span>
            <Badge variant="outline">{labels[row.status]}</Badge>
            <span>Reporte: {money(row.actualProcessingCents, batch.currency)}</span>
          </div>
          {row.status === "difference" && <>
            <p>Reporte {row.reportReference} · Costo registrado o calculado: {money(row.expectedProcessingCents, batch.currency)}</p>
            {adjustment === row.transactionId ? <form className="space-y-2" onSubmit={event => void saveDifference(event, row)}>
              <label className="grid gap-1">Motivo del ajuste<Input name="reason" required maxLength={500} disabled={busy} /></label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="outline" disabled={busy}>Confirmar costo del reporte</Button>
                <Button type="button" variant="ghost" disabled={busy} onClick={() => setAdjustment("")}>Cancelar</Button>
              </div>
            </form> : <Button type="button" variant="outline" disabled={busy} onClick={() => setAdjustment(row.transactionId)}>Ajustar diferencia</Button>}
          </>}
        </li>)}
      </ul>
    </div>}
  </section>;
}
