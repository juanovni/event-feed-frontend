"use client";

import { useEffect, useState } from "react";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { SmartPayFeeCuts } from "../../sales/SmartPayFeeCuts";
import { OrganizerSettlementReview } from "./OrganizerSettlementReview";

type EventRow = { id: string; title: string; eventDate: string; endDate: string | null; settlementDelayDays: number | null; user: { name: string | null; username: string }; availability: { status: "unconfigured" | "waiting" | "available"; availableAt: string | null } };

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function DevelopmentEventDates({ event, reload }: { event: EventRow; reload: () => Promise<void> }) {
  const [start, setStart] = useState(() => toLocalInput(event.eventDate));
  const [end, setEnd] = useState(() => toLocalInput(event.endDate));
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const startDate = new Date(start), endDate = new Date(end);
    if (!start || !end || !Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || endDate <= startDate) {
      toast.error("La finalización debe ser posterior al inicio."); return;
    }
    setBusy(true);
    try {
      await eventApi.put(`/settlements/admin/dev/events/${encodeURIComponent(event.id)}/dates`, { start: startDate.toISOString(), end: endDate.toISOString() });
      setConfirmed(false);
      await reload();
      toast.success("Fechas de prueba actualizadas.");
    } catch (error: unknown) {
      const response = (error as { response?: { data?: { message?: string } } }).response;
      toast.error(response?.data?.message ?? "No se pudieron cambiar las fechas de prueba.");
    } finally { setBusy(false); }
  }
  return <details className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
    <summary className="cursor-pointer font-medium">Herramienta de pruebas de desarrollo</summary>
    <form className="mt-3 space-y-3" onSubmit={save}>
      <p>Modifica las fechas reales de este evento en la base de datos. Úsala solo con datos de prueba; las ventas existentes se conservan. Anota las fechas actuales si deseas restaurarlas.</p>
      <div className="flex flex-wrap gap-3"><label>Inicio<Input type="datetime-local" value={start} onChange={e => setStart(e.target.value)} required /></label><label>Finalización<Input type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} required /></label></div>
      <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />Confirmo que este evento y su base de datos son de prueba.</label>
      <Button type="submit" variant="outline" disabled={!confirmed || busy}>{busy ? "Guardando…" : "Cambiar fechas de prueba"}</Button>
    </form>
  </details>;
}

export function EventSettlementDelays({ reconciliationRevision }: { reconciliationRevision: number }) {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  async function load() {
    try {
      const response = await eventApi.get<EventRow[]>("/settlements/admin/events");
      setEvents(response.data);
      setValues(Object.fromEntries(response.data.map(event => [event.id, event.settlementDelayDays?.toString() ?? ""])));
      setError(false);
    } catch { setError(true); }
  }
  useEffect(() => { void load(); }, []);
  async function save(event: EventRow) {
    const value = values[event.id]?.trim();
    if (!value || !/^\d+$/.test(value) || Number(value) > 3650) { toast.error("Ingresa una cantidad válida de días."); return; }
    setBusy(event.id);
    try { await eventApi.put(`/settlements/admin/events/${encodeURIComponent(event.id)}/delay`, { days: Number(value) }); await load(); toast.success("Plazo guardado."); }
    catch { toast.error("No se pudo guardar el plazo."); }
    finally { setBusy(null); }
  }
  return <section className="space-y-4 rounded-2xl border bg-card p-6">
    <div><h2 className="text-lg font-semibold">Plazos por evento</h2><p className="text-sm text-muted-foreground">Días calendario desde la fecha y hora de finalización. La fecha habilita la revisión, no realiza pagos.</p></div>
    {error && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los eventos.</p>}
    {!error && events.length === 0 && <p className="text-sm text-muted-foreground">No hay eventos para configurar.</p>}
    {events.map(event => <div key={event.id} className="space-y-2 rounded-xl border p-4">
      <p className="font-medium">{event.title} · {event.user.name || event.user.username}</p>
      <p className="text-sm text-muted-foreground">Finaliza: {event.endDate ? new Date(event.endDate).toLocaleString("es-EC") : "Sin fecha de finalización"}. {event.availability.availableAt ? `${event.availability.status === "available" ? "Disponible para revisión desde" : "Pendiente de revisión hasta"}: ${new Date(event.availability.availableAt).toLocaleString("es-EC")}` : "Fecha de revisión no configurada."}</p>
      <div className="flex flex-wrap items-end gap-2"><label className="text-sm">Días calendario<Input className="mt-1 w-32" type="number" min="0" max="3650" step="1" value={values[event.id] ?? ""} onChange={e => setValues({ ...values, [event.id]: e.target.value })} /></label><Button type="button" disabled={busy !== null} onClick={() => save(event)}>Guardar plazo</Button></div>
      {process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_ENABLE_DEV_SETTLEMENT_TESTS === "true" && <DevelopmentEventDates key={`${event.id}-${event.eventDate}-${event.endDate}`} event={event} reload={load} />}
      <SmartPayFeeCuts eventId={event.id} admin />
      <details><summary className="cursor-pointer text-sm font-medium">Revisar liquidación y pago</summary><OrganizerSettlementReview eventId={event.id} reconciliationRevision={reconciliationRevision} /></details>
    </div>)}
  </section>;
}
