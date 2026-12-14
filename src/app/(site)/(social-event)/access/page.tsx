"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdmissionReversalDialog } from "./AdmissionReversalDialog";
import { AdmissionStatistics } from "./AdmissionStatistics";
import { AdmissionPolicyPanel } from "./AdmissionPolicyPanel";
import { admissionStatusLabels, formatAdmissionTime } from "@/utils/admission-time";
import { Title } from "@/components/ui/title/Title";

type Event = {
  id: string;
  title: string;
  eventDate: string;
  user: { name: string | null; username: string };
};

function eventLabel(event: Event) {
  const organizer = event.user?.name?.trim() || event.user?.username;
  return organizer ? `${event.title} — ${organizer}` : event.title;
}
type Assignment = { id: string; status: string; event: Event };
type Staff = { id: string; status: string; user: { name: string | null; email: string } };
type Result = { status: string; reversedAt?: string; redeemedAt?: string; ticketName?: string; boundary?: string; timeZone?: string | null; sessionName?: string | null };
type Scan = {
  id: string; result: string; createdAt: string; actor: { name: string | null; username: string };
  reason?: string | null; originalAt?: string; reversedAt?: string; canReverse: boolean;
};
type HistorySnapshot = { scans: Scan[]; updatedAt: string };

export default function AccessPage() {
  const user = useAuthStore(state => state.user);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [managed, setManaged] = useState<Event[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const events = [...managed, ...assignments.filter(a => a.status === "accepted" && !managed.some(e => e.id === a.event.id)).map(a => a.event)];
  const canManage = managed.some(event => event.id === selected);
  const eventSelect = useRef<HTMLSelectElement>(null);

  const refresh = useCallback(async (eventId?: string | null) => {
    const [a, e] = await Promise.all([eventApi.get<Assignment[]>("/admission/assignments"), eventApi.get<Event[]>("/admission/managed-events")]);
    setAssignments(a.data);
    setManaged(e.data);
    if (eventId && e.data.some(event => event.id === eventId)) {
      setSelected(current => current || eventId);
    }
  }, []);

  useEffect(() => {
    const eventId = new URLSearchParams(window.location.search).get("eventId");
    refresh(eventId).catch(() => setError("No se pudieron cargar los eventos.")).finally(() => setLoading(false));
  }, [refresh]);

  const accept = async (id: string) => {
    try { await eventApi.post(`/admission/assignments/${encodeURIComponent(id)}/accept`); await refresh(); }
    catch { setError("No se pudo aceptar la invitación."); }
  };

  function onPermissionLost(eventId: string) {
    setError("Ya no tienes permiso para este evento. Selecciona otro evento asignado o pide ayuda al responsable del acceso.");
    setAssignments(current => current.filter(item => item.event.id !== eventId));
    setManaged(current => current.filter(event => event.id !== eventId));
    setSelected(current => current === eventId ? "" : current);
    eventSelect.current?.focus();
    void refresh().catch(() => {});
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2"><Title title="Control de acceso">{null}</Title><p className="px-2 text-sm text-muted-foreground md:px-0">Gestiona el personal y valida las entradas de cada evento.</p></header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading && <p role="status">Cargando eventos...</p>}
      {assignments.some(item => item.status === "pending") && (
        <section className="space-y-3 rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">Invitaciones</h2>
          {assignments.filter(item => item.status === "pending").map(item => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3"><span>{eventLabel(item.event)}</span><Button type="button" variant="outline" onClick={() => accept(item.id)}>Aceptar invitación</Button></div>
          ))}
        </section>
      )}
      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <label htmlFor="access-event" className="block text-sm font-medium">Evento</label>
        <select ref={eventSelect} id="access-event" className="min-h-11 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" value={selected} onChange={event => { setError(""); setSelected(event.target.value); }}>
          <option value="">Selecciona un evento</option>
          {events.map(event => <option key={event.id} value={event.id}>{eventLabel(event)}</option>)}
        </select>
        {!loading && !events.length && <p className="text-sm text-muted-foreground">No tienes eventos asignados para controlar acceso.</p>}
      </section>
      {selected && user && <EventAccess key={JSON.stringify([user.id, selected])} eventId={selected} userId={String(user.id)} canManage={canManage} onPermissionLost={onPermissionLost} />}
      {!user && <p>Inicia sesión para continuar.</p>}
    </div>
  );
}

type Attempt = { id: string; fingerprint: string; sessionId?: string };

async function fingerprint(code: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function EventAccess({ eventId, userId, canManage, onPermissionLost }: {
  eventId: string;
  userId: string;
  canManage: boolean;
  onPermissionLost: (eventId: string) => void;
}) {
  const eventPath = `/admission/events/${encodeURIComponent(eventId)}`;
  const storageKey = `admission-attempt:${JSON.stringify([userId, eventId])}`;
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [history, setHistory] = useState<HistorySnapshot | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [reversalTarget, setReversalTarget] = useState<Scan>();
  const [statisticsRevision, setStatisticsRevision] = useState(0);
  const historyRefreshButton = useRef<HTMLButtonElement>(null);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sessions, setSessions] = useState<{ id: string; name: string }[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [scheduleError, setScheduleError] = useState(false);
  const [scheduleReady, setScheduleReady] = useState(false);
  const [camera, setCamera] = useState<"closed" | "opening" | "live" | "closing">("closed");
  const readerId = useId();
  const pendingAttempt = useRef<Attempt | null>(null);
  const lastDecoded = useRef("");
  const reader = useRef<Html5Qrcode | null>(null);
  const active = useRef(false);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const historyRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    mounted.current = true;
    try {
      const stored = sessionStorage.getItem(storageKey);
      if (stored) {
        pendingAttempt.current = JSON.parse(stored);
        setAttempt(pendingAttempt.current);
      }
    } catch {
      // Recovery remains available in memory when storage is unavailable.
    }
    return () => {
      mounted.current = false;
      active.current = false;
      const instance = reader.current;
      if (instance?.isScanning) void instance.stop().catch(() => {});
    };
  }, [storageKey]);

  const loadSchedule = useCallback(async () => {
    try {
      const { data } = await eventApi.get<{ id: string; name: string }[]>(`${eventPath}/admission-schedule`, { timeout: 8000 });
      if (!mounted.current) return;
      setSessions(data);
      setSessionId(current => data.some(session => session.id === current) ? current : "");
      setScheduleReady(true);
      setScheduleError(false);
    } catch {
      if (mounted.current) setScheduleError(true);
    }
  }, [eventPath]);

  useEffect(() => {
    void loadSchedule();
    window.addEventListener("focus", loadSchedule);
    return () => window.removeEventListener("focus", loadSchedule);
  }, [loadSchedule]);

  const loadHistory = useCallback(async () => {
    historyRequest.current?.abort();
    const request = new AbortController();
    historyRequest.current = request;
    setHistoryLoading(true);
    setHistoryError(false);
    try {
      const { data } = await eventApi.get<Scan[]>(`${eventPath}/history`, { signal: request.signal, timeout: 8000 });
      if (!request.signal.aborted) setHistory({ scans: data, updatedAt: new Date().toISOString() });
    } catch {
      if (!request.signal.aborted) setHistoryError(true);
    } finally {
      if (!request.signal.aborted) setHistoryLoading(false);
    }
  }, [eventPath]);

  useEffect(() => {
    if (!canManage) return;
    const controller = new AbortController();
    eventApi.get<Staff[]>(`${eventPath}/staff`, { signal: controller.signal })
      .then(({ data }) => setStaff(data))
      .catch(() => { if (!controller.signal.aborted) setError("No se pudo cargar el personal."); });
    void loadHistory();
    return () => {
      controller.abort();
      historyRequest.current?.abort();
    };
  }, [canManage, eventPath, loadHistory]);

  function remember(next: Attempt | null, completedId?: string) {
    pendingAttempt.current = next;
    setAttempt(next);
    try {
      if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else if (completedId && JSON.parse(sessionStorage.getItem(storageKey) ?? "null")?.id === completedId) {
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      // The raw QR code is never written to storage.
    }
  }

  async function confirmAttempt(current: Attempt | null, action: "submit" | "lookup", code = "") {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setError("");
    setResult(null);
    try {
      if (action === "submit") {
        const digest = await fingerprint(code);
        if (!mounted.current) return;
        if (current && current.fingerprint !== digest) {
          setError("Usa el mismo código del intento pendiente o consulta su resultado.");
          return;
        }
        if (!current) {
          current = { id: crypto.randomUUID(), fingerprint: digest, sessionId: sessionId || undefined };
          remember(current);
        }
      }
      if (!current) return;
      const endpoint = `${eventPath}/redeem`;
      const { data } = action === "lookup"
        ? await eventApi.get<Result>(`${endpoint}/${encodeURIComponent(current.id)}`, { timeout: 8000 })
        : await eventApi.post<Result>(endpoint, { token: code, attemptId: current.id, sessionId: current.sessionId }, { timeout: 8000 });
      if (!mounted.current) return;
      setResult(data);
      setToken("");
      remember(null, current.id);
      if (canManage) {
        void loadHistory();
        setStatisticsRevision(current => current + 1);
      }
    } catch (cause) {
      const status = isAxiosError(cause) ? cause.response?.status : undefined;
      if (status === 401 || status === 403) {
        if (!attempt) remember(null, current?.id);
        if (!mounted.current) return;
        if (status === 403) onPermissionLost(eventId);
        else {
          void stop();
          setError("Tu sesión expiró. Inicia sesión de nuevo para continuar.");
        }
      } else if (status === 404 && action === "lookup") {
        setError("El intento aún no aparece registrado. Reintenta con el mismo código.");
      } else if (!current || status === 400) {
        remember(null, current?.id);
        setError("No se pudo enviar el canje. Vuelve a ingresar el código.");
      }
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  function redeem(value: string) {
    const code = value.trim();
    if (!code || (!scheduleReady && !attempt)) return;
    lastDecoded.current = code;
    return confirmAttempt(attempt, "submit", code);
  }

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      await eventApi.post(`${eventPath}/staff`, { email });
      setEmail("");
      const { data } = await eventApi.get<Staff[]>(`${eventPath}/staff`);
      setStaff(data);
    } catch (e: unknown) {
      const response = e as { response?: { data?: { message?: string } } };
      setError(response.response?.data?.message ?? "No se pudo crear la invitación.");
    }
  };

  const revoke = async (id: string) => {
    try {
      await eventApi.delete(`${eventPath}/staff/${encodeURIComponent(id)}`);
      setStaff(current => current.filter(item => item.id !== id));
    } catch { setError("No se pudo revocar el acceso."); }
  };

  async function stop() {
    active.current = false;
    setCamera("closing");
    const instance = reader.current;
    if (instance?.isScanning) await instance.stop().catch(() => {});
    if (mounted.current) setCamera("closed");
  }

  async function start() {
    if (inFlight.current || pendingAttempt.current || camera !== "closed" || !scheduleReady) return;
    setError("");
    setResult(null);
    active.current = true;
    lastDecoded.current = "";
    setCamera("opening");
    try {
      const instance = reader.current ?? new Html5Qrcode(readerId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
      });
      reader.current = instance;
      await instance.start({ facingMode: "environment" }, {
        fps: 10,
        qrbox: (width, height) => {
          const side = Math.max(50, Math.floor(Math.min(width, height) * 0.8));
          return { width: side, height: side };
        },
      }, value => {
        const code = value.trim();
        // A QR held in view must not create a fresh attempt on every decoded frame.
        if (!active.current || !code || inFlight.current || pendingAttempt.current || code === lastDecoded.current) return;
        lastDecoded.current = code;
        setToken(code);
        void confirmAttempt(null, "submit", code);
      }, () => {});
      if (!active.current) {
        if (instance.isScanning) await instance.stop().catch(() => {});
        return;
      }
      setCamera("live");
    } catch {
      active.current = false;
      if (!mounted.current) return;
      setCamera("closed");
      setError("No se pudo abrir la cámara. Revisa sus permisos o registra el ingreso con el código manual.");
    }
  }

  return (
    <>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <section aria-labelledby="register-heading" className="space-y-4 rounded-2xl border bg-card p-5">
        <h2 id="register-heading" className="font-semibold">Registrar ingreso</h2>
        <p className="text-sm text-muted-foreground">Escanear un QR válido registra el ingreso automáticamente.</p>
        {scheduleError && <div className="space-y-2 text-sm">
          <p role="alert">No se pudo actualizar la lista de sesiones.</p>
          <Button type="button" variant="outline" onClick={() => void loadSchedule()}>Volver a consultar sesiones</Button>
        </div>}
        {sessions.length > 0 && <label className="block space-y-1 text-sm"><span>Sesión de ingreso</span>
          <select className="min-h-11 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-ring"
            value={sessionId} disabled={sending || !!attempt || camera === "opening" || camera === "closing"}
            onChange={event => { if (camera === "live") void stop(); setSessionId(event.target.value); setResult(null); setToken(""); }}>
            <option value="">Ingreso general</option>
            {sessions.map(session => <option key={session.id} value={session.id}>{session.name}</option>)}
          </select>
        </label>}
        <div id={readerId} className="mx-auto w-full max-w-sm" />
        <Button type="button" className="brand-button min-h-11 scroll-mb-24 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" disabled={camera === "opening" || camera === "closing" || (camera === "closed" && (sending || !!attempt || !scheduleReady))} onClick={camera === "live" ? () => void stop() : () => void start()}>
          {camera === "opening" ? "Abriendo cámara…" : camera === "closing" ? "Cerrando cámara…" : camera === "live" ? "Cerrar cámara" : "Abrir cámara"}
        </Button>
        <form onSubmit={event => { event.preventDefault(); void redeem(token); }} className="space-y-2">
          <label htmlFor="access-code" className="block text-sm font-medium">Código de la entrada</label>
          <div className="flex flex-wrap items-center gap-2">
            <Input id="access-code" readOnly={sending} value={token} onChange={event => setToken(event.target.value)} autoComplete="off" className="min-h-11 min-w-0 flex-1 basis-40 scroll-mb-24 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
            <Button type="submit" variant="outline" className="min-h-11 max-w-full scroll-mb-24 whitespace-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" disabled={sending || !token.trim() || (!scheduleReady && !attempt)}>{attempt ? "Reintentar el mismo canje" : "Registrar ingreso"}</Button>
          </div>
        </form>
        <div role="status" aria-atomic="true">
          {sending ? <p>Confirmando canje…</p> : attempt ? (
            <p className="rounded-lg bg-amber-50 p-3 text-amber-900">Ingreso sin confirmar. Consulta el intento antes de decidir el ingreso.</p>
          ) : result && (
            <div className={result.status === "redeemed" && !result.reversedAt ? "rounded-lg bg-green-50 p-3 text-green-800" : "rounded-lg bg-amber-50 p-3 text-amber-900"}>
              <p>{result.reversedAt ? "El canje original fue revertido." : result.status === "redeemed" ? `${result.ticketName ?? "Entrada"} válida y canjeada.` : result.status === "already_redeemed" ? `Entrada ya canjeada${result.redeemedAt ? ` el ${new Date(result.redeemedAt).toLocaleString("es-EC")}` : ""}.` : admissionStatusLabels[result.status] ?? "Entrada inválida o de otro evento."}</p>
              {result.reversedAt && <p className="text-sm">Para registrar el ingreso, vuelve a presentar el pase.</p>}
              {result.boundary && <p className="text-sm">{result.status === "too_early" ? "Apertura" : "Límite de ingreso"}: {formatAdmissionTime(result.boundary, result.timeZone)}{result.timeZone ? ` (${result.timeZone})` : ""}.</p>}
              {result.status === "already_redeemed" && <p className="text-sm">Consulta con el responsable del acceso antes de permitir otro ingreso.</p>}
              {result.status === "wrong_session" && <p className="text-sm">{result.sessionName ? `Selecciona la sesión ${result.sessionName}.` : "Selecciona Ingreso general."}</p>}
              {result.status === "invalid" && <p className="text-sm">Verifica el evento seleccionado y pide la entrada correspondiente.</p>}
            </div>
          )}
          {camera === "live" && !sending && !attempt && <p className="mt-2 text-sm text-muted-foreground">
            {result ? "Listo para escanear el siguiente QR." : "Buscando un QR. Alinea el código dentro del recuadro."}
          </p>}
        </div>
        {attempt && !sending && (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void confirmAttempt(attempt, "lookup")}>Consultar intento</Button>
        )}
      </section>
      {canManage && (
        <section className="space-y-4 rounded-2xl border bg-card p-5">
          <div><h2 className="font-semibold">Personal de acceso</h2><p className="text-sm text-muted-foreground">Invita a una persona con cuenta registrada. Debe aceptar desde Control de acceso.</p></div>
          <form onSubmit={invite} className="flex flex-wrap gap-2"><Input type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="Correo de la persona" aria-label="Correo de la persona" className="flex-1 min-w-48" /><Button type="submit">Invitar</Button></form>
          {staff.filter(item => item.status !== "revoked").map(item => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><div><p className="text-sm font-medium">{item.user.name || item.user.email}</p><p className="text-xs text-muted-foreground">{item.user.email} · {item.status === "accepted" ? "Aceptada" : "Pendiente"}</p></div><Button type="button" variant="outline" onClick={() => revoke(item.id)}>Revocar</Button></div>
          ))}
        </section>
      )}
      {canManage && <AdmissionPolicyPanel eventPath={eventPath} onPolicySaved={loadSchedule} />}
      {canManage && <AdmissionStatistics eventPath={eventPath} revision={statisticsRevision} />}
      {canManage && reversalTarget && <AdmissionReversalDialog eventPath={eventPath} scan={reversalTarget}
        onClose={() => { setReversalTarget(undefined); requestAnimationFrame(() => historyRefreshButton.current?.focus()); }}
        onConfirmed={() => { void loadHistory(); setStatisticsRevision(current => current + 1); }} />}
      {canManage && (
        <section aria-labelledby="history-heading" className="space-y-3 rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 id="history-heading" className="font-semibold">Historial de validaciones</h2>
              <p className="text-sm text-muted-foreground">Últimas 100 lecturas del evento.</p>
            </div>
            <Button ref={historyRefreshButton} type="button" variant="outline" className="min-h-11 scroll-mb-24 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" aria-disabled={historyLoading} onClick={() => { if (!historyLoading) void loadHistory(); }}>Actualizar historial</Button>
          </div>
          <div role="status" aria-atomic="true" className="space-y-1 text-sm text-muted-foreground">
            {history && <p>Última actualización: <time dateTime={history.updatedAt}>{new Date(history.updatedAt).toLocaleString("es-EC")}</time></p>}
            {historyLoading && <p>{history ? "Actualizando historial…" : "Cargando historial…"}</p>}
            {history?.scans.length === 0 && !historyLoading && !historyError && <p>Aún no hay validaciones.</p>}
          </div>
          {historyError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {history ? "No se pudo actualizar el historial. Se muestra la última consulta correcta." : "No se pudo cargar el historial. Vuelve a intentar."}
          </p>}
          {history && history.scans.length > 0 && (
            <ul role="list" aria-label="Lecturas recientes">
              {history.scans.map(scan => (
                <li key={scan.id} className="flex flex-wrap justify-between gap-2 break-words border-t py-3 text-sm">
                  <div className="min-w-0">
                    <p>{scan.result === "reversed" ? "Canje revertido" : scan.result === "redeemed" ? "Entrada canjeada" : scan.result === "already_redeemed" ? "Ya canjeada" : admissionStatusLabels[scan.result] ?? "Código inválido"}</p>
                    <p className="text-muted-foreground">{scan.actor.name || scan.actor.username}</p>
                    {scan.reversedAt && <p className="text-muted-foreground">Revertido el {new Date(scan.reversedAt).toLocaleString("es-EC")}</p>}
                    {scan.originalAt && <p className="text-muted-foreground">Canje original: {new Date(scan.originalAt).toLocaleString("es-EC")}</p>}
                    {scan.reason && <p className="break-words">Motivo: {scan.reason}</p>}
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <time dateTime={scan.createdAt} className="text-muted-foreground">{new Date(scan.createdAt).toLocaleString("es-EC")}</time>
                    {scan.canReverse && <Button type="button" variant="outline" onClick={() => setReversalTarget(scan)}>Revertir canje</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
