"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { SmartPayFeeCuts } from "../../sales/SmartPayFeeCuts";
import { OrganizerSettlementReview } from "./OrganizerSettlementReview";

type Balance = { currency: string; cents: number };
type EventRow = { reviewPending: boolean; readyToPay: boolean; payphoneDifferences: number; smartPayOutstanding: Balance[]; id: string; title: string; eventDate: string; endDate: string | null; settlementDelayDays: number | null; user: { name: string | null; username: string }; availability: { status: "unconfigured" | "waiting" | "available"; availableAt: string | null } };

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

type Filter = "pending" | "review" | "payphone" | "smartpay" | "unconfigured" | "all";

const needsReview = (event: EventRow) => event.reviewPending || event.readyToPay;
const dateFormat = new Intl.DateTimeFormat("es-EC", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Guayaquil" });
const timeFormat = new Intl.DateTimeFormat("es-EC", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Guayaquil" });

function reviewLabel(event: EventRow) {
  if (event.availability.status === "unconfigured") return "Sin configurar";
  if (event.availability.status === "waiting") return "En espera";
  if (event.readyToPay) return "Por registrar pago";
  if (event.reviewPending) return "Por revisar";
  return "Plazo cumplido";
}
const money = (balance: Balance) => new Intl.NumberFormat("es-EC", { style: "currency", currency: balance.currency }).format(balance.cents / 100);
const priority = (event: EventRow) => event.payphoneDifferences > 0 ? 0 : needsReview(event) ? 1 : event.smartPayOutstanding.length ? 2 : 3;
const attentionKey = ["admin-settlement-events-attention"];

export function EventSettlementDelays({ reconciliationRevision, onReconcile }: { reconciliationRevision: number; onReconcile: (eventId: string) => void }) {
  const queryClient = useQueryClient();
  const { data: events = [], isError, isPending } = useQuery({
    queryKey: attentionKey,
    queryFn: async () => (await eventApi.get<EventRow[]>("/settlements/admin/events", { params: { attention: "1" } })).data,
  });
  const [filter, setFilter] = useState<Filter>("all");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);


  async function load() {
    await queryClient.invalidateQueries({ queryKey: attentionKey });
  }

  useEffect(() => {
    if (reconciliationRevision > 0) void queryClient.invalidateQueries({ queryKey: attentionKey });
  }, [queryClient, reconciliationRevision]);

  async function save(event: EventRow) {
    const value = (values[event.id] ?? event.settlementDelayDays?.toString())?.trim();
    if (!value || !/^\d+$/.test(value) || Number(value) > 3650) { toast.error("Ingresa una cantidad válida de días."); return; }
    setBusy(event.id);
    try {
      await eventApi.put(`/settlements/admin/events/${encodeURIComponent(event.id)}/delay`, { days: Number(value) });
      await load();
      setValues(previous => {
        const next = { ...previous };
        delete next[event.id];
        return next;
      });
      toast.success("Plazo guardado.");
    } catch { toast.error("No se pudo guardar el plazo."); }
    finally { setBusy(null); }
  }

  const filters: { id: Filter; label: string; matches: (event: EventRow) => boolean }[] = [
    { id: "pending", label: "Pendiente de revisión", matches: event => event.reviewPending || event.availability.status === "waiting" },
    { id: "review", label: "Revisión y pago", matches: needsReview },
    { id: "payphone", label: "Diferencias PayPhone", matches: event => event.payphoneDifferences > 0 },
    { id: "smartpay", label: "SmartPay por cobrar", matches: event => event.smartPayOutstanding.length > 0 },
    { id: "unconfigured", label: "Sin configurar", matches: event => event.availability.status === "unconfigured" },
    { id: "all", label: "Todos", matches: () => true },
  ];
  const reportFilters = filters.filter(item => ["all", "pending", "unconfigured"].includes(item.id) || item.id === filter);
  const visible = events.filter(filters.find(item => item.id === filter)!.matches).sort((a, b) => priority(a) - priority(b));
  const outstanding = new Map<string, Balance>();
  for (const event of events) {
    for (const balance of event.smartPayOutstanding) {
      const current = outstanding.get(balance.currency);
      outstanding.set(balance.currency, { currency: balance.currency, cents: (current?.cents ?? 0) + balance.cents });
    }
  }
  const cards = [
    { id: "review" as const, label: "Eventos por revisar o pagar", value: events.filter(needsReview).length },
    { id: "payphone" as const, label: "Diferencias PayPhone", value: events.reduce((total, event) => total + event.payphoneDifferences, 0) },
    { id: "smartpay" as const, label: "Comisiones SmartPay por cobrar", value: [...outstanding.values()].map(money).join(" · ") || money({ currency: "USD", cents: 0 }) },
  ];

  return <section aria-labelledby="settlement-events-heading" className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">
      {cards.map(card => <Button key={card.id} type="button" variant="outline" aria-pressed={filter === card.id}
        disabled={isPending || isError}
        onClick={() => setFilter(card.id)}
        className={`h-auto min-w-0 flex-col items-start whitespace-normal p-4 text-left focus-visible:outline-2 focus-visible:outline-primary ${filter === card.id ? "border-primary text-primary" : ""}`}>
        <span className="text-sm font-medium">{card.label}</span>
        <span className="text-xl font-semibold tabular-nums">{isPending || isError ? "—" : card.value}</span>
      </Button>)}
    </div>

    <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="settlement-events-heading" className="text-lg font-semibold">Plazos por evento</h2>
          <p className="text-sm text-muted-foreground">Los días calendario se cuentan desde la finalización. Cumplir el plazo habilita la revisión.</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="sr-only">Filtrar plazos por evento</span>
          <select value={filter} onChange={event => {
            const choice = reportFilters.find(item => item.id === event.target.value);
            if (choice) setFilter(choice.id);
          }} className="min-h-9 max-w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-ring">
            {reportFilters.slice().sort((a, b) => Number(b.id === "all") - Number(a.id === "all")).map(item => (
              <option key={item.id} value={item.id}>{item.label} ({events.filter(item.matches).length})</option>
            ))}
          </select>
        </label>
      </div>
      {isError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los eventos.</p>}
      {isPending && <p role="status" className="text-sm text-muted-foreground">Cargando eventos…</p>}
      {!isError && !isPending && visible.length === 0 && <p className="text-sm text-muted-foreground">No hay eventos para este filtro.</p>}
      {visible.length > 0 && (
        <div tabIndex={0} role="region" aria-label="Reporte de plazos por evento" className="brand-scrollbar overflow-x-auto rounded-xl border focus-visible:outline-2 focus-visible:outline-primary">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">Evento / Organizador</th>
                <th scope="col" className="px-4 py-3">Finaliza</th>
                <th scope="col" className="px-4 py-3">Estado de revisión</th>
                <th scope="col" className="px-4 py-3">Días calendario</th>
                <th scope="col" className="px-4 py-3 text-right">Liquidación y SmartPay</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(event => {
                const value = values[event.id] ?? event.settlementDelayDays?.toString() ?? "";
                const validChange = /^\d+$/.test(value) && Number(value) <= 3650 && Number(value) !== event.settlementDelayDays;
                const waiting = event.availability.status === "waiting";
                return (
                  <tr key={event.id} className="border-t">
                    <th scope="row" className="px-4 py-3 font-medium">
                      {event.title}
                      <span className="block text-xs font-normal text-muted-foreground">{event.user.name || event.user.username}</span>
                    </th>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                      {event.endDate ? <time dateTime={event.endDate}>{dateFormat.format(new Date(event.endDate))} · {timeFormat.format(new Date(event.endDate))}</time> : "Sin fecha"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={waiting ? "!border-amber-500/50 !text-amber-400" : event.availability.status === "unconfigured" ? "!border-border !text-muted-foreground" : undefined}>
                        {waiting && event.availability.availableAt ? `Pendiente hasta ${dateFormat.format(new Date(event.availability.availableAt))}` : reviewLabel(event)}
                      </Badge>
                      {event.payphoneDifferences > 0 && <span className="mt-1 block text-xs text-muted-foreground">Diferencias PayPhone · {event.payphoneDifferences}</span>}
                      {event.smartPayOutstanding.map(balance => <span key={balance.currency} className="mt-1 block text-xs text-muted-foreground">SmartPay por cobrar · {money(balance)}</span>)}
                    </td>
                    <td className="px-4 py-3">
                      <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); if (validChange && busy === null) void save(event); }}>
                        <Input aria-label={`Días calendario de ${event.title}`} className="w-20" type="number" min="0" max="3650" step="1"
                          placeholder="—" value={value} disabled={busy === event.id}
                          onChange={e => setValues(previous => ({ ...previous, [event.id]: e.target.value }))} />
                        <Button type="submit" size="sm" className="brand-button brand-button-motion" disabled={!validChange || busy !== null}>
                          {busy === event.id ? "Guardando…" : "Guardar"}
                        </Button>
                      </form>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Dialog>
                        <DialogTrigger asChild><Button type="button" variant="outline" size="sm" aria-label={`Revisar liquidación y SmartPay de ${event.title}`}>Revisar y pagar</Button></DialogTrigger>
                        <DialogContent className="social-theme brand-scrollbar max-h-[85dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto bg-card p-4 text-card-foreground sm:max-w-3xl sm:p-6">
                          <DialogHeader className="border-b pb-3 pr-8 text-left">
                            <DialogTitle>{event.title}</DialogTitle>
                            <DialogDescription>Liquidación y SmartPay · {event.user.name || event.user.username}</DialogDescription>
                          </DialogHeader>
                          <section aria-label="Revisar liquidación y registrar pago" className="min-w-0 space-y-2">
                            <h3 className="font-medium">Revisar liquidación y registrar pago</h3>
                            <OrganizerSettlementReview eventId={event.id} reconciliationRevision={reconciliationRevision} onUpdated={load} />
                            {event.payphoneDifferences > 0 && <DialogClose asChild><Button type="button" variant="outline" onClick={() => onReconcile(event.id)}>Conciliar reporte de PayPhone</Button></DialogClose>}
                          </section>
                          <SmartPayFeeCuts eventId={event.id} admin onUpdated={load} />
                          {process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_ENABLE_DEV_SETTLEMENT_TESTS === "true" && <DevelopmentEventDates key={`${event.eventDate}-${event.endDate}`} event={event} reload={load} />}
                        </DialogContent>
                      </Dialog>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  </section>;
}
