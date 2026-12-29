"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ChartNoAxesCombined, Check, Headphones, MessageSquareText, Plus, RefreshCw, Search, Send, UserRoundMinus, UserRound, Ticket, Circle } from "lucide-react";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const statuses = { OPEN: "Abierto", IN_PROGRESS: "En atención", WAITING: "Espera al cliente", RESOLVED: "Resuelto" };
const priorities = { NORMAL: "Normal", HIGH: "Alta", URGENT: "Urgente" };
const categories = {
  payment: "Problema de pago", duplicate: "Cobro duplicado", tickets: "Entradas no recibidas",
  access: "Problema de ingreso", refund: "Reembolso", other: "Otra consulta",
};
const delivery: Record<string, string> = {
  sending: "Envío sin confirmar", accepted: "Aceptado por WhatsApp", unknown: "Sin confirmar. Verifica antes de reenviar.", rejected: "Envío rechazado",
};
type Case = {
  code: string; category: string; version: number; priority: keyof typeof priorities;
  status: keyof typeof statuses; updatedAt: string; createdAt?: string; channel: string;
  followUpAt?: string | null; assigned?: boolean; mine?: boolean; agent?: string; canReply?: boolean;
};
type Detail = Case & { entries: { id: number; kind: string; body: string; createdAt: string; delivery?: string }[] };
const date = (value: string) => new Date(value).toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" });
const primary = "brand-button brand-button-motion min-h-11";
const notice = "No compartas códigos QR, contraseñas, enlaces ni datos bancarios.";
function errorMessage(error: unknown) {
  return isAxiosError(error) && typeof error.response?.data?.message === "string"
    ? error.response.data.message : "No se pudo confirmar la operación. Actualiza antes de volver a intentarlo.";
}

function Choice({ label, value, items, onChange }: {
  label: string; value: string; items: Record<string, string>; onChange: (value: string) => void;
}) {
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={label} className="w-full"><SelectValue /></SelectTrigger>
    <SelectContent>{Object.entries(items).map(([id, text]) => <SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent>
  </Select>;
}

function Labels({ item, followUp = true }: { item: Case; followUp?: boolean }) {
  return <span className="flex flex-wrap items-center gap-2">
    <Badge variant="outline">{statuses[item.status]}</Badge>
    <Badge variant="outline" className={item.priority === "URGENT" ? "!border-red-400/40 !text-red-300" : "!border-neutral-600 !text-muted-foreground"}>{priorities[item.priority]}</Badge>
    {followUp && item.followUpAt !== undefined && item.status !== "RESOLVED" && (
      <span className="text-xs text-muted-foreground">{item.followUpAt
        ? "Seguimiento · " + date(item.followUpAt)
        : item.status === "WAITING" ? "Seguimiento programado" : "Equipo alertado"}</span>
    )}
  </span>;
}

export function SupportDesk({ admin = false }: { admin?: boolean }) {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => !!state.accessToken);
  if (!user || !token) return <p>Inicia sesión para consultar tus casos.</p>;
  if (admin && user.role !== "admin") return <p>No tienes acceso a esta bandeja.</p>;
  return <Suspense fallback={<p>Consultando casos…</p>}><LinkedDesk actor={user.id} admin={admin} /></Suspense>;
}

function LinkedDesk({ actor, admin }: { actor: string; admin: boolean }) {
  const param = useSearchParams().get("caso") ?? "";
  const initial = /^TNT-[A-F0-9]{12}$/.test(param) ? param : "";
  return <Desk key={actor + initial} actor={actor} admin={admin} initial={initial} />;
}

function Desk({ actor, admin, initial }: { actor: string; admin: boolean; initial: string }) {
  const path = admin ? "/support/admin/cases" : "/support/cases";
  const [selected, setSelected] = useState(initial);
  function select(value: string) {
    setSelected(value);
    if (window.matchMedia("(max-width: 767px)").matches) window.scrollTo(0, 0);
  }
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState(admin ? "active" : "all");
  const [priority, setPriority] = useState("all");
  const [search, setSearch] = useState("");
  const [code, setCode] = useState("");
  const client = useQueryClient();
  const root = ["support", actor, path];
  const refresh = () => client.invalidateQueries({ queryKey: root });
  const list = useQuery({
    queryKey: [...root, "list", page, status, priority, code], gcTime: 0, retry: false, refetchInterval: 15000,
    queryFn: async ({ signal }) => (await eventApi.get<{ items: Case[]; more: boolean }>(path, { signal, params: {
      page, code: code || undefined, status: status === "all" ? undefined : status, priority: priority === "all" ? undefined : priority,
    } })).data,
  });
  const detail = useQuery({
    queryKey: [...root, "detail", selected], enabled: !!selected && selected !== "new",
    gcTime: 0, retry: false, refetchInterval: 8000,
    queryFn: async ({ signal }) => (await eventApi.get<Detail>(path + "/" + selected, { signal })).data,
  });
  return <section className="flex min-h-[calc(100dvh-8rem)] flex-col gap-5 py-4 xl:h-[calc(100dvh-8rem)]" data-clarity-mask="true">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><Headphones aria-hidden className="text-primary" />{admin ? "Atención al cliente" : "Mis casos"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{admin ? "WhatsApp y TheNextTicket Assistant" : "Aquí recibirás las respuestas del equipo. Los casos de WhatsApp se consultan en el chat original."}</p>
      </div>
      <div className="flex gap-2">
        {admin && <Button asChild variant="outline"><Link href="/admin/soporte/metricas"><ChartNoAxesCombined />Métricas</Link></Button>}
        <Button type="button" variant="outline" onClick={() => void refresh()} aria-label="Actualizar casos"><RefreshCw /></Button>
        {!admin && <Button type="button" className={primary} onClick={() => select("new")}><Plus />Nuevo caso</Button>}
      </div>
    </header>
    <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(14rem,2fr)_minmax(0,3fr)] xl:grid-cols-[minmax(14rem,1fr)_minmax(0,1.9fr)_minmax(13rem,0.9fr)]">
      <div className="flex min-h-0 min-w-0 flex-col gap-3">
        <form className="relative" onSubmit={e => { e.preventDefault(); setCode(search.trim()); if (search.trim()) { setStatus("all"); setPriority("all"); } setPage(0); }}>
          <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-10 pl-9 pr-16" aria-label="Número de caso" placeholder="Buscar ID TNT…" value={search} maxLength={16} onChange={e => { setSearch(e.target.value); if (!e.target.value) { setCode(""); setPage(0); } }} />
          <Button type="submit" variant="ghost" size="sm" className="absolute right-1 top-1/2 -translate-y-1/2">Buscar</Button>
        </form>
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
          <Choice label="Filtrar por estado" value={status} items={{ active: "Activos", all: "Todo estado", ...statuses }} onChange={v => { setStatus(v); setPage(0); }} />
          <Choice label="Filtrar por prioridad" value={priority} items={{ all: "Toda prioridad", ...priorities }} onChange={v => { setPriority(v); setPage(0); }} />
        </div>
        <div className="brand-scrollbar max-h-[44vh] space-y-2 overflow-y-auto p-1 xl:min-h-0 xl:max-h-none xl:flex-1">
          {list.isError ? <p role="alert">No se pudo cargar la bandeja.</p> : list.isPending ? <p role="status">Cargando casos…</p>
            : !list.data.items.length ? <p className="text-sm text-muted-foreground">No hay casos para esta consulta.</p>
            : list.data.items.map(item => <button key={item.code} type="button" aria-pressed={selected === item.code} onClick={() => select(item.code)}
              className="w-full space-y-2 rounded-xl border border-neutral-800 bg-card p-3 text-left text-xs focus-visible:outline-2 focus-visible:outline-primary aria-pressed:border-primary">
              <span className="flex flex-wrap justify-between gap-1 text-muted-foreground"><span>{item.code}</span><span>{new Date(item.updatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span></span>
              <span className="block text-sm font-semibold">{item.category}</span>
              <Labels item={item} followUp={false} />
              <span className="flex flex-wrap justify-between gap-1 border-t border-neutral-800 pt-2"><span className="text-muted-foreground">{item.channel}</span>{admin && <span className={item.assigned ? "font-medium" : "text-primary"}>{item.mine ? "Asignado a ti" : item.agent ?? (item.assigned ? "Asignado" : "Sin asignar")}</span>}</span>
            </button>)}
        </div>
        {(page > 0 || list.data?.more) && <div className="flex justify-between">
          <Button type="button" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button>
          <Button type="button" variant="outline" disabled={!list.data?.more} onClick={() => setPage(page + 1)}>Siguiente</Button>
        </div>}
      </div>
      <Card className={`min-h-[50vh] min-w-0 gap-4 overflow-hidden p-4 md:min-h-0 ${selected ? "max-md:order-first" : ""}`}>
        {!selected ? <div className="flex min-h-[inherit] flex-1 flex-col items-center justify-center gap-4 py-12 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
            <MessageSquareText aria-hidden="true" className="size-8" />
          </div>
          <div className="max-w-sm space-y-2">
            <h2 className="text-lg font-semibold">Tu espacio de atención</h2>
            <p className="text-sm text-muted-foreground">Selecciona un caso para consultar su historial.{!admin && " Si necesitas ayuda, pulsa Nuevo caso."}</p>
          </div>
        </div>
          : selected === "new" ? <NewCase onCreated={id => { select(id); setPage(0); setCode(""); setSearch(""); setStatus("all"); setPriority("all"); void refresh(); }} />
          : detail.isError ? <p role="alert">No se pudo abrir el caso. Actualiza la bandeja.</p>
          : detail.data ? <Thread key={selected} item={detail.data} admin={admin} path={path} refresh={refresh} /> : <p role="status">Consultando…</p>}
      </Card>
      <CaseContext item={detail.data} admin={admin} />
    </div>
  </section>;
}

function CaseContext({ item, admin }: { item?: Detail; admin: boolean }) {
  const assigned = item?.entries.filter(entry => entry.kind === "system" && /^(Un asesor tomó el caso|Caso reabierto por un asesor)/.test(entry.body)).at(-1);
  const resolution = item?.status === "RESOLVED" ? item.entries.filter(entry => entry.body === "Caso resuelto." && entry.kind === "system").at(-1) : undefined;
  const steps = [
    { label: "Caso recibido", done: !!item, time: item?.createdAt },
    { label: "Asesor asignado", done: !!item && item.status !== "OPEN", time: item?.status !== "OPEN" ? assigned?.createdAt : undefined },
    { label: item?.status === "WAITING" ? "Esperando tu respuesta" : "En revisión", done: item?.status === "RESOLVED", active: item?.status === "IN_PROGRESS" || item?.status === "WAITING" },
    { label: "Resuelto", done: item?.status === "RESOLVED", time: resolution?.createdAt },
  ];
  return <aside className="brand-scrollbar min-w-0 space-y-4 md:col-span-2 xl:col-span-1 xl:overflow-y-auto" aria-label="Información del caso">
    {admin ? <Card className="gap-3 p-4">
      <h2 className="text-sm font-semibold">Datos del cliente</h2>
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted"><UserRound aria-hidden="true" className="size-5 text-muted-foreground" /></div>
        <p className="text-sm text-muted-foreground">{item ? "Datos del titular no disponibles" : "Selecciona un caso"}</p>
      </div>
      {item && <dl className="space-y-2 border-t border-neutral-800 pt-3 text-sm">
        <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Teléfono</dt><dd>—</dd></div>
        <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Historial de compras</dt><dd>—</dd></div>
      </dl>}
    </Card> : <Card className="gap-4 p-4">
      <h2 className="text-sm font-semibold">Progreso del caso</h2>
      {item ? <ol className="space-y-4">{steps.map(step => <li key={step.label} className="flex items-start gap-3">
        <span className={step.done || step.active ? "text-primary" : "text-muted-foreground"}>
          {step.done ? <Check aria-hidden="true" className="size-5 rounded-full border border-current p-0.5" /> : <Circle aria-hidden="true" className="size-5" />}
        </span>
        <div className="min-w-0 text-sm"><p className={step.done || step.active ? "font-medium" : "text-muted-foreground"}>{step.label}</p>
          <p className="text-xs text-muted-foreground">{step.time ? date(step.time) : step.active ? "En curso" : step.done ? "Completado" : "Pendiente"}</p>
        </div>
      </li>)}</ol> : <p className="text-sm text-muted-foreground">Selecciona un caso para ver su progreso.</p>}
    </Card>}
    <Card className="gap-3 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><Ticket aria-hidden="true" className="size-4 text-primary" />Orden vinculada</h2>
      <p className="text-sm text-muted-foreground">{item ? "No hay información de una compra vinculada disponible." : "Selecciona un caso para consultar la compra."}</p>
      {!admin && <Button asChild variant="outline"><Link href="/tickets"><Ticket />Ver mis entradas</Link></Button>}
    </Card>
  </aside>;
}

function NewCase({ onCreated }: { onCreated: (id: string) => void }) {
  const [category, setCategory] = useState("other");
  const [body, setBody] = useState("");
  const create = useMutation({
    mutationFn: async () => (await eventApi.post<Case>("/support/cases", { category, body })).data,
    onSuccess: item => onCreated(item.code),
  });
  return <form className="space-y-4" onSubmit={e => { e.preventDefault(); create.mutate(); }}>
    <h2 className="text-xl font-semibold">Nuevo caso</h2>
    <Choice label="Motivo" value={category} items={categories} onChange={setCategory} />
    <Textarea aria-label="Descripción" placeholder="Indica el evento y qué ocurrió" value={body} onChange={e => setBody(e.target.value)} maxLength={1200} required />
    <p className="text-xs text-muted-foreground">{notice}</p>
    {create.isError && <p role="alert">{errorMessage(create.error)}</p>}
    <Button type="submit" className={primary} disabled={create.isPending || body.trim().length < 3}>Enviar al equipo</Button>
  </form>;
}

function Thread({ item, admin, path, refresh }: { item: Detail; admin: boolean; path: string; refresh: () => Promise<void> }) {
  const [body, setBody] = useState("");
  const historyRef = useRef<HTMLOListElement>(null);
  const followLatest = useRef(true);
  const orderedEntries = [...item.entries].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id);
  const latestId = orderedEntries.at(-1)?.id;
  useEffect(() => {
    const history = historyRef.current;
    if (history && followLatest.current) history.scrollTop = history.scrollHeight;
  }, [latestId]);
  const url = path + "/" + item.code;
  const update = useMutation({
    mutationFn: async (change: { action: string; body?: string; priority?: string }) => {
      if (admin) await eventApi.patch(url, { version: item.version, change });
      else await eventApi.post(url + "/messages", { version: item.version, body: change.body });
    },
    onSuccess: (_, change) => { if (change.action === "reply") { followLatest.current = true; setBody(""); } },
    onSettled: refresh,
  });
  const resolved = item.status === "RESOLVED";
  const control = (action: string, label: string) =>
    <Button type="button" variant="outline" className={action === "resolve" ? "brand-button brand-button-motion h-9 !text-black" : undefined} disabled={update.isPending} onClick={() => update.mutate({ action })}>
      {action === "release" ? <UserRoundMinus aria-hidden="true" /> : action === "resolve" ? <Check aria-hidden="true" /> : null}{label}
    </Button>;
  return <>
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground">{item.code} · {item.channel}</p>
      <h2 className="text-xl font-semibold">{item.category}</h2>
      <Labels item={item} />
      {admin && item.agent && <p>Asesor responsable · {item.agent}</p>}
    </div>
    {admin && <div className="flex flex-wrap items-center gap-2">
      {resolved ? control("reopen", "Reabrir caso") : !item.assigned ? control("claim", "Tomar caso") : item.mine && <>
        <div className="w-36"><Choice label="Cambiar prioridad" value={item.priority} items={priorities}
          onChange={priority => { if (!update.isPending) update.mutate({ action: "priority", priority }); }} /></div>
        {control("release", "Liberar")}
        {control("resolve", "Resolver caso")}
      </>}
    </div>}
    <ol ref={historyRef} onScroll={event => {
      const panel = event.currentTarget;
      followLatest.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 80;
    }} aria-label="Historial del caso" className="brand-scrollbar min-h-0 max-h-[50vh] flex-1 space-y-3 overflow-y-auto border-y border-neutral-800 py-3 pr-2 xl:max-h-none">
      {orderedEntries.map(entry => {
        const fromCustomer = entry.kind === "customer";
        const fromAgent = entry.kind === "agent";
        const system = !fromCustomer && !fromAgent;
        const own = admin ? fromAgent : fromCustomer;
        return <li key={entry.id} className={`flex ${system ? "justify-center" : own ? "justify-end" : "justify-start"}`}>
          <div className={`max-w-[min(82%,32rem)] ${system ? "text-center" : ""}`}>
            <p className={`mb-1 text-xs text-muted-foreground ${own ? "text-right" : system ? "" : "text-left"}`}>
              {system ? <span className="inline-flex rounded-full border border-neutral-800 bg-neutral-950 px-3 py-1">Seguimiento · {date(entry.createdAt)}</span>
                : <>{fromCustomer ? (admin ? "Cliente" : "Tú") : admin ? "Asesor" : "Soporte TheNextTicket"} · {date(entry.createdAt)}</>}
            </p>
            <div className={`rounded-2xl border px-4 py-3 text-sm ${own ? "border-neutral-700 bg-muted" : !system ? "border-neutral-800 bg-background" : "border-transparent bg-transparent px-2 py-0 text-xs text-muted-foreground"}`}>
              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.body}</p>
              {entry.delivery && <p className={`mt-1 text-xs ${entry.delivery === "accepted" ? "text-muted-foreground" : "text-amber-300"}`}>{delivery[entry.delivery]}</p>}
            </div>
          </div>
        </li>;
      })}
    </ol>
    {update.isError && <p role="alert">{errorMessage(update.error)}</p>}
    {admin && !item.canReply && !resolved && <p className="text-sm">Se necesita un nuevo mensaje del cliente en WhatsApp para responder.</p>}
    {(!admin || (item.mine && item.canReply && !resolved)) && <form className="shrink-0 space-y-3" onSubmit={e => {
      e.preventDefault();
      update.mutate({ action: "reply", body });
    }}>
      <Textarea aria-label="Mensaje" placeholder="Escribe tu mensaje" value={body} disabled={update.isPending} onChange={e => setBody(e.target.value)} required maxLength={1200} />
      {!admin && resolved && <p className="text-sm text-muted-foreground">Al enviar un mensaje, se reabrirá el caso.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-[10rem] flex-1 text-xs text-muted-foreground">{notice}</p>
      <Button type="submit" className={primary} disabled={update.isPending || body.trim().length < 3}>
        <Send />{resolved ? "Reabrir y enviar" : item.channel === "WhatsApp" ? "Responder por WhatsApp" : "Enviar mensaje"}
      </Button></div>
    </form>}
  </>;
}
