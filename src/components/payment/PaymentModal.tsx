"use client";

import { AssistantInline } from "@/components/assistant/AssistantInline";
import { getPublicTicketPrice, isTicketOnSale, ticketTaxRate } from "@/utils/ticket-sale-price";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Clock, Copy, CreditCard, Hourglass, LockKeyhole, Landmark, Plus, Minus, ReceiptText, RefreshCw, ShieldCheck, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Event } from "@/interfaces";
import { formatDate } from "@/utils";
import { Button } from "../ui/button";
import { eventApi } from "@/api/event.api";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import { clearCheckoutKey, getCheckoutKey, rememberCheckoutAttempt, type CheckoutKey } from "@/utils/payment-checkout-key";
import { readCheckoutDraft, updateCheckoutDraft } from "@/utils/checkout-draft";
import { purchasesHref } from "@/utils/purchase-recovery";
import { TableTicketDetails } from "@/components/events/TableTicketDetails";
import { isTableTicket } from "@/utils/table-ticket";
import { useAuthStore } from "@/store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const summaryDate = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  weekday: "short",
  day: "numeric",
  month: "short",
});

const moneyLabel = (cents: number) => "$" + (cents / 100).toFixed(2);

const whatsappConfirmationEnabled = process.env.NEXT_PUBLIC_WHATSAPP_PURCHASE_CONFIRMATION === "true";

const checkoutActionClassName = "brand-button min-h-11 w-full justify-center whitespace-normal rounded-full text-center";

const checkoutSteps = [
  { title: "Entradas", description: "Elige cantidad y localidad" },
  { title: "Datos y pago", description: "Contacto y método de pago" },
  { title: "Confirmación", description: "Datos bancarios o pago" },
];

interface SmartPayCheckout {
  method: "SMARTPAY";
  status: "awaiting_transfer" | "review_required" | "expired" | "approved" | "canceled" | "rejected";
  attemptId: string;
  ticketId: string;
  amountCents: number;
  entryCount?: number;
  creditConfirmed?: boolean;
  whatsappNoticeSent?: boolean;
  currency: string;
  expiresAt: string | null;
  bank: string;
  bankAccount: string;
  beneficiaryName: string;
  beneficiaryEmail?: string | null;
  accountType: string;
  reference: string | null;
  orderCode?: string | null;
}

const transferProgressStyles = {
  complete: { icon: Check, colors: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" },
  waiting: { icon: Clock, colors: "border-amber-400/40 bg-amber-400/10 text-amber-300" },
  rejected: { icon: X, colors: "border-red-400/40 bg-red-400/10 text-red-300" },
  stopped: { icon: LockKeyhole, colors: "border-border bg-background text-muted-foreground" },
};

function TransferProgressStep({ title, label, state, children }: {
  title: string;
  label: string;
  state: keyof typeof transferProgressStyles;
  children: string;
}) {
  const { icon: Icon, colors } = transferProgressStyles[state];
  return (
    <li className="flex items-start gap-3">
      <span className={`mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border ${colors}`}>
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h4 className="text-sm font-semibold">{title}</h4>
          <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${colors}`}>{label}</span>
        </div>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </li>
  );
}

function SmartPayTransferProgress({ transfer, reservationActive, copyReference }: {
  transfer: SmartPayCheckout;
  reservationActive: boolean;
  copyReference: (reference: string) => void;
}) {
  const approved = transfer.status === "approved";
  const rejected = transfer.status === "rejected";
  const validated = approved || Boolean(transfer.creditConfirmed);
  const status = approved ? {
    title: "Tu pago fue aprobado", label: "Pago validado", icon: Check, tone: "complete",
    description: "Tus entradas ya están disponibles en tu cuenta.",
  } as const : rejected ? {
    title: "Tu comprobante fue rechazado", label: "Rechazado", icon: X, tone: "rejected",
    description: "Si ya transferiste, contacta al organizador antes de volver a pagar.",
  } as const : validated ? {
    title: "Tu abono fue confirmado", label: "Entradas pendientes", icon: Hourglass, tone: "waiting",
    description: reservationActive
      ? "Tu pago ya está validado. Tus entradas aún están pendientes de habilitación."
      : "Tu pago ya está validado. Como la reserva venció, la habilitación de tus entradas depende de que aún haya cupo.",
  } as const : {
    title: "Tu comprobante está en revisión", label: "Pendiente de validación", icon: Hourglass, tone: "waiting",
    description: reservationActive
      ? "Registramos tu comprobante. Tus entradas estarán disponibles en tu cuenta cuando se apruebe el pago."
      : "La reserva venció. Si se confirma el abono, la habilitación de tus entradas depende de que aún haya cupo.",
  } as const;

  const StatusIcon = status.icon;
  const colors = transferProgressStyles[status.tone].colors;
  return (
    <div className="space-y-4">
      <section aria-labelledby="smartpay-progress-status" className="flex items-start gap-4 rounded-2xl border bg-muted p-5 sm:p-6">
        <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full border ${colors}`}>
          <StatusIcon aria-hidden="true" className="size-5" />
        </span>
        <div role="status" className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 id="smartpay-progress-status" className="text-lg font-semibold sm:text-xl">{status.title}</h3>
            <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${colors}`}>{status.label}</span>
          </div>
          <p className="text-sm text-muted-foreground">{status.description}</p>
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-labelledby="smartpay-payment-summary" className="min-w-0 space-y-4 rounded-2xl border bg-muted p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 id="smartpay-payment-summary" className="font-semibold">Transferencia bancaria</h3>
              <p className="mt-1 text-2xl font-bold tabular-nums text-primary">{moneyLabel(transfer.amountCents)} {transfer.currency}</p>
            </div>
            <Landmark aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </div>
          <dl className="space-y-3 border-t pt-4 text-sm">
            {transfer.reference && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">Comprobante</dt>
                <dd className="flex min-w-0 items-center gap-1">
                  <span className="break-all font-mono font-semibold">{transfer.reference}</span>
                  <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0"
                    aria-label="Copiar número de comprobante" onClick={() => copyReference(transfer.reference!)}>
                    <Copy aria-hidden="true" />
                  </Button>
                </dd>
              </div>
            )}
            {typeof transfer.entryCount === "number" && (
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">{approved ? "Entradas habilitadas" : reservationActive ? "Entradas reservadas" : "Entradas solicitadas"}</dt>
                <dd className="font-semibold">{transfer.entryCount}</dd>
              </div>
            )}
            {!rejected && (
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">{approved ? "Disponibles en" : "Entrega al aprobarse"}</dt>
                <dd className="font-semibold">Tu cuenta</dd>
              </div>
            )}
          </dl>
          {approved && transfer.whatsappNoticeSent && (
            <p className="border-t pt-3 text-sm text-muted-foreground">Aviso por WhatsApp enviado.</p>
          )}
        </section>

        <section aria-labelledby="smartpay-payment-progress" className="min-w-0 space-y-4 rounded-2xl border bg-muted p-5 sm:p-6">
          <h3 id="smartpay-payment-progress" className="font-semibold">Progreso de tu pago</h3>
          <ol className="space-y-4">
            <TransferProgressStep title={transfer.reference ? "1. Comprobante recibido" : "1. Abono identificado"} label="Completado" state="complete">
              {transfer.reference ? "Registramos el número que ingresaste." : "Registramos el abono en tu compra."}
            </TransferProgressStep>
            <TransferProgressStep title={rejected ? "2. Validación bancaria rechazada" : validated ? "2. Validación bancaria completada" : "2. Validación bancaria en curso"}
              label={rejected ? "Rechazado" : validated ? "Completado" : "En espera"} state={rejected ? "rejected" : validated ? "complete" : "waiting"}>
              {validated ? "El abono quedó confirmado." : rejected ? "El organizador rechazó el comprobante." : "Tu comprobante está pendiente de validación."}
            </TransferProgressStep>
            <TransferProgressStep title={approved ? "3. Entradas disponibles" : "3. Habilitación de tus entradas"}
              label={approved ? "Completado" : rejected ? "Detenido" : "En espera"} state={approved ? "complete" : rejected ? "stopped" : "waiting"}>
              {approved ? "Ya puedes ver tus entradas en tu cuenta." : rejected ? "La compra sigue sin aprobarse." : "Podrás ver tus entradas en tu cuenta cuando estén habilitadas."}
            </TransferProgressStep>
          </ol>
        </section>
      </div>
    </div>
  );
}

const billingFields = {
  name: "checkout-name",
  email: "checkout-email",
  phone: "checkout-phone",
  documentNumber: "checkout-document",
  billingName: "checkout-billing-name",
} as const;

type BillingField = keyof typeof billingFields;

const documentFormats = {
  cedula: { pattern: /^\d{10}$/, help: "Ingresa los 10 dígitos de la cédula." },
  ruc: { pattern: /^\d{13}$/, help: "Ingresa los 13 dígitos del RUC." },
  passport: { pattern: /^[a-zA-Z0-9-]{3,30}$/, help: "Ingresa de 3 a 30 caracteres: letras, números o guiones." },
} as const;

type DocumentType = keyof typeof documentFormats;
type BillingDetails = Record<BillingField, string> & { documentType: DocumentType };

// Mantiene el mismo formato de correo que valida el backend con Zod.
const billingEmailPattern = /^(?!\.)(?!.*\.\.)[a-z0-9_'+.\-]*[a-z0-9_+\-]@(?:[a-z0-9][a-z0-9\-]*\.)+[a-z]{2,}$/i;

const emptyQuantities: Record<string, number> = {};

function ticketLimit(ticket: Event["eventTicketTypes"][number]) {
  if (!isTicketOnSale(ticket)) return 0;
  // El backend admite hasta 50 unidades por tipo.
  return Math.max(0, Math.min(ticket.quantity, 50));
}

interface PaymentModalProps {
  event: Event;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRequireLogin?: () => void;
  onSuccess?: () => void;
  whatsappCheckoutToken?: string;
  transferAttemptId?: string;
}

export function PaymentModal({ event, open, onOpenChange, onRequireLogin, whatsappCheckoutToken, transferAttemptId }: PaymentModalProps) {
  const router = useRouter();
  const user = useAuthStore(state => state.user);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [promoterCode, setPromoterCode] = useState("");
  const [promoter, setPromoter] = useState<{ code: string; name: string } | null>(null);
  const [promoterChecking, setPromoterChecking] = useState(false);
  const [promoterError, setPromoterError] = useState("");
  const [step, setStep] = useState<"tickets" | "details" | "payphone">("tickets");
  const [whatsappVerification, setWhatsAppVerification] = useState<{ code: string; url: string }>();
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"PAYPHONE" | "SMARTPAY">("PAYPHONE");
  const [transfer, setTransfer] = useState<SmartPayCheckout | null>(null);
  const [recoveryError, setRecoveryError] = useState(false);
  const [recoveryRevision, setRecoveryRevision] = useState(0);
  const [reference, setReference] = useState("");
  const [transferBusy, setTransferBusy] = useState(false);
  const [clock, setClock] = useState(() => Date.now());

  const phoneEdited = useRef(false);
  const checkoutKeyRef = useRef<CheckoutKey | null>(null);
  const [billing, setBilling] = useState<BillingDetails>({
    name: "", email: "", phone: "", documentType: "cedula", documentNumber: "", billingName: "",
  });
  const [touchedBillingFields, setTouchedBillingFields] = useState<Partial<Record<BillingField, boolean>>>({});
  const [billingSubmitted, setBillingSubmitted] = useState(false);
  const [billingFocus, setBillingFocus] = useState<{ field: BillingField }>();
  const initializedBillingUser = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!open) {
      initializedBillingUser.current = undefined;
      return;
    }

    const userId = user?.id ?? "";
    if (initializedBillingUser.current === userId) return;

    initializedBillingUser.current = userId;
    phoneEdited.current = false;
    setWhatsAppVerification(undefined);
    const name = [user?.name, user?.lastName].filter(Boolean).join(" ");
    setBilling({ name, email: user?.email ?? "", phone: user?.phone ?? "", documentType: "cedula", documentNumber: "", billingName: name });
    setTouchedBillingFields({});
    setBillingSubmitted(false);
    setBillingFocus(undefined);
    setStep("tickets");
    setTermsAccepted(false);
  }, [open, user?.id, user?.name, user?.lastName, user?.email, user?.phone]);

  useEffect(() => {
    setTransfer(null);
    setReference("");
    setPreviousTotal(null);
    setPaymentMethod("PAYPHONE");
    if (!open || !user?.id) return;
    setRecoveryError(false);
    const controller = new AbortController();
    const path = transferAttemptId ? `/payments/smartpay/${encodeURIComponent(transferAttemptId)}`
      : `/payments/smartpay/event/${encodeURIComponent(event.id)}`;
    eventApi.get<SmartPayCheckout | null>(path, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data) setTransfer(previous => previous ?? data);
        else if (transferAttemptId) setRecoveryError(true);
      })
      .catch(() => { if (transferAttemptId && !controller.signal.aborted) setRecoveryError(true); });
    return () => controller.abort();
  }, [open, user?.id, event.id, transferAttemptId, recoveryRevision]);

  useEffect(() => {
    if (!open || !user?.id || user.phone !== undefined) return;

    const controller = new AbortController();
    eventApi.get<{ phone?: string | null }>(`/users/${encodeURIComponent(user.id)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted || phoneEdited.current || typeof data.phone !== "string") return;
        const phone = data.phone;
        setBilling(current => ({ ...current, phone }));
      })
      .catch(() => {
        // El campo permanece editable si no se puede recuperar el perfil.
      });

    return () => controller.abort();
  }, [open, user?.id, user?.phone]);
  useEffect(() => {
    let active = true;
    const code = promoterCode.trim();
    setPromoter(null); setPromoterError("");
    if (!open || !user?.id || !code) { setPromoterChecking(false); return () => { active = false; }; }
    setPromoterChecking(true);
    const timer = window.setTimeout(() => {
      eventApi.post<{ name: string }>("/promoters/validate", { eventId: event.id, code })
        .then(({ data }) => { if (active) setPromoter({ code, name: data.name }); })
        .catch(() => { if (active) setPromoterError("No pudimos validar este código para el evento. Corrígelo o elimínalo para continuar."); })
        .finally(() => { if (active) setPromoterChecking(false); });
    }, 400);
    return () => { active = false; window.clearTimeout(timer); };
  }, [open, promoterCode, event.id, user?.id]);
  const [confirmedTicketHref, setConfirmedTicketHref] = useState<string | null>(null);
  const [quote, setQuote] = useState<{ lines: { name: string; quantity: number; amount: number }[]; subtotal: number; tax: number; total: number; taxRate: number; currency: string; smartPayAvailable?: boolean; smartPayReservationMinutes?: number; unifiedPricing?: boolean; quoteToken?: string } | null>(null);
  const [previousTotal, setPreviousTotal] = useState<number | null>(null);
  const [quoteError, setQuoteError] = useState(false);
  const [quoteRevision, setQuoteRevision] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);

  const [selection, setSelection] = useState<{ eventId: string; quantities: Record<string, number> }>();
  const [selectionAdjusted, setSelectionAdjusted] = useState(false);
  const quantities = selection?.eventId === event.id ? selection.quantities : emptyQuantities;

  useEffect(() => {
    if (!open || transferAttemptId) {
      setSelection(undefined);
      setSelectionAdjusted(false);
      return;
    }
    const draft = readCheckoutDraft(event.id);
    const saved = draft?.quantities ?? emptyQuantities;
    const restored: Record<string, number> = Object.create(null);
    for (const ticket of event.eventTicketTypes ?? []) {
      const quantity = saved[ticket.id];
      if (!Number.isSafeInteger(quantity) || quantity <= 0) continue;
      const available = Math.min(quantity, ticketLimit(ticket));
      if (available > 0) restored[ticket.id] = available;
    }
    setSelection({ eventId: event.id, quantities: restored });
    setSelectionAdjusted(previous => previous || Object.entries(saved).some(([id, value]) => value > (restored[id] ?? 0)));
  }, [open, transferAttemptId, event.id, event.eventTicketTypes]);

  useEffect(() => {
    if (selection?.eventId === event.id) updateCheckoutDraft(event.id, { quantities: selection.quantities });
  }, [event.id, selection]);

  useEffect(() => {
    if (!open || transferAttemptId) return;
    const draft = readCheckoutDraft(event.id);
    const linkCode = new URLSearchParams(window.location.search).get("ref")?.trim().slice(0, 64);
    const code = linkCode && linkCode !== draft?.promoterLinkCode ? linkCode : draft?.promoterCode ?? "";
    setPromoterCode(code);
    if (linkCode && linkCode !== draft?.promoterLinkCode) {
      updateCheckoutDraft(event.id, { promoterCode: code, promoterLinkCode: linkCode });
    }
  }, [event.id, open, transferAttemptId]);

  const changePromoterCode = (code: string) => {
    setPromoterCode(code);
    updateCheckoutDraft(event.id, { promoterCode: code.trim() });
  };

  const changeQuantity = (id: string, delta: number, limit: number) => {
    setQuote(null);
    setSelection(previous => {
      if (previous?.eventId !== event.id) return previous;
      const current = previous.quantities[id] ?? 0;
      const quantity = Math.max(0, Math.min(current + delta, limit));
      if (quantity === current) return previous;
      const next = { ...previous.quantities, [id]: quantity };
      if (quantity === 0) delete next[id];
      return { eventId: event.id, quantities: next };
    });
  };

  const items = useMemo(() => (event.eventTicketTypes ?? [])
    .filter(ticket => (quantities[ticket.id] ?? 0) > 0)
    .map(ticket => ({
      eventId: event.id,
      eventTicketTypeId: ticket.id,
      quantity: quantities[ticket.id],
    })), [event.id, event.eventTicketTypes, quantities]);

  useEffect(() => {
    setQuote(null);
    setQuoteError(false);
    if (!open || !user?.id || transferAttemptId || !items.length) return;
    const controller = new AbortController();
    eventApi.post("/payments/quote", { items }, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data.unifiedPricing) {
          const visibleTotal = items.reduce((sum, item) => {
            const ticket = event.eventTicketTypes.find(type => type.id === item.eventTicketTypeId);
            return sum + (ticket ? Math.round(getPublicTicketPrice(ticket) * 100) * item.quantity : 0);
          }, 0);
          if (visibleTotal !== data.total) setPreviousTotal(visibleTotal);
        }
        setQuote(data);
      })
      .catch(() => { if (!controller.signal.aborted) setQuoteError(true); });
    return () => controller.abort();
  }, [open, user?.id, items, quoteRevision, transferAttemptId, event.eventTicketTypes]);

  const prepareWhatsAppVerification = async () => {
    setVerificationLoading(true);
    try {
      const { data } = await eventApi.post<{ code: string; url: string }>("/payments/whatsapp-verification", {
        eventId: event.id, whatsappCheckoutToken,
      });
      const url = new URL(data.url);
      if (url.origin !== "https://wa.me") throw new Error("Enlace inválido.");
      setWhatsAppVerification({ code: data.code, url: url.href });
    } catch {
      toast.error("No se pudo generar el enlace de verificación.");
    } finally {
      setVerificationLoading(false);
    }
  };

  const documentFormat = documentFormats[billing.documentType];
  const billingErrors: Partial<Record<BillingField, string>> = {};
  const email = billing.email.trim();
  const phone = billing.phone.trim();
  if (!billing.name.trim() || billing.name.trim().length > 150) billingErrors.name = "Ingresa tu nombre completo (máximo 150 caracteres).";
  if (!billingEmailPattern.test(email) || email.length > 254) billingErrors.email = "Ingresa un correo válido, por ejemplo, nombre@ejemplo.com.";
  if (phone.length < 5 || phone.length > 30) billingErrors.phone = "Ingresa un teléfono de contacto de entre 5 y 30 caracteres.";
  if (!documentFormat.pattern.test(billing.documentNumber.trim())) billingErrors.documentNumber = documentFormat.help;
  if (!billing.billingName.trim() || billing.billingName.trim().length > 150) billingErrors.billingName = "Ingresa el nombre o razón social que debe aparecer en la factura.";

  const visibleBillingError = (field: BillingField) =>
    billingSubmitted || touchedBillingFields[field] ? billingErrors[field] : undefined;

  const billingInputProps = (field: BillingField, helpId?: string) => {
    const id = billingFields[field];
    const invalid = Boolean(visibleBillingError(field));
    return {
      id,
      required: true,
      value: billing[field],
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? [helpId, `${id}-error`].filter(Boolean).join(" ") : helpId,
      onBlur: () => setTouchedBillingFields(previous => previous[field] ? previous : { ...previous, [field]: true }),
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        if (field === "phone") phoneEdited.current = true;
        const { value } = event.target;
        setBilling(previous => ({ ...previous, [field]: value }));
        setBillingFocus(previous => previous?.field === field ? undefined : previous);
      },
    };
  };

  const billingFeedback = (field: BillingField) => {
    const error = visibleBillingError(field);
    return error ? <p id={`${billingFields[field]}-error`} className="text-sm text-destructive">{error}</p> : null;
  };

  const handlePayment = async () => {
    if (!user?.id || !items.length || !quote || !termsAccepted || (promoterCode.trim() && promoter?.code !== promoterCode.trim())) return;
    const firstInvalidField = (Object.keys(billingFields) as BillingField[]).find(field => billingErrors[field]);
    if (firstInvalidField) {
      setBillingSubmitted(true);
      setStep("details");
      setBillingFocus({ field: firstInvalidField });
      return;
    }
    setBillingFocus(undefined);
    if (step === "details" && quote.total > 0 && !activeSmartPay) {
      setPaymentMethod("PAYPHONE");
      setStep("payphone");
      return;
    }
    const storageKey = `checkout-key:${user.id}:${event.id}`;
    let checkoutKey = checkoutKeyRef.current;
    if (checkoutKey?.storageKey !== storageKey) {
      try {
        checkoutKey = getCheckoutKey(user.id, event.id);
      } catch {
        checkoutKey = { storageKey, value: crypto.randomUUID() };
      }
      checkoutKeyRef.current = checkoutKey;
    }
    setIsProcessing(true);
    const eventSocialShareCode = new URLSearchParams(window.location.search).get("share") ?? undefined;
    try {
      const { data } = await eventApi.post("/payments/prepare", { items, expectedTotal: quote.total, quoteToken: quote.quoteToken, ...(paymentMethod === "SMARTPAY" && quote.smartPayAvailable ? { method: "SMARTPAY" } : {}), billingData: billing, termsAccepted, eventSocialShareCode, whatsappCheckoutToken, whatsappVerificationCode: whatsappConfirmationEnabled ? whatsappVerification?.code : undefined, ...(promoter ? { promoterCode: promoter.code } : {}) }, { headers: { "Idempotency-Key": checkoutKey.value } });
      if (data.method === "SMARTPAY" && data.status !== "approved") {
        setTransfer(data);
        return;
      }
      if (data.status === "approved" && typeof data.ticketId === "string") {
        setSelection({ eventId: event.id, quantities: {} });
        checkoutKeyRef.current = null;
        try { clearCheckoutKey(checkoutKey); } catch { /* Checkout can continue without storage. */ }
        setConfirmedTicketHref("/ticket/" + encodeURIComponent(data.ticketId));
        return;
      }
      const url = new URL(data.paymentUrl);
      if (url.protocol !== "https:" || !["pay.payphonetodoesposible.com", "payphonetodoesposible.com"].includes(url.hostname)) {
        throw new Error("La dirección de pago no es válida");
      }
      if (typeof data.attemptId === "string") {
        try { rememberCheckoutAttempt(data.attemptId, checkoutKey); } catch { /* Checkout can continue without storage. */ }
      }
      updateCheckoutDraft(event.id, { quantities: {} });
      onOpenChange(false);
      window.location.assign(url.href);
    } catch (error) {
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      if (code === "CHECKOUT_CLOSED" || code === "CHECKOUT_REJECTED" || code === "INVALID_CHECKOUT_KEY") {
        checkoutKeyRef.current = null;
        try { clearCheckoutKey(checkoutKey); } catch { /* Checkout can continue without storage. */ }
      }
      if (code === "PRICE_CHANGED") {
        setPreviousTotal(quote.total);
        setQuote(null);
        setTermsAccepted(false);
        setStep("details");
        setQuoteRevision(previous => previous + 1);
        return;
      }
      const messages: Record<string, string> = {
        WHATSAPP_VERIFICATION_REQUIRED: "Envía el mensaje desde el chat original y reintenta, o continúa sin aviso por WhatsApp.",
        SMARTPAY_UNAVAILABLE: "La transferencia bancaria ya no está disponible para este evento.",
        CHECKOUT_PREPARING: "Seguimos verificando la solicitud de pago. Reintenta sin cambiar los datos.",
        CHECKOUT_ALREADY_PENDING: "Ya tienes un intento de pago pendiente para este evento.",
        CHECKOUT_KEY_CONFLICT: "Ya enviaste este checkout con otros datos. Revisa el intento anterior.",
        CHECKOUT_CLOSED: "El intento anterior terminó. Vuelve a pulsar el botón para iniciar otro.",
        CHECKOUT_REJECTED: "PayPhone rechazó la solicitud. Puedes volver a intentarlo.",
      };
      toast.error(messages[code] ?? "No se pudo iniciar el pago. Inténtalo nuevamente.", code === "CHECKOUT_ALREADY_PENDING"
        ? { action: { label: "Ver compras pendientes", onClick: () => { onOpenChange(false); router.push(purchasesHref); } } }
        : undefined);
    } finally {
      setIsProcessing(false);
    }
  };

  const returnToPaymentMethods = () => {
    if (transferAttemptId) {
      onOpenChange(false);
      return;
    }
    if (user?.id) {
      try { clearCheckoutKey(checkoutKeyRef.current ?? getCheckoutKey(user.id, event.id)); }
      catch { /* El checkout también funciona sin almacenamiento local. */ }
    }
    checkoutKeyRef.current = null;
    setTransfer(null);
    setReference("");
    setPaymentMethod("PAYPHONE");
    setStep(items.length ? "details" : "tickets");
    setQuoteRevision(previous => previous + 1);
    router.refresh();
  };

  const cancelTransfer = async () => {
    if (!transfer || transferBusy || transfer.reference) return;
    setTransferBusy(true);
    try {
      await eventApi.post(`/payments/smartpay/${encodeURIComponent(transfer.attemptId)}/cancel`, { notTransferred: true });
      returnToPaymentMethods();
    } catch (error) {
      toast.error(isAxiosError(error) && typeof error.response?.data?.message === "string"
        ? error.response.data.message : "No pudimos liberar tu reserva. Inténtalo nuevamente.");
    } finally {
      setTransferBusy(false);
    }
  };

  const updateTransfer = async (report: boolean) => {
    if (!transfer || transferBusy) return;
    setTransferBusy(true);
    try {
      const { data } = report
        ? await eventApi.post<SmartPayCheckout>(`/payments/smartpay/${encodeURIComponent(transfer.attemptId)}/reference`, { reference: reference.trim() })
        : await eventApi.get<SmartPayCheckout | null>(`/payments/smartpay/${encodeURIComponent(transfer.attemptId)}`);
      if (data?.status === "canceled") returnToPaymentMethods();
      else if (data) {
        if (data.status === "approved") setSelection({ eventId: event.id, quantities: {} });
        setTransfer(data);
      }
    } catch (error) {
      toast.error(isAxiosError(error) && typeof error.response?.data?.message === "string"
        ? error.response.data.message : "No pudimos actualizar el estado de esta transferencia.");
    } finally {
      setTransferBusy(false);
    }
  };

  const reservationExpiresAt = transfer?.expiresAt ? new Date(transfer.expiresAt) : null;
  const reservationDeadline = reservationExpiresAt?.getTime();
  const remainingSeconds = reservationDeadline === undefined
    ? 0 : Math.max(0, Math.ceil((reservationDeadline - clock) / 1000));
  const canTransfer = transfer?.status === "awaiting_transfer" && remainingSeconds > 0;
  const transferUnderReview = transfer?.status === "review_required";
  const transferCanceled = transfer?.status === "canceled";
  const showTransferProgress = Boolean(transfer?.reference || transfer?.creditConfirmed ||
    transfer?.status === "approved" || transfer?.status === "rejected");
  const reservationExpired = transfer?.status === "expired" ||
    (transfer?.status === "awaiting_transfer" && reservationDeadline !== undefined && remainingSeconds === 0);
  const transferAmount = transfer ? (transfer.amountCents / 100).toFixed(2) : "";

  useEffect(() => {
    if (!open || !(transfer?.status === "awaiting_transfer" || transferUnderReview) || reservationDeadline === undefined) return;
    const now = Date.now();
    setClock(now);
    if (now >= reservationDeadline) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setClock(current);
      if (current >= reservationDeadline) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, reservationDeadline, transfer?.status, transferUnderReview]);

  const copyTransferValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(label + " copiado.");
    } catch {
      toast.error("No se pudo copiar. Puedes seleccionar el valor y copiarlo manualmente.");
    }
  };

  const activeSmartPay = paymentMethod === "SMARTPAY" && Boolean(quote?.smartPayAvailable);

  const ticketHref = transfer?.status === "approved" ? "/ticket/" + encodeURIComponent(transfer.ticketId) : confirmedTicketHref;
  const activeStep = transfer || confirmedTicketHref || step === "payphone" ? 3 : step === "details" ? 2 : 1;
  const entryCount = items.reduce((total, item) => total + item.quantity, 0);
  const hasSelectedTable = (event.eventTicketTypes ?? []).some(ticket => quantities[ticket.id] > 0 && isTableTicket(ticket));
  const accessCountLabel = hasSelectedTable
    ? `${entryCount} ${entryCount === 1 ? "acceso QR" : "accesos QR"}`
    : `${entryCount} ${entryCount === 1 ? "entrada" : "entradas"}`;
  const taxPercent = ((quote?.taxRate ?? ticketTaxRate) * 100).toLocaleString("es-EC");
  const totalLabel = quote ? "$" + (quote.total / 100).toFixed(2) + " " + quote.currency : null;
  const showCheckoutActionInCard = !ticketHref && !showTransferProgress && !transferCanceled && !(transferAttemptId && !transfer);
  const reportTransferAction = transfer && (
    <Button type="submit" form="smartpay-report-form" className={checkoutActionClassName}
      disabled={transferBusy || !reference}>
      Reportar transferencia - {moneyLabel(transfer.amountCents)} {transfer.currency}
      <ArrowRight aria-hidden="true" />
    </Button>
  );
  const continueAction = (
    <Button type="button" className={checkoutActionClassName}
      disabled={!items.length || isProcessing || (user ? !quote : !onRequireLogin)}
      onClick={() => user ? setStep("details") : onRequireLogin?.()}>
      {user ? "Continuar a datos y pago" : "Iniciar sesión para continuar"} <ArrowRight aria-hidden="true" />
    </Button>
  );
  const paymentAction = (
    <Button type="button" className={checkoutActionClassName}
      disabled={!quote || isProcessing || (step === "details" && (!termsAccepted || promoterChecking || (!!promoterCode.trim() && promoter?.code !== promoterCode.trim())))}
      onClick={handlePayment}>
      {isProcessing ? "Preparando pago..."
        : step === "payphone" ? "Pagar en PayPhone" + (quote ? " · " + moneyLabel(quote.total) : "")
        : quote?.total === 0 ? "Confirmar entradas"
        : (activeSmartPay ? "Ver datos bancarios" : "Pagar con PayPhone") + (totalLabel ? " - " + totalLabel : "")}
      <ArrowRight aria-hidden="true" />
    </Button>
  );
  const quoteStatus = (
    <div className="space-y-2 text-sm text-muted-foreground">
      <p role="status">
        {quoteError ? "No se pudo calcular el resumen."
          : !items.length ? "Selecciona tus entradas."
          : user ? "Calculando resumen..." : "Calcularemos el total actualizado al iniciar sesión."}
      </p>
      {quoteError && (
        <Button type="button" variant="outline" size="sm" onClick={() => {
          setQuoteError(false);
          setQuoteRevision(previous => previous + 1);
        }}>
          <RefreshCw aria-hidden="true" /> Reintentar cotización
        </Button>
      )}
    </div>
  );
  const checkoutBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setConfirmedTicketHref(null);
  }, [event.id, user?.id]);

  useEffect(() => {
    checkoutBodyRef.current?.scrollTo({ top: 0 });
  }, [activeStep, open]);

  useEffect(() => {
    if (open && step === "details" && billingFocus) {
      document.getElementById(billingFields[billingFocus.field])?.focus();
    }
  }, [billingFocus, open, step]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="social-theme flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 rounded-2xl border-neutral-700 bg-neutral-950 text-white shadow-xl sm:max-w-[min(64rem,calc(100%-2rem))] lg:max-w-[min(70rem,calc(100%-2rem))]">
        <div className="shrink-0 space-y-3 border-b px-4 py-3 sm:px-6 sm:py-4">
          <header className="flex min-w-0 flex-wrap items-center gap-3 pr-8">
            <Image src="/images/logo/thenextticket-icon.png" alt="TheNextTicket" width={866} height={470} className="h-auto w-11 shrink-0 sm:w-12" />
            {transfer && <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">SmartPay</span>}
            {step === "payphone" && !confirmedTicketHref && <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">PayPhone</span>}
            <span className="hidden min-w-0 flex-1 break-words border-l pl-3 text-sm font-medium sm:block">{event.title}</span>
            {step === "payphone" && !confirmedTicketHref && (
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted px-2.5 py-1 text-xs text-emerald-400">
                <ShieldCheck aria-hidden="true" className="size-3.5" /> Pago en línea
              </span>
            )}
            {canTransfer && (
              <span role="timer" aria-label="Tiempo restante de la reserva"
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-amber-400/30 bg-muted px-3 py-1.5 font-mono text-xs tabular-nums text-amber-300">
                <Clock aria-hidden="true" className="size-4" />
                Reserva: {Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, "0")} min
              </span>
            )}
          </header>
          <ol aria-label="Pasos de compra" className="hidden sm:grid sm:grid-cols-3 sm:gap-3">
            {checkoutSteps.map(({ title, description }, index) => (
              <li key={title} aria-current={activeStep === index + 1 ? "step" : undefined}
                className={"min-w-0 rounded-lg border p-2 sm:p-3 " + (activeStep === index + 1 ? "border-primary bg-primary/10 text-primary" : "bg-card text-muted-foreground")}>
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1.5 sm:gap-x-2">
                  <span aria-hidden="true" className={"flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs " + (activeStep === index + 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                    {activeStep > index + 1 ? <Check className="size-3.5 text-primary" /> : index + 1}
                  </span>
                  <div className="min-w-0">
                    <span className="block min-h-6 py-1 text-xs font-semibold sm:text-sm">Paso {index + 1} - {title}</span>
                    <span className="block text-[11px] text-muted-foreground sm:text-xs">
                      {step === "payphone" && index === 0 ? accessCountLabel
                        : step === "payphone" && index === 1 ? "PayPhone · Tarjeta"
                        : step === "payphone" && index === 2 ? "Pagar con PayPhone"
                        : showTransferProgress && index === 2 ? "Estado de tu transferencia" : description}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div ref={checkoutBodyRef} className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {transferCanceled ? (
            <DialogHeader>
              <DialogTitle>Transferencia cancelada</DialogTitle>
              <DialogDescription>La reserva se liberó. Puedes volver al evento para iniciar una compra.</DialogDescription>
            </DialogHeader>
          ) : transfer ? (
            <>
              <DialogHeader className="sr-only">
                <DialogTitle>Transferencia bancaria SmartPay</DialogTitle>
                <DialogDescription>{event.title}</DialogDescription>
              </DialogHeader>
              {showTransferProgress ? (
                <SmartPayTransferProgress transfer={transfer} reservationActive={transferUnderReview && remainingSeconds > 0}
                  copyReference={value => void copyTransferValue(value, "Comprobante")} />
              ) : (
                <div className="grid items-start gap-6 lg:grid-cols-2">
                  <div className="min-w-0 space-y-4">
                    {canTransfer ? (
                      <>
                        <section aria-labelledby="smartpay-account-step" className="space-y-3 rounded-2xl border bg-muted p-5 sm:p-6">
                          <div className="space-y-1">
                            <h3 id="smartpay-account-step" className="font-semibold">1. Selecciona o agrega la cuenta de destino</h3>
                            <p className="text-sm text-muted-foreground">Usa estos datos en la app de tu banco.</p>
                          </div>
                          <dl className="text-sm">
                            {[
                              ["Banco", transfer.bank],
                              ["Titular", transfer.beneficiaryName],
                              ["Tipo de cuenta", transfer.accountType === "AHORROS" ? "Ahorros" : "Corriente"],
                            ].map(([label, value]) => (
                              <div key={label} className="flex justify-between gap-3 border-b py-2.5 first:pt-0">
                                <dt className="text-muted-foreground">{label}</dt>
                                <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
                              </div>
                            ))}
                            <div className="flex flex-wrap items-end justify-between gap-3 pt-4">
                              <div className="min-w-0 space-y-1">
                                <dt className="text-muted-foreground">Número de cuenta</dt>
                                <dd className="break-all font-mono text-base font-semibold">{transfer.bankAccount}</dd>
                              </div>
                              <dd>
                                <Button type="button" variant="secondary" size="sm" className="rounded-full" onClick={() => void copyTransferValue(transfer.bankAccount, "Número de cuenta")}>
                                  <Copy aria-hidden="true" /> Copiar cuenta
                                </Button>
                              </dd>
                            </div>
                            {transfer.beneficiaryEmail && (
                              <div className="flex flex-wrap items-end justify-between gap-3 pt-4">
                                <div className="min-w-0 space-y-1">
                                  <dt className="text-muted-foreground">Correo del beneficiario</dt>
                                  <dd className="break-all font-mono font-semibold">{transfer.beneficiaryEmail}</dd>
                                </div>
                                <dd>
                                  <Button type="button" variant="secondary" size="sm" className="rounded-full" onClick={() => void copyTransferValue(transfer.beneficiaryEmail!, "Correo del beneficiario")}>
                                    <Copy aria-hidden="true" /> Copiar correo
                                  </Button>
                                </dd>
                              </div>
                            )}
                          </dl>
                        </section>
                        <section aria-labelledby="smartpay-amount-step" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary bg-muted p-5 sm:p-6">
                          <div>
                            <h3 id="smartpay-amount-step" className="font-semibold">2. Ingresa el monto exacto</h3>
                            <p className="text-2xl font-bold tabular-nums text-primary sm:text-3xl">${transferAmount} {transfer.currency}</p>
                          </div>
                          <Button type="button" variant="secondary" size="sm" className="rounded-full" onClick={() => void copyTransferValue(transferAmount, "Monto")}>
                            <Copy aria-hidden="true" /> Copiar monto
                          </Button>
                        </section>
                        {reservationExpiresAt && (
                          <p className="flex items-start gap-2 text-sm text-muted-foreground">
                            <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                            <span>Reserva válida hasta el {reservationExpiresAt.toLocaleDateString("es-EC", { dateStyle: "medium", timeZone: "America/Guayaquil" })} · {reservationExpiresAt.toLocaleTimeString("es-EC", { timeStyle: "short", timeZone: "America/Guayaquil" })} (Ecuador continental)</span>
                          </p>
                        )}
                      </>
                    ) : (
                      <section aria-label="Estado de la reserva" className="space-y-2 rounded-xl border bg-muted p-4 sm:p-5">
                        <h3 className="text-xl font-semibold">{reservationExpired ? "Reserva vencida" : "Transferencia bancaria"}</h3>
                        <p className="text-2xl font-bold tabular-nums text-primary">${transferAmount} {transfer.currency}</p>
                        {reservationExpired && <p role="status" className="text-sm text-muted-foreground">Si ya transferiste, reporta el comprobante o consulta su estado. No vuelvas a transferir.</p>}
                      </section>
                    )}
                  </div>

                  <div className="min-w-0 space-y-4">
                    {canTransfer && transfer.orderCode && (
                      <section aria-labelledby="smartpay-reason-step" className="space-y-3 rounded-2xl border bg-muted p-5 sm:p-6">
                        <h3 id="smartpay-reason-step" className="font-semibold">3. Pega el código en el motivo</h3>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <code className="break-all">{transfer.orderCode}</code>
                          <Button type="button" variant="secondary" size="sm" className="rounded-full" onClick={() => void copyTransferValue(transfer.orderCode!, "Código de pedido")}>
                            <Copy aria-hidden="true" /> Copiar código
                          </Button>
                        </div>
                        <p className="text-sm text-muted-foreground">Antes de enviar, comprueba que el código quedó completo en el motivo.</p>
                      </section>
                    )}
                    <section aria-labelledby="checkout-transfer-confirmation" className="min-w-0 space-y-4 rounded-2xl border bg-muted p-5 sm:p-6">
                      <div className="space-y-1">
                        <h3 id="checkout-transfer-confirmation" className="font-semibold">
                          {transfer.orderCode ? 4 : 3}. Reporta el número de comprobante
                        </h3>
                        <p className="text-sm text-muted-foreground">Después de transferir, ingresa el número que aparece en el comprobante de tu banco.</p>
                      </div>
                      <form id="smartpay-report-form" className="space-y-3" onSubmit={e => { e.preventDefault(); if (reference && !transferBusy) void updateTransfer(true); }}>
                        <div className="space-y-2">
                          <Label htmlFor="smartpay-reference">Número de comprobante</Label>
                          <div className="relative">
                            <ReceiptText aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input id="smartpay-reference" value={reference} onChange={e => setReference(e.target.value.replace(/[^0-9]/g, ""))}
                              className="h-11 bg-secondary pl-9 font-mono" placeholder="Ej. 84920145"
                              inputMode="numeric" maxLength={32} autoComplete="off" aria-describedby="smartpay-reference-help" />
                          </div>
                          <p id="smartpay-reference-help" className="mt-4 flex items-center gap-2 rounded-xl border bg-background px-4 py-3 text-xs text-muted-foreground">
                            <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-emerald-400" />
                            Usamos el comprobante para validar tu transferencia.
                          </p>
                        </div>
                        <div className="hidden lg:block">{reportTransferAction}</div>
                      </form>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="secondary" className="flex-1 rounded-full" disabled={transferBusy} onClick={() => void updateTransfer(false)}>
                          <RefreshCw aria-hidden="true" /> Actualizar estado
                        </Button>
                        <Button type="button" variant="secondary" className="flex-1 rounded-full" disabled={transferBusy} onClick={() => void cancelTransfer()}>
                          Cambiar método de pago
                        </Button>
                      </div>
                      <p className="text-center text-xs text-muted-foreground">Si cambias de método de pago se liberará esta reserva temporal.</p>
                    </section>
                  </div>
                </div>
              )}
            </>
          ) : transferAttemptId ? (
            <DialogHeader>
              <DialogTitle>Consultar transferencia</DialogTitle>
              <DialogDescription role="status">
                {recoveryError ? "No pudimos consultar esta transferencia. Vuelve a consultar o revisa el intento en Mis entradas." : "Estamos consultando la transferencia…"}
              </DialogDescription>
            </DialogHeader>
          ) : confirmedTicketHref ? (
            <>
              <DialogHeader>
                <DialogTitle>Entradas confirmadas</DialogTitle>
                <DialogDescription>Tus entradas ya están disponibles en tu cuenta.</DialogDescription>
              </DialogHeader>
            </>
          ) : step === "payphone" ? (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div className="min-w-0 space-y-5">
                <DialogHeader>
                  <DialogTitle className="text-xl">Confirma y paga con PayPhone</DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Revisa los datos de tu orden y continúa a PayPhone para completar el pago con tarjeta de crédito o débito.
                  </DialogDescription>
                </DialogHeader>
                <section aria-labelledby="payphone-instructions" className="space-y-4 rounded-xl border bg-muted p-5 sm:p-6">
                  <h3 id="payphone-instructions" className="font-semibold">¿Cómo funciona el pago?</h3>
                  <ol className="space-y-4">
                    {[
                      ["Abre la pasarela oficial de PayPhone", "Ingresa los datos de tu tarjeta en la página segura de PayPhone."],
                      ["Confirma el pago", "Puedes usar Visa, Mastercard, Diners Club o Discover."],
                      ["Consulta tus entradas QR", "Estarán disponibles en tu cuenta cuando se confirme el pago."],
                    ].map(([title, description], index) => (
                      <li key={title} className="flex items-start gap-3">
                        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border bg-secondary font-mono text-xs text-primary">{index + 1}</span>
                        <div className="space-y-1">
                          <p className="text-sm font-semibold">{title}</p>
                          <p className="text-xs text-muted-foreground">{description}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
                <section aria-labelledby="payphone-buyer" className="space-y-2 rounded-xl border bg-muted p-5 sm:p-6">
                  <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                    <h3 id="payphone-buyer">Comprador y facturación</h3>
                    <span className="font-mono">{billing.documentType === "cedula" ? "Cédula" : billing.documentType === "ruc" ? "RUC" : "Pasaporte"} {billing.documentNumber}</span>
                  </div>
                  <p className="break-words text-sm">{billing.name} · {billing.email}</p>
                </section>
                <Button type="button" variant="secondary" className="rounded-full" disabled={isProcessing} onClick={() => setStep("details")}>
                  <ArrowLeft aria-hidden="true" /> Cambiar método de pago
                </Button>
              </div>

              <section aria-labelledby="payphone-summary" className="min-w-0 space-y-4 rounded-2xl border border-primary bg-muted p-5 sm:p-6">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 id="payphone-summary" className="text-lg font-semibold">Resumen de orden</h3>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground">{accessCountLabel}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{event.title} · {formatDate(event.eventDate)}</p>
                </div>
                {quote ? (
                  <>
                    <div className="space-y-2 border-y py-4 text-sm">
                      {quote.lines.map((line, index) => (
                        <div key={index} className="flex justify-between gap-3">
                          <span>{line.name} × {line.quantity}</span>
                          <span className="shrink-0 tabular-nums">{moneyLabel(line.amount)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between gap-3 text-muted-foreground">
                        <span>IVA ({taxPercent} %)</span>
                        <span className="tabular-nums">{moneyLabel(quote.tax)}</span>
                      </div>
                    </div>
                    <p className="flex flex-wrap items-baseline justify-between gap-2 font-semibold">
                      <span>Total a pagar</span>
                      <span className="text-2xl font-bold tabular-nums text-primary sm:text-3xl">{totalLabel}</span>
                    </p>
                  </>
                ) : quoteStatus}
                <div className="hidden lg:block">{paymentAction}</div>
                <div className="space-y-1 text-center text-xs text-muted-foreground">
                  <p className="flex items-center justify-center gap-1.5"><LockKeyhole aria-hidden="true" className="size-3.5 text-emerald-400" /> Conexión cifrada</p>
                  <p>Visa · Mastercard · Diners Club · Discover</p>
                </div>
              </section>
            </div>
          ) : (
            <>
              <div className={step === "details" ? "grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "grid items-start gap-6 lg:grid-cols-2"}>
                <div className="min-w-0 space-y-4">
                  <DialogHeader>
                    <DialogTitle className="text-xl">{step === "tickets" ? "Selecciona tus entradas" : "Completa tus datos de compra"}</DialogTitle>
                    <DialogDescription className="text-sm text-muted-foreground">
                      {step === "tickets"
                        ? "Escoge cuántas entradas deseas comprar. El precio ya incluye IVA (" + taxPercent + " %)."
                        : "Completa los campos obligatorios para continuar con la compra."}
                    </DialogDescription>
                  </DialogHeader>
                  {event.slug && <AssistantInline key={event.slug} eventSlug={event.slug} checkout />}
                  {step === "tickets" && selectionAdjusted && (
                    <p role="status" className="text-sm text-muted-foreground">Ajustamos tu selección al cupo actual. Revisa las cantidades antes de continuar.</p>
                  )}
                  {step === "tickets" ? (event.eventTicketTypes ?? []).map(ticket => {
                    const quantity = quantities[ticket.id] ?? 0;
                    const limit = ticketLimit(ticket);
                    return (
                      <div
                        key={ticket.id}
                        className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="break-words font-semibold">{ticket.name}</p>
                          <p className="text-sm font-medium text-primary">{getPublicTicketPrice(ticket) > 0 ? `$${getPublicTicketPrice(ticket).toFixed(2)}${isTableTicket(ticket) ? " por mesa" : ""} · IVA incluido` : "Gratis"}</p>
                          <TableTicketDetails ticket={ticket} />
                          <p className="text-xs text-muted-foreground">
                            {limit === 0 ? "No disponible" : quantity >= limit ? "Límite alcanzado" : `Cupo disponible: ${ticket.quantity}`}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button type="button" size="icon" className="border border-neutral-700 bg-secondary text-neutral-200 hover:bg-accent hover:text-white" aria-label={"Disminuir cantidad de " + ticket.name}
                            disabled={quantity === 0} onClick={() => changeQuantity(ticket.id, -1, limit)}>
                            <Minus className="h-4 w-4" />
                          </Button>

                          <span className="w-6 text-center tabular-nums">{quantity}</span>

                          <Button type="button" className="brand-button" size="icon" aria-label={"Aumentar cantidad de " + ticket.name} disabled={!selection || quantity >= limit} onClick={() => changeQuantity(ticket.id, 1, limit)}>
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  }) : (
                    <div className="space-y-5">
                      <section aria-labelledby="checkout-contact" className="space-y-4 rounded-xl border bg-muted p-4 sm:p-5">
                        <div className="space-y-1">
                          <h3 id="checkout-contact" className="font-semibold">Contacto para tus entradas</h3>
                          <p className="text-sm text-muted-foreground">El correo se usa para enviarte las entradas digitales. El teléfono sirve como contacto sobre tu compra.</p>
                        </div>
                        {billingSubmitted && Object.keys(billingErrors).length > 0 && (
                          <p role="alert" className="text-sm text-destructive">Revisa los campos marcados para continuar.</p>
                        )}
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="checkout-name">Nombre completo</Label>
                            <Input {...billingInputProps("name")} autoComplete="name" maxLength={150} />
                            {billingFeedback("name")}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="checkout-email">Correo electrónico</Label>
                            <Input {...billingInputProps("email")} type="email" autoComplete="email" maxLength={254} />
                            {billingFeedback("email")}
                          </div>
                          <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="checkout-phone">Teléfono de contacto</Label>
                            <Input {...billingInputProps("phone", "checkout-phone-help")} type="tel" autoComplete="tel" maxLength={30} />
                            <p id="checkout-phone-help" className="text-xs text-muted-foreground">El aviso de confirmación por WhatsApp, cuando esté disponible, es opcional.</p>
                            {billingFeedback("phone")}
                          </div>
                        </div>
                      </section>
                      <section aria-labelledby="checkout-billing" className="space-y-4 rounded-xl border bg-muted p-4 sm:p-5">
                        <div className="space-y-1">
                          <h3 id="checkout-billing" className="font-semibold">Datos de facturación</h3>
                          <p className="text-sm text-muted-foreground">Usamos la identificación y el nombre o razón social para emitir la factura de esta compra.</p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="checkout-document-type">Tipo de identificación</Label>
                            <select id="checkout-document-type" required value={billing.documentType} onChange={event => {
                              const documentType = event.target.value as DocumentType;
                              setBilling(previous => ({ ...previous, documentType }));
                            }} className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                              <option value="cedula">Cédula</option><option value="ruc">RUC</option><option value="passport">Pasaporte</option>
                            </select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="checkout-document">Número de identificación</Label>
                            <Input {...billingInputProps("documentNumber", visibleBillingError("documentNumber") ? undefined : "checkout-document-help")}
                              inputMode={billing.documentType === "passport" ? "text" : "numeric"} maxLength={30} />
                            {visibleBillingError("documentNumber") ? billingFeedback("documentNumber") : (
                              <p id="checkout-document-help" className="text-xs text-muted-foreground">{documentFormat.help}</p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="checkout-billing-name">Nombre o razón social</Label>
                            <Input {...billingInputProps("billingName")} maxLength={150} />
                            {billingFeedback("billingName")}
                          </div>
                          <div className="space-y-2"><Label htmlFor="checkout-promoter">Código de promotor (opcional)</Label><Input id="checkout-promoter" value={promoterCode} maxLength={64} onChange={e => changePromoterCode(e.target.value)} placeholder="Ingresa el código" autoComplete="off" aria-invalid={Boolean(promoterError) || undefined} aria-describedby={promoterError ? "checkout-promoter-error" : undefined} />{promoterChecking && <p role="status" className="text-sm text-muted-foreground">Validando código...</p>}{promoter && promoter.code === promoterCode.trim() && <p role="status" className="text-sm text-green-700">Promotor: {promoter.name}</p>}{promoterError && <p id="checkout-promoter-error" role="alert" className="text-sm text-destructive">{promoterError}</p>}{promoterCode && <Button type="button" variant="ghost" size="sm" onClick={() => changePromoterCode("")}>Continuar sin promotor</Button>}</div>
                        </div>
                      </section>
                      <Button type="button" variant="secondary" className="rounded-full" disabled={isProcessing} onClick={() => setStep("tickets")}>
                        <ArrowLeft aria-hidden="true" /> Volver a las entradas
                      </Button>
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-4">
                  {step === "tickets" ? (
                    <>
                      <section aria-labelledby="checkout-summary" className="space-y-2 rounded-xl border bg-muted p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 id="checkout-summary" className="font-semibold">Resumen de orden</h3>
                          <span className="text-xs text-muted-foreground">{accessCountLabel}</span>
                        </div>
                        <p className="pt-1 text-sm text-neutral-300">{event.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(event.eventDate)}
                        </p>

                        {quote ? (
                          <div className="space-y-2 pt-2 text-sm">
                            {quote.lines.map((line, index) => (
                              <div key={index} className="flex justify-between gap-4">
                                <span>{line.name} × {line.quantity}</span>
                                <span>${(line.amount / 100).toFixed(2)}</span>
                              </div>
                            ))}
                            <div className="flex justify-between border-t pt-2 text-muted-foreground">
                              <span>{quote.unifiedPricing ? "Entradas y cargos incluidos" : "Subtotal"}</span>
                              <span>${(quote.subtotal / 100).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-muted-foreground">
                              <span>IVA ({(quote.taxRate * 100).toLocaleString("es-EC")} %)</span>
                              <span>${(quote.tax / 100).toFixed(2)}</span>
                            </div>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-t pt-2 font-semibold">
                              <span>Total a pagar</span>
                              <span className="text-xl font-bold tabular-nums text-primary sm:text-2xl">${(quote.total / 100).toFixed(2)} {quote.currency}</span>
                            </div>
                          </div>
                        ) : (
                          quoteStatus
                        )}
                        <p className="flex items-center gap-2 border-t pt-3 text-left text-xs text-muted-foreground">
                          <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-primary" />
                          Compra protegida por TheNextTicket
                        </p>
                      </section>
                      <div className="hidden lg:block">{continueAction}</div>
                    </>
                  ) : (
                    <>
                      <section aria-label="Resumen de orden" className="space-y-2 rounded-xl border bg-muted p-4 sm:p-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <h3 className="font-semibold">{event.title}</h3>
                          {totalLabel && <span className="text-lg font-bold tabular-nums text-primary">{totalLabel}</span>}
                          {previousTotal !== null && quote && <p role="alert" className="w-full text-sm text-muted-foreground">
                            Cotización actualizada. Total anterior {moneyLabel(previousTotal)}. Total vigente {moneyLabel(quote.total)}. Confírmalo para continuar.
                          </p>}
                        </div>
                        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm text-muted-foreground">
                          {quote ? (
                            <p>{quote.lines.map(line => line.name + " × " + line.quantity).join(" · ")} · IVA incluido</p>
                          ) : (
                            quoteStatus
                          )}
                          <p className="first-letter:uppercase">{summaryDate.format(new Date(event.eventDate))}</p>
                          {hasSelectedTable && <p className="font-medium text-foreground">{accessCountLabel}</p>}
                        </div>
                      </section>
                      <section aria-labelledby="checkout-payment" className="space-y-4 rounded-xl border bg-muted p-4 sm:p-5">
                        <div className="space-y-1">
                          <h3 id="checkout-payment" className="font-semibold">Elige tu método de pago</h3>
                          <p className="text-sm text-muted-foreground">Selecciona cómo quieres completar tu compra.</p>
                        </div>
                        {quote && quote.total > 0 && (
                          <fieldset className="space-y-2">
                            <legend className="sr-only">Método de pago</legend>
                            {([
                              { id: "PAYPHONE", label: "PayPhone · Tarjeta", description: "Visa, Mastercard, Diners Club o Discover", icon: CreditCard },
                              { id: "SMARTPAY", label: "Transferencia bancaria", description: "SmartPay · Banco Guayaquil · Datos en el paso 3", icon: Landmark },
                            ] as const).filter(({ id }) => id === "PAYPHONE" || quote.smartPayAvailable).map(({ id, label, description, icon: Icon }) => {
                              const selected = activeSmartPay === (id === "SMARTPAY");
                              return (
                                <Button key={id} type="button" variant="outline" aria-pressed={selected}
                                  className={`h-auto min-h-16 w-full justify-start gap-3 whitespace-normal rounded-xl py-3.5 text-left ${selected ? "border-primary bg-muted ring-1 ring-primary" : "border-border"}`}
                                  disabled={isProcessing} onClick={() => setPaymentMethod(id)}>
                                  <Icon aria-hidden="true" className={selected ? "text-primary" : "text-muted-foreground"} />
                                  <span className="min-w-0 flex-1">
                                    <span className="block leading-tight">{label}</span>
                                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{description}</span>
                                  </span>
                                  {selected && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Check aria-hidden="true" className="size-3.5" /></span>}
                                </Button>
                              );
                            })}
                          </fieldset>
                        )}
                        {whatsappConfirmationEnabled && whatsappCheckoutToken && (
                          <div className="space-y-2">
                            {whatsappVerification ? (
                              <>
                                <p className="text-sm">Envía el mensaje desde el chat original y vuelve para pagar.</p>
                                <Button asChild variant="outline">
                                  <a href={whatsappVerification.url} target="_blank" rel="noopener noreferrer">
                                    Abrir WhatsApp para verificar
                                  </a>
                                </Button>
                                <Button type="button" variant="ghost" onClick={() => setWhatsAppVerification(undefined)}>
                                  Continuar sin aviso por WhatsApp
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button type="button" variant="outline" disabled={verificationLoading} onClick={prepareWhatsAppVerification}>
                                  {verificationLoading ? "Preparando verificación…" : "Recibir confirmación por WhatsApp"}
                                </Button>
                                <p className="text-xs text-muted-foreground">Opcional. Activa solo el aviso de confirmación por WhatsApp. Puedes continuar con tu compra sin activarlo.</p>
                              </>
                            )}
                          </div>
                        )}
                        <label className="flex items-start gap-3 text-xs text-muted-foreground">
                          <input
                            type="checkbox"
                            checked={termsAccepted}
                            onChange={event => setTermsAccepted(event.target.checked)}
                            className="mt-1 h-4 w-4 accent-primary"
                          />
                          <span>
                            Acepto los{" "}
                            <Link href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
                              Términos y Condiciones
                            </Link>{" "}y la{" "}
                            <Link href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
                              Política de Privacidad
                            </Link>.
                          </span>
                        </label>
                        <div className="hidden lg:block">{paymentAction}</div>
                        {quote && quote.total > 0 && (
                          <p className="flex items-center gap-2 text-left text-xs text-muted-foreground">
                            <ShieldCheck aria-hidden="true" className="size-3 shrink-0 text-primary" />
                            {activeSmartPay
                              ? quote.smartPayReservationMinutes
                                ? "Reservaremos tus entradas " + quote.smartPayReservationMinutes + " min para que transfieras."
                                : "Verás el plazo de la reserva junto con los datos bancarios."
                              : "Serás redirigido a PayPhone para completar el pago."}
                          </p>
                        )}
                      </section>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
        <footer className={"flex shrink-0 justify-end border-t bg-neutral-950 px-4 py-3 sm:px-6" + (showCheckoutActionInCard ? " lg:hidden" : "")}>
          {transferCanceled ? (
            <Button type="button" className="brand-button rounded-full" onClick={() => onOpenChange(false)}>Volver al evento</Button>
          ) : transferAttemptId && !transfer ? (
            recoveryError && <Button type="button" variant="outline" onClick={() => setRecoveryRevision(previous => previous + 1)}>Consultar estado</Button>
          ) : ticketHref ? (
            <Button asChild className="brand-button h-11 w-full rounded-full sm:w-auto">
              <Link href={ticketHref}>
                Ver mi entrada
              </Link>
            </Button>
          ) : transfer && showTransferProgress ? (
            <Button type="button" variant="secondary" className="h-11 w-full rounded-full sm:w-auto" disabled={transferBusy} onClick={() => void updateTransfer(false)}>
              <RefreshCw aria-hidden="true" /> Actualizar estado
            </Button>
          ) : transfer ? reportTransferAction : step === "tickets" ? continueAction : paymentAction}
        </footer>
      </DialogContent>
    </Dialog>
  );
}
