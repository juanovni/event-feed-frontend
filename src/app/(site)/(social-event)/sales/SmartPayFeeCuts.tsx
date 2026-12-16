"use client";

import { useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

const base = "/settlements/smartpay-fees";
const statuses = { CLOSED: "Cerrado", CREDIT: "Saldo a favor", PAID: "Pagado", OVERDUE: "Vencido", VERIFYING: "En verificación", OPEN: "Por pagar" } as const;
const paymentStatuses = { PENDING: "En verificación", VERIFIED: "Verificado", REJECTED: "Rechazado" } as const;
type Payment = { id: string; amountCents: number; bankReference: string; status: keyof typeof paymentStatuses; rejectionReason?: string };
type Entry = { id: string; sourceKey: string; settlementId: string; commissionCents: number; taxCents: number; confirmedAt: string };
type Cut = {
  id: string; currency: string; period: string; cutoffAt: string; issuedAt: string; dueAt: string; timeZone: string;
  totalCents: number; outstandingCents: number; paidCents: number; creditCents: number; status: keyof typeof statuses;
  bankDetails: { bank: string; holder: string; account: string } | null; invoiceKey: string | null;
  payments: Payment[]; entries: Entry[];
};

function errorMessage(error: unknown) {
  return isAxiosError<{ message?: string }>(error) ? error.response?.data?.message ?? "No se pudo completar la operación." : "No se pudo completar la operación.";
}

export function SmartPayFeeCuts({ eventId, admin = false, onUpdated }: { eventId: string; admin?: boolean; onUpdated?: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const queryKey = ["smartpay-fee-cuts", eventId, admin];
  const path = `${base}/events/${encodeURIComponent(eventId)}`;
  const cuts = useQuery({
    queryKey, enabled: open,
    queryFn: async () => (await eventApi.get<Cut[]>(path)).data,
  });
  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey });
    await onUpdated?.();
  };

  async function issue() {
    setBusy(true);
    setError("");
    try { await eventApi.post(path + "/issue"); await reload(); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  return <section className="space-y-3 rounded-xl border bg-card p-4">
    <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(value => !value)}>Cortes de comisión SmartPay</Button>
    {open && <>
      {admin && <Button type="button" variant="outline" className="ml-2" onClick={() => void issue()} disabled={busy}>Publicar cortes disponibles</Button>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {cuts.isPending && <p role="status" className="text-sm">Consultando cortes…</p>}
      {cuts.isError && <p role="alert" className="text-sm text-destructive">No se pudieron consultar los cortes.</p>}
      {cuts.data?.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay cortes publicados para este evento.</p>}
      {cuts.data?.map(cut => <FeeCut key={cut.id} cut={cut} admin={admin} reload={reload} />)}
    </>}
  </section>;
}

function FeeCut({ cut, admin, reload }: { cut: Cut; admin: boolean; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef<string | undefined>(undefined);
  const path = `${base}/cuts/${cut.id}`;
  const money = (cents: number) => new Intl.NumberFormat("es-EC", { style: "currency", currency: cut.currency }).format(cents / 100);
  const date = (value: string) => new Date(value).toLocaleDateString("es-EC", { timeZone: cut.timeZone, dateStyle: "medium" });
  const fee = cut.entries.reduce((sum, entry) => sum + entry.commissionCents, 0);
  const vat = cut.entries.reduce((sum, entry) => sum + entry.taxCents, 0);

  async function action(operation: () => Promise<unknown>, form?: HTMLFormElement, refresh = true) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await operation();
      form?.reset();
      if (refresh) await reload();
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const amount = Number(values.get("amount"));
    const proof = values.get("proof");
    if (!(proof instanceof File) || proof.size > 1024 * 1024 || !Number.isFinite(amount) || amount < 0.01) {
      setError("Indica el importe y adjunta un comprobante de hasta 1 MB.");
      return;
    }
    values.delete("amount");
    values.set("id", requestId.current ??= crypto.randomUUID());
    values.set("amountCents", String(Math.round(amount * 100)));
    void action(async () => { await eventApi.post(path + "/payments", values); requestId.current = undefined; }, form);
  }

  function decide(event: FormEvent<HTMLFormElement>, paymentId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const decision = fields.get("decision");
    const payload = decision === "VERIFIED"
      ? { status: "VERIFIED", receivedAt: new Date(String(fields.get("received"))).toISOString() }
      : { status: "REJECTED", reason: fields.get("reason") };
    void action(() => eventApi.patch(path + "/payments/" + paymentId, payload), form);
  }

  function download(paymentId: string) {
    void action(async () => {
      const { data } = await eventApi.get<Blob>(path + "/payments/" + paymentId + "/proof", { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      const suffix = data.type === "application/pdf" ? "pdf" : data.type === "image/png" ? "png" : "jpg";
      link.href = url;
      link.download = `comprobante-smartpay.${suffix}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, undefined, false);
  }

  return <article className="space-y-3 rounded-lg border p-3 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="font-semibold">{cut.period === "MAIN" ? "Corte principal" : "Corte complementario"} · {date(cut.cutoffAt)}</h3>
      <Badge variant="outline">{statuses[cut.status]}</Badge>
    </div>
    <p className="break-all text-muted-foreground">Referencia de corte {cut.id}</p>
    <dl className="grid gap-2 sm:grid-cols-2">
      <div><dt>Comisión</dt><dd>{money(fee)}</dd></div>
      <div><dt>IVA</dt><dd>{money(vat)}</dd></div>
      <div><dt>Total del corte</dt><dd>{money(cut.totalCents)}</dd></div>
      <div><dt>Abonos verificados</dt><dd>{money(cut.paidCents)}</dd></div>
      <div><dt>Saldo pendiente</dt><dd className="font-semibold">{money(cut.outstandingCents)}</dd></div>
      {cut.creditCents > 0 && <div><dt>Saldo a favor</dt><dd>{money(cut.creditCents)}</dd></div>}
      <div><dt>Publicado</dt><dd>{date(cut.issuedAt)}</dd></div>
      {cut.totalCents > 0 && <div><dt>Vencimiento</dt><dd>{date(cut.dueAt)}</dd></div>}
    </dl>
    {cut.entries.length > 0 && <details><summary className="cursor-pointer font-medium">Ventas y ajustes del corte</summary>
      <ul className="mt-2 space-y-1">{cut.entries.map(entry => <li key={entry.id} className="break-all text-muted-foreground">
        {entry.sourceKey.startsWith("sale:") ? "Venta" : "Ajuste"} {entry.settlementId} · {date(entry.confirmedAt)} · {money(entry.commissionCents + entry.taxCents)}
      </li>)}</ul>
    </details>}
    {cut.invoiceKey && <p className="break-all">Clave de factura electrónica {cut.invoiceKey}</p>}
    {admin && !cut.invoiceKey && <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const accessKey = String(new FormData(form).get("invoice"));
      void action(() => eventApi.put(path + "/invoice", { accessKey }), form);
    }}>
      <label>Clave de factura electrónica<Input name="invoice" inputMode="numeric" required pattern="[0-9]{49}" maxLength={49} /></label>
      <Button size="sm" type="submit" variant="outline" disabled={busy}>Vincular factura</Button>
    </form>}
    {cut.payments.map(payment => <div className="space-y-2 rounded-md border p-2" key={payment.id}>
      <p>Abono {money(payment.amountCents)} · {payment.bankReference} · {paymentStatuses[payment.status]}</p>
      {payment.rejectionReason && <p className="text-muted-foreground">{payment.rejectionReason}</p>}
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => download(payment.id)}>Descargar comprobante</Button>
      {admin && payment.status === "PENDING" && <>
        <form className="flex flex-wrap items-end gap-2" onSubmit={event => decide(event, payment.id)}>
          <input type="hidden" name="decision" value="VERIFIED" />
          <label>Fecha y hora del ingreso<Input name="received" type="datetime-local" required /></label>
          <Button type="submit" size="sm" disabled={busy}>Confirmar ingreso bancario</Button>
        </form>
        <form className="flex flex-wrap items-end gap-2" onSubmit={event => decide(event, payment.id)}>
          <input type="hidden" name="decision" value="REJECTED" />
          <label>Motivo de rechazo<Input name="reason" required maxLength={500} /></label>
          <Button type="submit" size="sm" variant="outline" disabled={busy}>Rechazar comprobante</Button>
        </form>
      </>}
    </div>)}
    {!admin && cut.outstandingCents > 0 && cut.bankDetails && <>
      <p>Transfiere a {cut.bankDetails.holder} · {cut.bankDetails.bank} · Cuenta {cut.bankDetails.account}. Incluye la referencia del corte.</p>
      <form className="space-y-2" onSubmit={submitProof} onChange={() => { requestId.current = undefined; }}>
        <div className="grid gap-2 sm:grid-cols-2">
          <label>Importe del abono<Input name="amount" type="number" min="0.01" max={cut.outstandingCents / 100} step="0.01" required disabled={busy} /></label>
          <label>Referencia bancaria<Input name="bankReference" required maxLength={80} disabled={busy} /></label>
        </div>
        <label>Comprobante de transferencia<Input name="proof" type="file" accept="application/pdf,image/png,image/jpeg" required disabled={busy} /></label>
        <Button type="submit" className="brand-button" disabled={busy}>Reportar abono</Button>
      </form>
    </>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </article>;
}
