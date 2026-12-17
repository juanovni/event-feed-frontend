"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type DashboardEvent = {
  id: string;
  title: string;
  user: { id: string; name: string | null; username: string };
};

export type DashboardFilters = { organizerId: string; eventId: string; from: string; to: string };
export const emptyFilters: DashboardFilters = { organizerId: "", eventId: "", from: "", to: "" };

export function filterParams(filters: DashboardFilters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
}

export function matchesEvent(event: DashboardEvent, filters: DashboardFilters) {
  return (!filters.organizerId || event.user.id === filters.organizerId) &&
    (!filters.eventId || event.id === filters.eventId);
}

export function matchesReviewDate(value: string | null, filters: DashboardFilters) {
  if (!filters.from && !filters.to) return true;
  if (!value) return false;
  const date = new Date(+new Date(value) - 5 * 3600000).toISOString().slice(0, 10);
  return (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to);
}

const selectClass = "h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring";

function presetRange(preset: string) {
  const today = new Date(Date.now() - 5 * 3600000);
  const to = today.toISOString().slice(0, 10);
  if (preset === "month") return { from: to.slice(0, 7) + "-01", to };
  const days = Number(preset);
  return { from: new Date(+today - (days - 1) * 86400000).toISOString().slice(0, 10), to };
}

export function initialDashboardFilters(): DashboardFilters {
  return { ...emptyFilters, ...presetRange("1") };
}

export function DashboardFilterBar({ filters, events, onChange }: {
  filters: DashboardFilters;
  events: DashboardEvent[];
  onChange: (filters: DashboardFilters) => void;
}) {
  const organizers = [...new Map(events.map(event => [event.user.id, event.user])).values()]
    .sort((a, b) => (a.name || a.username).localeCompare(b.name || b.username, "es"));
  const options = events.filter(event => !filters.organizerId || event.user.id === filters.organizerId);
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);

  return (
    <section aria-label="Filtros del dashboard" className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-semibold">Filtros</h2>
        <Button type="button" variant="outline" size="sm" disabled={!Object.values(filters).some(Boolean)}
          onClick={() => onChange(emptyFilters)}>Limpiar filtros</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid min-w-0 gap-1 text-sm">
          Organizador
          <select className={selectClass} value={filters.organizerId}
            onChange={event => onChange({ ...filters, organizerId: event.target.value, eventId: "" })}>
            <option value="">Todos los organizadores</option>
            {organizers.map(item => <option key={item.id} value={item.id}>{item.name || item.username} · @{item.username}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Evento
          <select className={selectClass} value={filters.eventId}
            onChange={event => onChange({ ...filters, eventId: event.target.value })}>
            <option value="">Todos los eventos</option>
            {options.map(item => <option key={item.id} value={item.id}>{item.title}{!filters.organizerId ? " · @" + item.user.username : ""}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Desde
          <Input type="date" value={filters.from} max={filters.to || undefined}
            onChange={event => onChange({ ...filters, from: event.target.value })} />
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Hasta
          <Input type="date" value={filters.to} min={filters.from || undefined}
            onChange={event => onChange({ ...filters, to: event.target.value })} />
        </label>
      </div>
      <div role="group" aria-label="Períodos rápidos" className="flex flex-wrap gap-2">
        {[["1", "Hoy"], ["7", "Últimos 7 días"], ["30", "Últimos 30 días"], ["month", "Este mes"]].map(([preset, label]) => {
          const range = presetRange(preset);
          const selected = filters.from === range.from && filters.to === range.to;
          return <Button key={preset} type="button" size="sm" variant="outline" aria-pressed={selected}
            className={selected ? "border-primary text-primary" : undefined}
            onClick={() => onChange({ ...filters, ...range })}>{label}</Button>;
        })}
      </div>
      {invalidRange && <p role="alert" className="text-sm text-destructive">La fecha inicial debe ser anterior o igual a la final.</p>}
      <p className="text-xs text-muted-foreground">Ventas por fecha de confirmación y cortes SmartPay por fecha del movimiento de comisión. Plazos por fecha prevista de revisión (hora de Ecuador continental). La conciliación usa el reporte completo del evento.</p>
    </section>
  );
}
