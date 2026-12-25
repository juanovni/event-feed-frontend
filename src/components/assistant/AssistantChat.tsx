"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { isAxiosError } from "axios";
import { AssistantPrivateCard } from "./AssistantPrivateCard";
import { ArrowUpRight, CalendarDays, LoaderCircle, MapPin, Send, Sparkles } from "lucide-react";
import { trackCatalogEvent } from "@/components/analytics/clarity-consent";
import { eventApi } from "@/api/event.api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AssistantAction, AssistantEvent, AssistantReply } from "@/interfaces/assistant.interface";
import { useInbox } from "@/hooks/notification/useNotifications";
import { useAuthStore } from "@/store/auth/authStore";
import { currencyFormat, formatDate, formatTime } from "@/utils";
import { formatEventPlace } from "@/utils/event-location";
import { getLoginHref } from "@/utils/event-login";

export const assistantEnabled = process.env.NEXT_PUBLIC_ASSISTANT_ENABLED === "true";
const signedInSuggestions = ["Mis compras pendientes", "Mis pagos PayPhone", "Mis transferencias SmartPay", "Mis entradas"];
const defaultSuggestions = ["Eventos este fin de semana", "Eventos en Guayaquil", "Mesas VIP", "¿Cómo compro una entrada?"];
const genericSuggestions = ["¿Dónde encuentro mis entradas?", "¿Cómo consulto un pago?", "¿Cómo solicito un reembolso?"];
const eventSuggestions = ["¿Cuánto cuestan las entradas?", "¿Hay mesas VIP?", "¿Puedo pagar por transferencia?"];
const checkoutSuggestions = ["¿El precio incluye IVA?", "¿Puedo pagar por transferencia?", "¿Dónde encuentro mis entradas?"];

type Message = { id: number; role: "visitor" | "assistant"; text: string; reply?: AssistantReply; failed?: boolean; loginRequired?: boolean };

function priceLabel(cents: number | null) {
  return cents === null ? "Consultar precio" : cents === 0 ? "Gratis" : `$${currencyFormat(cents / 100)}`;
}

function AssistantEventCard({ event, onNavigate }: { event: AssistantEvent; onNavigate?: () => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  const safeImage = event.mediaUrl.startsWith("/") && !event.mediaUrl.startsWith("//") || /^https:\/\//i.test(event.mediaUrl);
  const date = new Date(event.eventDate);
  const price = event.priceCents === 0 && !event.hasPaidOption ? "Gratis" : event.priceCents === null ? "Consultar precio" : `Desde $${currencyFormat(event.priceCents / 100)}`;
  return (
    <Card className="min-w-0 gap-3 overflow-hidden rounded-xl border-neutral-800 bg-neutral-950 p-3 shadow-none">
      <div className="flex min-w-0 gap-3">
        <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-neutral-900">
          {event.mediaType === "image" && safeImage && !imageFailed ? (
            // The catalog image can originate from an organizer-controlled media URL.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.mediaUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" onError={() => setImageFailed(true)} />
          ) : <CalendarDays className="size-7 text-muted-foreground" aria-hidden="true" />}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="break-words text-sm font-semibold leading-snug text-white">{event.title}</p>
          <p className="flex items-start gap-1 text-xs text-muted-foreground"><CalendarDays className="mt-px size-3.5 shrink-0" aria-hidden="true" /><span>{formatDate(date)} · {formatTime(date)}</span></p>
          <p className="flex items-start gap-1 text-xs text-muted-foreground"><MapPin className="mt-px size-3.5 shrink-0" aria-hidden="true" /><span className="break-words">{formatEventPlace(event)}</span></p>
          <p className="font-semibold text-sm text-primary">{price}{event.priceCents !== null && event.priceCents > 0 && <span className="font-normal text-xs text-muted-foreground"> · IVA incluido</span>}</p>
        </div>
      </div>
      <Badge variant="outline" className="w-fit text-xs">Disponible</Badge>
      {!!event.options.length && (
        <ul className="space-y-2 border-t border-neutral-800 pt-2 text-xs text-muted-foreground">
          {event.options.map((option, index) => (
            <li key={`${option.name}-${index}`} className="flex items-start justify-between gap-2">
              <div className="min-w-0 break-words">
                <p className="font-medium text-white">{option.name}</p>
                <p>{option.quantity} disponibles{option.capacity ? ` · ${option.capacity} personas por mesa` : ""}</p>
                {option.location && <p>{option.location}</p>}
              </div>
              <span className="shrink-0 text-white">{priceLabel(option.priceCents)}{option.isTable && option.priceCents !== null && option.priceCents > 0 ? " / mesa" : ""}</span>
            </li>
          ))}
        </ul>
      )}
      <Button asChild className="brand-button brand-button-motion w-full rounded-lg" onClick={() => { trackCatalogEvent("assistant_event_opened"); onNavigate?.(); }}>
        <Link href={`/p/${encodeURIComponent(event.slug)}`}>Ver evento <ArrowUpRight aria-hidden="true" /></Link>
      </Button>
    </Card>
  );
}

function ActionLink({ action, onNavigate }: { action: AssistantAction; onNavigate?: () => void }) {
  const signedIn = useAuthStore(state => !!state.user);
  const href = action.kind === "event" && action.slug ? `/p/${encodeURIComponent(action.slug)}`
    : action.kind === "tickets" ? signedIn ? "/tickets" : getLoginHref("/tickets")
    : action.kind === "login" ? getLoginHref("/tickets") : "/explorar";
  return <Button asChild variant="outline" className="h-auto max-w-full justify-start whitespace-normal rounded-lg" onClick={onNavigate}><Link href={href}>{action.label}<ArrowUpRight aria-hidden="true" /></Link></Button>;
}

export function useAssistantConversation(eventSlug?: string) {
  const actor = useAuthStore(state => state.user?.id);
  const accessToken = useAuthStore(state => state.accessToken);
  const [owner, setOwner] = useState(actor);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const contextId = useRef<string | undefined>(undefined);
  const activeRequest = useRef<AbortController | null>(null);
  const nextId = useRef(0);

  function reset() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    contextId.current = undefined;
    setOwner(useAuthStore.getState().user?.id);
    setMessages([]);
    setPending(false);
  }

  useEffect(() => {
    const unsubscribe = useAuthStore.subscribe((next, previous) => {
      if (next.user?.id !== previous.user?.id || (previous.accessToken && !next.accessToken)) reset();
    });
    return () => { unsubscribe(); activeRequest.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    try {
      const payload = JSON.parse(atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (typeof payload.exp !== "number") return;
      const timer = window.setTimeout(reset, Math.min(2_147_483_647, Math.max(0, payload.exp * 1000 - Date.now())));
      return () => window.clearTimeout(timer);
    } catch {
      // The backend remains the authority for token validity.
    }
  }, [accessToken]);

  async function send(raw: string) {
    const message = raw.trim().slice(0, 180);
    if (!message || activeRequest.current) return;
    const session = useAuthStore.getState();
    const requestActor = session.user?.id;
    const signedIn = Boolean(requestActor && session.accessToken);
    const controller = new AbortController();
    activeRequest.current = controller;
    setOwner(requestActor);
    setPending(true);
    const id = ++nextId.current;
    setMessages(current => [...current.slice(-30), { id, role: "visitor", text: message }]);
    try {
      const response = await eventApi.post<AssistantReply>(signedIn ? "/assistant/private/messages" : "/assistant/messages", {
        message, ...(contextId.current ? { contextId: contextId.current } : {}), ...(eventSlug ? { eventSlug } : {}),
      }, { timeout: 6500, signal: controller.signal });
      if (controller.signal.aborted || useAuthStore.getState().user?.id !== requestActor) return;
      contextId.current = response.data.contextId ?? undefined;
      if (!signedIn) trackCatalogEvent("assistant_reply_received");
      const id = ++nextId.current;
      setMessages(current => [...current, { id, role: "assistant", text: response.data.text, reply: response.data }]);
    } catch (error) {
      if (controller.signal.aborted || useAuthStore.getState().user?.id !== requestActor) return;
      if (signedIn && isAxiosError(error) && error.response?.status === 401) {
        reset();
        setMessages([{ id: ++nextId.current, role: "assistant", text: "Tu sesión ha caducado. Inicia sesión para consultar tus datos.", loginRequired: true }]);
        return;
      }
      const id = ++nextId.current;
      setMessages(current => [...current, { id, role: "assistant", text: "No pude responder en este momento. Puedes intentarlo de nuevo o seguir explorando los eventos.", failed: true }]);
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }
  return { messages: owner === actor && (actor === undefined || accessToken) ? messages : [], pending: owner === actor && pending, send, reset };
}

type Conversation = ReturnType<typeof useAssistantConversation>;

export function AssistantChat({ conversation, eventSlug, checkout = false, generalHelp = false, onNavigate }: {
  conversation: Conversation;
  eventSlug?: string;
  checkout?: boolean;
  generalHelp?: boolean;
  onNavigate?: () => void;
}) {
  const [input, setInput] = useState("");
  const [showNotices, setShowNotices] = useState(false);
  const [support, setSupport] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const signedIn = useAuthStore(state => Boolean(state.user && state.accessToken));
  const inbox = useInbox();
  const lastReply = conversation.messages.at(-1);
  const suggestions = lastReply?.reply?.suggestions ?? (!conversation.messages.length ? checkout ? checkoutSuggestions : eventSlug ? eventSuggestions : signedIn ? signedInSuggestions : generalHelp ? genericSuggestions : defaultSuggestions : []);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [conversation.messages, conversation.pending]);

  function submit(message: string) {
    if (!message.trim() || conversation.pending) return;
    setInput("");
    const notices = /^(?:(?:ver|consultar) )?(?:mis )?(?:avisos|notificaciones|alertas)[.!?]*$/i.test(message.trim());
    setShowNotices(notices);
    if (notices) { setSupport(false); return; }
    if (/^(?:asesor|soporte|nuevo caso)\s*:/i.test(message.trim()) || /^(?:(?:quiero|necesito) )?(?:soporte|asesor|ayuda humana|atenci[oó]n al cliente|hablar con (?:un )?(?:asesor|agente|humano)|mis casos|(?:abrir|crear|consultar) (?:un |mi )?caso)[.!?]*$/i.test(message.trim())) {
      setSupport(true);
      return;
    }
    setSupport(false);
    void conversation.send(message);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-clarity-mask="true">
      <div ref={list} className="brand-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4" role="log" aria-label="Conversación" aria-live="polite">
        {!conversation.messages.length && (
          <div className="flex items-start gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10 text-primary"><Sparkles className="size-4" aria-hidden="true" /></span>
            <p className="rounded-2xl rounded-tl-sm bg-neutral-900 px-3 py-2.5 text-sm leading-relaxed text-white">¡Hola! Soy el asistente de TheNextTicket. Encuentra eventos, descubre entradas y mesas, o consulta dudas sobre tu compra.</p>
          </div>
        )}
        {conversation.messages.map(message => (
          <div key={message.id} className={message.role === "visitor" ? "flex justify-end" : "flex min-w-0 items-start gap-2"}>
            {message.role === "assistant" && <span className="grid size-7 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10 text-primary"><Sparkles className="size-3.5" aria-hidden="true" /></span>}
            <div className={message.role === "visitor" ? "max-w-[90%]" : "min-w-0 flex-1 space-y-2"}>
              <p className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] ${message.role === "visitor" ? "rounded-tr-sm bg-[var(--brand-accent)] text-[#0a0a0a]" : "rounded-tl-sm bg-neutral-900 text-white"}`}>{message.text}</p>
              {message.reply?.cards.map(event => <AssistantEventCard key={event.slug} event={event} onNavigate={onNavigate} />)}
              {signedIn && message.reply?.privateCards?.map((card, index) => <AssistantPrivateCard key={index} card={card} onNavigate={onNavigate} />)}
              {message.loginRequired && <ActionLink action={{ kind: "login", label: "Iniciar sesión" }} onNavigate={onNavigate} />}
              {message.reply?.actions.map((action, index) => <ActionLink key={`${action.kind}-${index}`} action={action} onNavigate={onNavigate} />)}
              {message.failed && (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => {
                    const previous = conversation.messages.filter(item => item.role === "visitor").at(-1);
                    if (previous) submit(previous.text);
                  }} disabled={conversation.pending}>Reintentar</Button>
                  <ActionLink action={{ kind: "explore", label: "Explorar eventos" }} onNavigate={onNavigate} />
                </div>
              )}
            </div>
          </div>
        ))}
        {conversation.pending && <p role="status" className="flex items-center gap-2 pl-8 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Consultando…</p>}
        {!conversation.pending && !!suggestions.length && (
          <div className="flex flex-wrap gap-2 pl-1" aria-label="Preguntas sugeridas">
            {suggestions.map(suggestion => <Button key={suggestion} type="button" variant="outline" size="sm" className="h-auto whitespace-normal rounded-full border-neutral-700 py-1.5 text-left text-xs" onClick={() => submit(suggestion)}>
              {suggestion}
            </Button>)}
          </div>
        )}
      </div>
      <form className="shrink-0 space-y-2 border-t border-neutral-800 bg-black p-3" onSubmit={event => { event.preventDefault(); submit(input); inputRef.current?.focus(); }}>
        <div className="flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">Escribe tu consulta</label>
          <Input ref={inputRef} id={inputId} value={input} onChange={event => setInput(event.target.value)} placeholder="Escribe tu consulta…" maxLength={180} autoComplete="off" className="h-11 rounded-xl bg-neutral-900 text-base md:text-sm" />
          <Button type="submit" size="icon" aria-label="Enviar consulta" disabled={!input.trim() || conversation.pending} className="brand-button brand-button-motion size-11 rounded-xl"><Send aria-hidden="true" /></Button>
        </div>
        {support && <p role="status" className="text-xs">Abre un caso para que un asesor te responda en Mis casos. Solo se enviará lo que escribas allí.</p>}
        {(signedIn || showNotices) && <Button asChild variant="outline" size="sm" className="w-full justify-between">
          <Link href={signedIn ? "/notifications" : getLoginHref("/notifications")} onClick={onNavigate}>
            Mis avisos
            {signedIn && !!inbox.data?.unread && <Badge variant="outline">{inbox.data.unread} sin leer</Badge>}
          </Link>
        </Button>}
        {showNotices && <p role="status" className="text-xs">{signedIn
          ? inbox.isError ? "No pude consultar tus avisos." : inbox.isPending ? "Consultando avisos…" : inbox.data.items[0]?.title || "No tienes avisos."
          : "Inicia sesión para consultar tus avisos."}</p>}
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] leading-tight text-muted-foreground">No compartas datos personales, bancarios ni códigos.</p>
          <Button asChild size="sm" variant="outline" onClick={onNavigate}>
            <Link href={signedIn ? "/soporte" : getLoginHref("/soporte")}>{support ? "Abrir mis casos" : "Hablar con asesor"}</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
