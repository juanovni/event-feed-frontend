"use client";

import { useEffect, useState } from "react";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type EventRow = { id: string; title: string; endDate: string | null; settlementDelayDays: number | null; user: { name: string | null; username: string }; availability: { status: "unconfigured" | "waiting" | "available"; availableAt: string | null } };

export function EventSettlementDelays() {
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
    </div>)}
  </section>;
}
