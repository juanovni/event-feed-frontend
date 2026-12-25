"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, RefreshCw, Timer } from "lucide-react";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const priorities = { NORMAL: "Normal", HIGH: "Alta", URGENT: "Urgente" };
type Report = {
  start: string; now: string; pageSize: number;
  summary: { total: number; answered: number; resolved: number; reopened: number; average: number | null;
    median: number | null; followup: number | null; p90: number | null; resolution: number | null };
  live: { pending: number; overdue: number; urgent: number; unassigned: number };
  categories: { category: string; total: number; repeats: number; resolved: number; alerted: number }[];
  agents: { name: string; handled: number; replies: number; first: number; median: number | null; followup: number | null;
    resolved: number; pending: number; overdue: number }[];
  cases: { code: string; channel: string; priority: keyof typeof priorities; agent: string | null; category: string; waitingSeconds: number }[];
};

function duration(seconds: number | null) {
  if (seconds === null) return "—";
  const s = Math.round(seconds);
  if (s < 60) return s + " s";
  const min = Math.floor(s / 60);
  if (min < 60) return min + " min" + (s % 60 ? " " + s % 60 + " s" : "");
  const h = Math.floor(min / 60);
  if (h < 24) return h + " h" + (min % 60 ? " " + min % 60 + " min" : "");
  return Math.floor(h / 24) + " d " + h % 24 + " h";
}
const percent = (count: number, total: number) => total
  ? (count / total).toLocaleString("es-EC", { style: "percent", maximumFractionDigits: 1 }) : "—";
const date = (value: string) => new Date(value).toLocaleDateString("es-EC", { day: "numeric", month: "short", timeZone: "America/Guayaquil" });
const muted = "text-xs leading-relaxed text-muted-foreground";
const panel = "min-w-0 gap-4 p-4 sm:p-5";

export default function MetricsPage() {
  const actor = useAuthStore(state => state.accessToken && state.user?.role === "admin" ? state.user.id : null);
  return actor ? <Dashboard key={actor} actor={actor} /> : <p>No tienes acceso a las métricas de atención.</p>;
}

function Dashboard({ actor }: { actor: string }) {
  const [days, setDays] = useState(30);
  const [channel, setChannel] = useState("all");
  const [priority, setPriority] = useState("all");
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ["support-metrics", actor, days, channel, priority, page],
    gcTime: 0, refetchInterval: 60000, retry: false,
    queryFn: async ({ signal }) => (await eventApi.get<Report>("/support/admin/metrics", {
      signal, params: { days, channel, priority: priority === "all" ? undefined : priority, page },
    })).data,
  });
  const data = query.data;
  return <section className="min-w-0 space-y-5 py-4" data-clarity-mask="true">
    <header className="space-y-3">
      <Button asChild variant="outline" size="sm"><Link href="/admin/soporte"><ArrowLeft />Bandeja de atención</Link></Button>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold sm:text-3xl">Métricas de atención</h1>
        <Button type="button" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
          <RefreshCw aria-hidden className={query.isFetching ? "motion-safe:animate-spin" : ""} />Actualizar
        </Button>
      </div>
    </header>
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Periodo" className="flex flex-wrap gap-1 sm:mr-auto">
        {[7,30,90].map(n => <Button key={n} type="button" variant="outline" aria-pressed={days === n}
          className="min-h-10 px-3 aria-pressed:border-primary aria-pressed:text-primary aria-pressed:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary"
          onClick={() => setDays(n)}>{n} días</Button>)}
      </div>
      <Select value={channel} onValueChange={v => { setChannel(v); setPage(0); }}>
        <SelectTrigger aria-label="Canal" className="min-w-32"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">Ambos canales</SelectItem><SelectItem value="Assistant">Assistant</SelectItem><SelectItem value="WhatsApp">WhatsApp</SelectItem></SelectContent>
      </Select>
      <Select value={priority} onValueChange={v => { setPriority(v); setPage(0); }}>
        <SelectTrigger aria-label="Prioridad" className="min-w-32"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">Toda prioridad</SelectItem>
          {Object.entries(priorities).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    {query.isError ? <p role="alert">No pudimos cargar las métricas. Pulsa Actualizar para volver a intentarlo.</p>
      : !data ? <p role="status">Calculando métricas…</p> : <>
        <p className={muted}>Casos creados del {date(data.start)} al {date(data.now)} · Corte a las {new Date(data.now).toLocaleTimeString("es-EC", { timeStyle: "short", timeZone: "America/Guayaquil" })} de Ecuador continental. Se actualiza cada minuto.</p>
        <Summary summary={data.summary} />
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <Overdue data={data} page={page} change={setPage} />
          <Categories data={data} />
        </div>
        <Agents agents={data.agents} />
      </>}
  </section>;
}

function countLabel(n: number, singular: string, plural = singular + "s") {
  return n + " " + (n === 1 ? singular : plural);
}

function Summary({ summary: s }: { summary: Report["summary"] }) {
  const items = [
    ["Casos recibidos", s.total, s.answered + " con respuesta humana"],
    ["Primera respuesta", duration(s.median), "Mediana · Promedio " + duration(s.average)],
    ["Primera respuesta · P90", duration(s.p90), "Tiempo que cubre el 90 % de las respuestas iniciales"],
    ["Casos resueltos", s.resolved, s.total ? percent(s.resolved, s.total) + " del total · " + countLabel(s.reopened, "reabierto") : "Sin casos"],
  ];
  return <>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([name, value, detail]) => <Card key={name} className="justify-between gap-2 p-3 sm:p-4">
        <h2 className="text-sm font-medium">{name}</h2>
        <p className="text-xl font-semibold tabular-nums text-primary sm:text-2xl">{value}</p>
        <p className={muted}>{detail}</p>
      </Card>)}
    </div>
    <p className={muted}>{s.total === 0 ? "Sin casos creados en este periodo." :
      "Medianas de seguimiento y resolución · " + duration(s.followup) + " hasta la siguiente respuesta y " + duration(s.resolution) + " hasta el último cierre. Los tiempos de respuesta solo incluyen respuestas humanas."}</p>
  </>;
}

function Overdue({ data, page, change }: { data: Report; page: number; change: (page: number) => void }) {
  const { live, cases, pageSize } = data;
  const pages = Math.max(1, Math.ceil(live.overdue / pageSize));
  return <Card className={panel}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Timer className="size-5 text-primary" />Vencidos ahora</h2>
      <Badge variant="outline">{live.overdue} de {live.pending}</Badge>
    </div>
    <p className={muted}>Todos los casos que esperan al equipo, incluso los anteriores al periodo. Entre los vencidos hay {countLabel(live.urgent, "urgente")} y {live.unassigned} sin asignar.</p>
    {!cases.length && <p className="text-sm">{live.overdue ? "La lista cambió. Vuelve a la primera página." : "No hay casos vencidos con estos filtros."}</p>}
    <ul className="divide-y">
      {cases.map(item => <li key={item.code}>
        <Button asChild variant="outline" className="h-auto w-full justify-between gap-2 whitespace-normal max-sm:flex-wrap border-0 bg-transparent px-1 py-3 text-left shadow-none">
          <Link href={`/admin/soporte?caso=${item.code}`}>
            <span className="min-w-0 space-y-1 max-sm:w-full">
              <span className="block">{item.category}</span>
              <span className={`block break-words font-normal ${muted}`}>{item.code} · {item.channel} · {item.agent || "Sin asignar"}</span>
            </span>
            <span className="shrink-0 text-right max-sm:flex max-sm:items-center max-sm:gap-2">
              <span className={item.priority === "URGENT" ? "text-red-300" : ""}>{priorities[item.priority]}</span>
              <span className={`block font-normal ${muted}`}>{duration(item.waitingSeconds)} de espera</span>
            </span>
            <ArrowUpRight aria-hidden />
          </Link>
        </Button>
      </li>)}
    </ul>
    {(pages > 1 || page > 0) && <div className="flex flex-wrap items-center justify-between gap-2">
      <Button type="button" variant="outline" size="sm" disabled={!page} onClick={() => change(page >= pages ? 0 : page - 1)}>{page >= pages ? "Primera" : "Anterior"}</Button>
      {page < pages && <span className={muted}>{page + 1} / {pages}</span>}
      <Button type="button" variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => change(page + 1)}>Siguiente</Button>
    </div>}
  </Card>;
}

function Categories({ data }: { data: Report }) {
  return <Card className={panel}>
    <h2 className="text-lg font-semibold">Incidencias recurrentes</h2>
    <p className={muted}>Una repetición es otro caso del mismo motivo y de la misma cuenta o chat en el periodo. Cada canal se cuenta por separado.</p>
    {!data.categories.length && <p className="text-sm">Sin incidencias para estos filtros.</p>}
    {data.categories.map(item => <div key={item.category} className="space-y-1.5">
      <div className="flex justify-between gap-2 text-sm font-medium"><span>{item.category}</span><span>{item.total} · {percent(item.total, data.summary.total)}</span></div>
      <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-neutral-800">
        <div className="h-full rounded-full bg-primary" style={{ width: (100 * item.total / data.summary.total) + "%" }} />
      </div>
      <p className={muted}>{countLabel(item.repeats, "repetición", "repeticiones")} · {item.alerted} con alerta por demora · {countLabel(item.resolved, "resuelto")}</p>
    </div>)}
  </Card>;
}

function Agents({ agents }: { agents: Report["agents"] }) {
  const columns = ["Atendidos", "Respuestas", "Primeras", "Mediana inicial", "Seguimiento", "Resueltos", "Pendientes", "Vencidos"];
  const rows = agents.map(a => ({
    name: a.name, values: [a.handled, a.replies, a.first, duration(a.median), duration(a.followup), a.resolved, a.pending, a.overdue],
  }));
  return <Card className={panel}>
    <h2 className="text-lg font-semibold">Rendimiento por asesor</h2>
    <p className={muted}>Cada asesor recibe crédito por los casos que respondió. El tiempo se mide desde la apertura hasta la primera respuesta del equipo y se atribuye a quien la envió. El último cierre cuenta solo si el caso sigue resuelto.</p>
    <div className="space-y-4 md:hidden">
      {rows.map(row => <div key={row.name} className="space-y-2 border-t pt-3">
        <h3 className="break-words font-semibold text-primary">{row.name}</h3>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          {columns.map((label,i) => <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-sm font-medium tabular-nums">{row.values[i]}</dd>
          </div>)}
        </dl>
      </div>)}
    </div>
    <div tabIndex={0} role="region" aria-label="Resultados por asesor" className="brand-scrollbar hidden md:block overflow-x-auto pb-2 focus-visible:outline-2 focus-visible:outline-primary">
      <table className="w-full min-w-[790px] text-right text-sm tabular-nums">
        <thead className="text-xs text-muted-foreground"><tr>
          {["Asesor", ...columns].map((label,i) =>
            <th key={label} scope="col" className={`px-2 py-3 font-medium ${i ? "" : "text-left"}`}>{label}</th>)}
        </tr></thead>
        <tbody>{rows.map(row => <tr key={row.name} className="border-t">
          <th scope="row" className="max-w-52 break-words px-2 py-3 text-left font-medium">{row.name}</th>
          {row.values.map((n,i) =>
            <td key={i} className={`px-2 py-3 ${i === columns.length - 1 && n ? "text-red-300" : ""}`}>{n}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <p className={muted}>Seguimiento mide la mediana desde el primer mensaje de cada nueva consulta dentro del caso hasta la siguiente respuesta humana. Pendientes y vencidos reflejan la asignación actual de todos los periodos. En WhatsApp se cuentan los envíos aceptados por Meta. Se excluyen los avisos automáticos y los envíos fallidos o sin confirmar. El guion indica que no hay muestra.</p>
  </Card>;
}
