"use client";

import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAdmissionTime } from "@/utils/admission-time";

type Session = { id: string; name: string; opensAt: string; closesAt: string };
type Policy = {
  admissionTimeZone: string | null;
  admissionExpiresAt: string | null;
  admissionOpensAt: string | null;
  admissionClosesAt: string | null;
  admissionSessions: Session[];
  eventTicketTypes: { id: string; name: string; admissionSessionId: string | null }[];
};

function localTime(value: string | null, timeZone: string | null) {
  if (!value || !timeZone) return "";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZoneName: "longOffset",
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}${parts.timeZoneName.slice(3) || "+00:00"}`;
}

function serverMessage(error: unknown) {
  return isAxiosError<{ message?: string }>(error) ? error.response?.data?.message ?? "No se pudo guardar la configuración." : "No se pudo guardar la configuración.";
}

export function AdmissionPolicyPanel({ eventPath, onPolicySaved }: { eventPath: string; onPolicySaved: () => void }) {
  const [policy, setPolicy] = useState<Policy>();
  const [revision, setRevision] = useState(0);
  const [sessionId, setSessionId] = useState<string>();
  const [loadingError, setLoadingError] = useState(false);
  const endpoint = `${eventPath}/admission-policy`;

  useEffect(() => {
    const controller = new AbortController();
    eventApi.get<Policy>(endpoint, { signal: controller.signal })
      .then(({ data }) => setPolicy(data))
      .catch(() => { if (!controller.signal.aborted) setLoadingError(true); });
    return () => controller.abort();
  }, [endpoint]);

  function saved(next: Policy) {
    setPolicy(next);
    setRevision(current => current + 1);
    onPolicySaved();
  }

  return (
    <details className="rounded-2xl border bg-card p-5">
      <summary className="cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-ring">Vigencia y horarios de ingreso</summary>
      {!policy ? <p role={loadingError ? "alert" : "status"} className="mt-4 text-sm">{loadingError ? "No se pudo consultar la configuración." : "Cargando configuración…"}</p> : (
        <div className="mt-4 space-y-6">
          {revision > 0 && <p role="status" className="text-sm">Configuración guardada.</p>}
          <EventPolicyForm key={revision} endpoint={endpoint} policy={policy} onSaved={saved} />
          {policy.admissionTimeZone && <div className="space-y-3 border-t pt-4">
            <h3 className="font-semibold">Sesiones de ingreso</h3>
            <ul className="space-y-2">
              {policy.admissionSessions.map(session => <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{session.name} · {formatAdmissionTime(session.opensAt, policy.admissionTimeZone)} – {formatAdmissionTime(session.closesAt, policy.admissionTimeZone)}</span>
                <Button type="button" variant="outline" onClick={() => setSessionId(session.id)}>Editar {session.name}</Button>
              </li>)}
            </ul>
            <Button type="button" variant="outline" onClick={() => setSessionId("new")}>Añadir sesión</Button>
            {sessionId && <SessionForm key={`${revision}:${sessionId}`} eventPath={eventPath} policy={policy} sessionId={sessionId}
              close={() => setSessionId(undefined)} onSaved={next => { saved(next); setSessionId(undefined); }} />}
          </div>}
        </div>
      )}
    </details>
  );
}

function TimeFields({ policy, session }: { policy: Policy; session?: Session }) {
  return <div className="grid gap-3 md:grid-cols-2">
    <label className="space-y-1 text-sm"><span>Apertura</span><Input name="opens" placeholder="2026-12-14T18:00"
      defaultValue={localTime(session?.opensAt ?? policy.admissionOpensAt, policy.admissionTimeZone)} /></label>
    <label className="space-y-1 text-sm"><span>Cierre</span><Input name="closes" placeholder="2026-12-15T01:00"
      defaultValue={localTime(session?.closesAt ?? policy.admissionClosesAt, policy.admissionTimeZone)} /></label>
  </div>;
}

const localHint = "Formato AAAA-MM-DDTHH:mm. Si una hora se repite por el cambio de horario, añade el desplazamiento UTC, por ejemplo -04:00.";

function EventPolicyForm({ endpoint, policy, onSaved }: { endpoint: string; policy: Policy; onSaved: (policy: Policy) => void }) {
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  return <form className="space-y-3" onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setFeedback("");
    setBusy(true);
    try {
      const { data } = await eventApi.put<Policy>(endpoint, {
        timeZone: String(form.get("timeZone")).trim(),
        expires: String(form.get("expires")).trim() || null,
        opens: String(form.get("opens")).trim() || null,
        closes: String(form.get("closes")).trim() || null,
        extendExisting: form.has("extendExisting"),
        reason: String(form.get("reason")).trim(),
      });
      onSaved(data);
    } catch (error) {
      setFeedback(serverMessage(error));
    } finally {
      setBusy(false);
    }
  }}>
    <h3 className="font-semibold">Horario del evento</h3>
    <p className="text-sm text-muted-foreground">{localHint} Deja ambas horas vacías si el evento no tiene ventana.</p>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="space-y-1 text-sm"><span>Zona horaria IANA</span><Input name="timeZone" required maxLength={100} placeholder="America/Bogota" defaultValue={policy.admissionTimeZone ?? ""} /></label>
      <label className="space-y-1 text-sm"><span>Vencimiento de ingreso para nuevos pases</span><Input name="expires" placeholder="2026-12-14T22:00" defaultValue={localTime(policy.admissionExpiresAt, policy.admissionTimeZone)} /></label>
    </div>
    <TimeFields policy={policy} />
    <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" name="extendExisting" />
      Ampliar también los pases adquiridos con vencimiento anterior</label>
    <label className="block space-y-1 text-sm"><span>Motivo del cambio de horario</span><Input name="reason" required maxLength={500} /></label>
    <Button type="submit" className="brand-button" disabled={busy}>{busy ? "Guardando…" : "Guardar horario"}</Button>
    {feedback && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{feedback}</p>}
  </form>;
}

function SessionForm({ eventPath, policy, sessionId, close, onSaved }: {
  eventPath: string; policy: Policy; sessionId: string; close: () => void; onSaved: (policy: Policy) => void;
}) {
  const session = policy.admissionSessions.find(item => item.id === sessionId);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  return <form className="space-y-3" onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setFeedback("");
    try {
      const { data } = await eventApi.put<Policy>(`${eventPath}/admission-sessions/${encodeURIComponent(sessionId)}`, {
        name: String(form.get("name")).trim(), opens: String(form.get("opens")).trim(), closes: String(form.get("closes")).trim(),
        ticketTypeIds: form.getAll("ticketTypeIds"), reason: String(form.get("reason")).trim(),
      });
      onSaved(data);
    } catch (error) {
      setFeedback(serverMessage(error));
    } finally {
      setBusy(false);
    }
  }}>
    <label className="block space-y-1 text-sm"><span>Nombre de la sesión</span><Input name="name" required maxLength={100} defaultValue={session?.name} /></label>
    <TimeFields policy={policy} session={session} />
    <fieldset className="space-y-2 text-sm">
      <legend className="mb-2 font-medium">Tipos para próximas compras de esta sesión</legend>
      {policy.eventTicketTypes.filter(type => !type.admissionSessionId || type.admissionSessionId === sessionId).map(type =>
        <label key={type.id} className="flex gap-2"><input type="checkbox" name="ticketTypeIds" value={type.id} defaultChecked={type.admissionSessionId === sessionId} />{type.name}</label>)}
    </fieldset>
    <label className="block space-y-1 text-sm"><span>Motivo del cambio de sesión</span><Input name="reason" required maxLength={500} /></label>
    <div className="flex flex-wrap gap-2"><Button type="submit" className="brand-button" disabled={busy}>{busy ? "Guardando…" : "Guardar sesión"}</Button>
      <Button type="button" variant="outline" onClick={close} disabled={busy}>Cancelar edición</Button></div>
    {feedback && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{feedback}</p>}
  </form>;
}
