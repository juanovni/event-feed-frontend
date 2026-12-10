"use client";

import { useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Landmark } from "lucide-react";
import { toast } from "sonner";
import { eventApi } from "@/api/event.api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type Connection = {
  id: string;
  beneficiaryName: string;
  beneficiaryEmail?: string | null;
  bankAccount: string;
  accountType: "AHORROS" | "CORRIENTE";
  emailAlias: string;
  status: "PENDING" | "ACTIVE" | "DISABLED";
  lastBankNoticeAt: string | null;
};

type EventPaymentSettings = {
  id: string;
  title: string;
  eventDate: string;
  publicationStatus: string;
  smartPayConnectionId: string | null;
  smartPayPaused?: boolean;
};

type Step = "bank" | "gmail" | "test";
const steps = [
  { id: "bank", label: "Datos bancarios" },
  { id: "gmail", label: "Conectar Gmail" },
  { id: "test", label: "Verificar abono" },
] as const;
const bankSender = "bancavirtual@bancoguayaquil.com";
const bankSubject = "TRANSFERENCIAS INTERNAS";
export const accountLabel = ({ bankAccount, accountType }: Connection) =>
  `Banco Guayaquil · ${accountType === "AHORROS" ? "Ahorros" : "Corriente"} •••• ${bankAccount.slice(-4)}`;
const statusLabel = { PENDING: "Pendiente", ACTIVE: "Activa", DISABLED: "Deshabilitada" } as const;
const selectClass = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary";

function message(error: unknown, fallback: string) {
  const detail = isAxiosError(error) ? error.response?.data?.message : undefined;
  return typeof detail === "string" ? detail : fallback;
}

export function EventPaymentRow({ event, accounts, userId, label = event.title }: { event: EventPaymentSettings; accounts: Connection[]; userId: string; label?: string }) {
  const [selected, setSelected] = useState(event.smartPayConnectionId ?? "");
  const client = useQueryClient();
  const canEnable = new Date(event.eventDate) > new Date();
  const save = useMutation({
    mutationFn: () => eventApi.put(`/smartpay/events/${encodeURIComponent(event.id)}`, { connectionId: selected || null }),
    onSuccess: refreshPaymentSettings,
  });
  const availability = useMutation({
    mutationFn: () => eventApi.patch(`/smartpay/events/${encodeURIComponent(event.id)}/availability`, { paused: !event.smartPayPaused }),
    onSuccess: refreshPaymentSettings,
  });
  const isSaving = save.isPending || availability.isPending;

  async function refreshPaymentSettings() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["smartpay-events", userId] }),
      client.invalidateQueries({ queryKey: ["event-reviews", "mine", userId] }),
    ]);
    toast.success("Método de pago actualizado.");
  }

  return (
    <form className="grid items-end gap-3 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={`smartpay-event-${event.id}`}>{label}</Label>
        <select id={`smartpay-event-${event.id}`} className={selectClass} value={selected} onChange={e => setSelected(e.target.value)} disabled={isSaving}>
          <option value="">Sin cuenta vinculada</option>
          {event.smartPayConnectionId && (!canEnable || !accounts.some(account => account.id === event.smartPayConnectionId)) && (
            <option value={event.smartPayConnectionId} disabled>Cuenta vinculada · no disponible</option>
          )}
          {canEnable && accounts.map(account => <option key={account.id} value={account.id}>{accountLabel(account)}</option>)}
        </select>
      </div>
      <Button type="submit" variant="outline" disabled={isSaving || selected === (event.smartPayConnectionId ?? "")}>
        {save.isPending ? "Guardando…" : "Guardar método"}
      </Button>
      {event.smartPayConnectionId && (
        <div className="space-y-2 sm:col-span-2">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving || (!!event.smartPayPaused && (!canEnable || !accounts.some(account => account.id === event.smartPayConnectionId)))}
            onClick={() => availability.mutate()}
          >
            {event.smartPayPaused ? "Reactivar SmartPay" : "Desactivar SmartPay"}
          </Button>
        </div>
      )}
      {(save.isError || availability.isError) && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">{message(availability.error ?? save.error, "No se pudo actualizar SmartPay.")}</p>
      )}
    </form>
  );
}

export function SmartPayAccounts({ userId, requestedEventId }: { userId: string; requestedEventId?: string | null }) {
  const client = useQueryClient();
  const queryKey = ["smartpay-accounts", userId] as const;
  const [showAccounts, setShowAccounts] = useState(false);
  const [step, setStep] = useState<Step | null>(null);
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [account, setAccount] = useState({ beneficiaryName: "", beneficiaryEmail: "", bankAccount: "", accountType: "AHORROS" });
  const [beneficiaryEmail, setBeneficiaryEmail] = useState("");
  const [reference, setReference] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const accounts = useQuery({
    queryKey,
    queryFn: async () => (await eventApi.get<Connection[]>("/smartpay/connections")).data,
  });
  const events = useQuery({
    queryKey: ["smartpay-events", userId],
    enabled: !!requestedEventId,
    queryFn: async () => (await eventApi.get<EventPaymentSettings[]>("/smartpay/events")).data,
  });
  const connection = accounts.data?.find(item => item.id === connectionId);
  const activeAccounts = accounts.data?.filter(item => item.status === "ACTIVE") ?? [];
  const pendingAccount = accounts.data?.find(item => item.status === "PENDING");
  const requestedEvent = events.data?.find(event => event.id === requestedEventId);
  const listedEvents = requestedEvent
    ? [requestedEvent, ...(events.data ?? []).filter(event => event.id !== requestedEvent.id)]
    : events.data ?? [];


  const create = useMutation({
    mutationFn: async () => (await eventApi.post<Connection>("/smartpay/connections", account)).data,
    onSuccess: (created) => {
      client.setQueryData<Connection[]>(queryKey, previous => [created, ...(previous ?? [])]);
      setAccount({ beneficiaryName: "", beneficiaryEmail: "", bankAccount: "", accountType: "AHORROS" });
      setBeneficiaryEmail(created.beneficiaryEmail ?? "");
      saveBeneficiaryEmail.reset();
      setConnectionId(created.id);
      setStep("gmail");
      void client.invalidateQueries({ queryKey });
    },
  });
  const saveBeneficiaryEmail = useMutation({
    mutationFn: ({ id, email }: { id: string; email: string }) =>
      eventApi.patch(`/smartpay/connections/${encodeURIComponent(id)}/beneficiary-email`, { beneficiaryEmail: email }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey });
      toast.success("Correo del beneficiario actualizado.");
    },
  });
  const activate = useMutation({
    mutationFn: (id: string) => eventApi.post(`/smartpay/connections/${encodeURIComponent(id)}/activate`, { reference, confirmedCredit: true }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey });
      setReference("");
      setConfirmed(false);
      toast.success("Cuenta SmartPay activada.");
    },
  });

  const openNewAccount = () => {
    create.reset();
    setConnectionId(null);
    setStep("bank");
  };

  const openConnection = (item: Connection) => {
    activate.reset();
    saveBeneficiaryEmail.reset();
    setBeneficiaryEmail(item.beneficiaryEmail ?? "");
    setReference("");
    setConfirmed(false);
    setConnectionId(item.id);
    setStep(item.status === "PENDING" && !item.lastBankNoticeAt ? "gmail" : "test");
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado.`);
    } catch {
      toast.error("Selecciona el texto y cópialo manualmente.");
    }
  };

  const submitActivation = (event: FormEvent) => {
    event.preventDefault();
    if (connection?.lastBankNoticeAt && confirmed && reference) activate.mutate(connection.id);
  };

  return (
    <section aria-labelledby="smartpay-accounts-title" className="space-y-5">
      <h2 id="smartpay-accounts-title" className="text-lg font-semibold">Integraciones bancarias</h2>
      {accounts.isPending && <p role="status" className="text-sm text-muted-foreground">Cargando cuentas…</p>}
      {accounts.isError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las cuentas bancarias.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <article className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold"><Landmark className="size-5 text-primary" aria-hidden="true" />Banco Guayaquil</h3>
            {accounts.data && (
              <Badge variant="outline">{activeAccounts.length ? "Activa" : pendingAccount ? "Pendiente de verificación" : "Disponible"}</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">Recibe transferencias en tu cuenta de Banco Guayaquil.</p>
          {activeAccounts.length > 0 && (
            <p className="text-sm">{activeAccounts.map(item => `•••• ${item.bankAccount.slice(-4)}`).join(" · ")}</p>
          )}
          <Button
            type="button"
            className="brand-button mt-auto"
            disabled={accounts.isPending || accounts.isError || create.isPending || activate.isPending}
            aria-expanded={showAccounts || step !== null}
            onClick={() => {
              if (activeAccounts.length) {
                if (showAccounts) setStep(null);
                setShowAccounts(!showAccounts);
              } else if (pendingAccount) {
                setShowAccounts(true);
                openConnection(pendingAccount);
              } else {
                openNewAccount();
              }
            }}
          >
            {activeAccounts.length ? "Administrar cuentas" : pendingAccount ? "Continuar configuración" : "Integrar"}
          </Button>
        </article>
        <article className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold"><Landmark className="size-5 text-muted-foreground" aria-hidden="true" />Banco Pichincha</h3>
            <Badge variant="outline">Próximamente</Badge>
          </div>
        </article>
      </div>
      {showAccounts && !!accounts.data?.length && (
        <div className="space-y-3">
          <Button type="button" variant="outline" disabled={create.isPending || activate.isPending} onClick={openNewAccount}>Agregar cuenta</Button>
          <ul className="space-y-2">
            {accounts.data.map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
                <div>
                  <p className="font-medium">{accountLabel(item)}</p>
                  <p className="text-sm text-muted-foreground">{item.beneficiaryName}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{statusLabel[item.status]}</Badge>
                  <Button type="button" variant="outline" disabled={activate.isPending} onClick={() => openConnection(item)}>
                    {item.status === "PENDING" ? "Continuar configuración" : "Ver conexión"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step && (
        <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ol aria-label="Configuración de Banco Guayaquil" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {steps.map(({ id, label }) => (
                <li key={id} aria-current={step === id ? "step" : undefined} className={step === id ? "font-semibold text-primary" : "text-muted-foreground"}>{label}</li>
              ))}
            </ol>
            <Button type="button" variant="ghost" disabled={create.isPending || activate.isPending} onClick={() => setStep(null)}>Cerrar configuración</Button>
          </div>
          {step === "bank" && (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); create.mutate(); }}>
              <div className="space-y-2">
                <Label htmlFor="smartpay-account-type">Tipo de cuenta</Label>
                <select id="smartpay-account-type" className={selectClass} value={account.accountType} onChange={e => setAccount({ ...account, accountType: e.target.value })}>
                  <option value="AHORROS">Ahorros</option>
                  <option value="CORRIENTE">Corriente</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="smartpay-beneficiary">Titular</Label>
                <Input id="smartpay-beneficiary" required maxLength={120} value={account.beneficiaryName} onChange={e => setAccount({ ...account, beneficiaryName: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="smartpay-account">Número completo de cuenta</Label>
                <Input id="smartpay-account" required inputMode="numeric" minLength={8} maxLength={24} autoComplete="off" value={account.bankAccount} onChange={e => setAccount({ ...account, bankAccount: e.target.value.replace(/\D/g, "") })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="smartpay-new-beneficiary-email">Correo del beneficiario (opcional)</Label>
                <Input id="smartpay-new-beneficiary-email" type="email" maxLength={254} value={account.beneficiaryEmail}
                  onChange={e => setAccount({ ...account, beneficiaryEmail: e.target.value })} />
                <p className="text-xs text-muted-foreground">Se muestra al comprador por si su banco lo solicita.</p>
              </div>
              {create.isError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{message(create.error, "No se pudo generar el alias de SmartPay.")}</p>}
              <Button type="submit" className="brand-button w-fit" disabled={create.isPending}>{create.isPending ? "Registrando…" : "Registrar y obtener alias"}</Button>
            </form>
          )}

          {connection && (step === "gmail" || step === "test") && (
            <>
              <form className="space-y-2 rounded-lg border p-3" onSubmit={e => {
                e.preventDefault();
                saveBeneficiaryEmail.mutate({ id: connection.id, email: beneficiaryEmail.trim() });
              }}>
                <Label htmlFor="smartpay-edit-beneficiary-email">Correo del beneficiario (opcional)</Label>
                <p className="text-xs text-muted-foreground">Se muestra al comprador por si su banco lo solicita. Déjalo vacío para quitarlo.</p>
                <div className="flex flex-wrap gap-2">
                  <Input id="smartpay-edit-beneficiary-email" className="w-full sm:max-w-xs" type="email" maxLength={254}
                    value={beneficiaryEmail} disabled={saveBeneficiaryEmail.isPending} onChange={e => setBeneficiaryEmail(e.target.value)} />
                  <Button type="submit" variant="outline" disabled={saveBeneficiaryEmail.isPending || beneficiaryEmail.trim() === (connection.beneficiaryEmail ?? "")}>
                    Guardar correo
                  </Button>
                </div>
                {saveBeneficiaryEmail.isError && <p role="alert" className="text-sm text-destructive">{message(saveBeneficiaryEmail.error, "No se pudo guardar el correo.")}</p>}
              </form>
              <div className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-semibold">Alias de reenvío</p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 break-all text-sm">{connection.emailAlias}</code>
                  <Button type="button" size="sm" variant="outline" onClick={() => void copy(connection.emailAlias, "Alias")}><Copy aria-hidden="true" />Copiar alias</Button>
                </div>
              </div>
              {step === "gmail" ? (
                <>
                  <h3 className="font-semibold">Configura el reenvío en Gmail</h3>
                  <ol className="list-decimal space-y-3 pl-5 text-sm">
                    <li>Antes de continuar, pide al equipo de TheNextTicket que conecte el alias al receptor SmartPay en Cloudflare.</li>
                    <li>Desde el Gmail registrado en Banco Guayaquil, abre <strong>Configuración → Ver toda la configuración → Reenvío y correo POP/IMAP → Añadir una dirección de reenvío</strong> y pega el alias.</li>
                    <li>Completa la confirmación de Gmail. En el piloto, el enlace llega al buzón de prueba gestionado por el equipo de TheNextTicket. Mantén marcado <strong>Desactivar reenvío</strong> para el reenvío general.</li>
                    <li>En las opciones de búsqueda de Gmail, crea un filtro con estos campos:
                      <dl className="mt-2 grid gap-x-3 gap-y-1 rounded-lg border p-3 sm:grid-cols-[auto_minmax(0,1fr)]">
                        <dt className="text-muted-foreground">De</dt><dd className="break-all font-mono">{bankSender}</dd>
                        <dt className="text-muted-foreground">Asunto</dt><dd className="font-mono">{bankSubject}</dd>
                        <dt className="text-muted-foreground">Acción</dt><dd><strong>Reenviarlo a</strong> → tu alias SmartPay</dd>
                      </dl>
                    </li>
                    <li>En <strong>Filtros y direcciones bloqueadas</strong>, comprueba el destinatario y ambos criterios. Retira cualquier filtro de SmartPay que reenvíe todos los correos de ese remitente.</li>
                  </ol>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button type="button" className="brand-button" onClick={() => setStep("test")}>Ir a transferencia de prueba</Button>
                    <Button asChild variant="outline"><a href="https://support.google.com/mail/answer/10957?hl=es" target="_blank" rel="noopener noreferrer">Ayuda de Gmail</a></Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="outline">{statusLabel[connection.status]}</Badge>
                    <Badge variant="outline">{connection.lastBankNoticeAt ? "Aviso bancario recibido" : "Sin aviso bancario"}</Badge>
                    {connection.lastBankNoticeAt && <span className="text-xs text-muted-foreground">
                      Último aviso {new Date(connection.lastBankNoticeAt).toLocaleString("es-EC", { timeZone: "America/Guayaquil" })}
                    </span>}
                  </div>
                  {connection.status === "PENDING" && (
                    <form className="space-y-3" onSubmit={submitActivation}>
                      <p className="text-sm text-muted-foreground">Después de guardar el filtro, recibe una transferencia interna de prueba. Actualiza el estado y verifica el abono en tus movimientos bancarios.</p>
                      <div className="max-w-sm space-y-2">
                        <Label htmlFor="smartpay-test-reference">Número de comprobante</Label>
                        <Input id="smartpay-test-reference" required inputMode="numeric" maxLength={32} autoComplete="off" value={reference} onChange={e => setReference(e.target.value.replace(/\D/g, ""))} />
                      </div>
                      <label className="flex items-start gap-2 text-sm">
                        <input type="checkbox" className="mt-1" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
                        Verifiqué este abono en los movimientos de mi cuenta.
                      </label>
                      {activate.isError && <p role="alert" className="text-sm text-destructive">{message(activate.error, "No se pudo activar la cuenta.")}</p>}
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" className="brand-button" disabled={!connection.lastBankNoticeAt || !confirmed || !reference || activate.isPending}>Activar cuenta</Button>
                        <Button type="button" variant="outline" disabled={accounts.isFetching} onClick={() => void accounts.refetch()}>Actualizar estado</Button>
                      </div>
                    </form>
                  )}
                  <Button type="button" variant="ghost" onClick={() => setStep("gmail")}>Ver instrucciones de Gmail</Button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {requestedEventId && (
        <section aria-labelledby="smartpay-event-settings" className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
          <h3 id="smartpay-event-settings" className="font-semibold">Métodos de pago por evento</h3>
          {events.isPending && <p role="status" className="text-sm text-muted-foreground">Cargando eventos…</p>}
          {events.isError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar tus eventos.</p>}
          {events.data?.length === 0 && <p className="text-sm text-muted-foreground">Tus eventos publicados y vigentes aparecerán aquí.</p>}
          {listedEvents.map(event => (
            <EventPaymentRow key={`${event.id}-${event.smartPayConnectionId ?? "off"}`} event={event} accounts={activeAccounts} userId={userId} />
          ))}
        </section>
      )}
    </section>
  );
}
