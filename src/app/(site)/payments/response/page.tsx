"use client";

import { AssistantInline } from "@/components/assistant/AssistantInline";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, CircleCheck, MapPin, Ticket as TicketIcon } from "lucide-react";
import { AttendanceShareComposer } from "@/components/events/components/share-button/AttendanceShareButton";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { clearCheckoutAttempt } from "@/utils/payment-checkout-key";
import { formatEventPlace } from "@/utils/event-location";
import { useTicket } from "@/hooks/ticket/useTicket";
import { useAuthStore } from "@/store";
import { getLoginHref } from "@/utils/event-login";
import { purchasesHref, purchaseHref, safePayphoneUrl, type PurchaseStatus, type RecoverablePurchase } from "@/utils/purchase-recovery";
import type { Ticket } from "@/interfaces/ticket.interface";

const eventDateFormatter = new Intl.DateTimeFormat("es-EC", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Guayaquil",
});

const paymentMessages = {
  loading: ["Estamos verificando tu pago", "Espera un momento mientras consultamos el estado de tu compra."],
  login: ["Inicia sesión para consultar tu pago", "Usa la misma cuenta con la que iniciaste la compra."],
  missing: ["No podemos identificar la compra", "Busca el intento en Compras pendientes o revisa el enlace original."],
  error: ["No pudimos consultar tu pago", "Vuelve a consultar el mismo intento. Si ya pagaste, espera la confirmación antes de volver a pagar."],
  exited: ["Saliste de PayPhone", "Todavía no pudimos confirmar la cancelación. Consulta el estado antes de repetir el pago."],
  pending: ["Pago en verificación", "Si ya pagaste, espera la confirmación. Puedes volver a consultar este mismo intento."],
  awaiting_payment: ["Pago por completar", "Puedes regresar a la misma sesión de PayPhone. Si ya pagaste, consulta el estado antes de continuar."],
  review_required: ["Transferencia en revisión", "Consulta el estado de tu comprobante y la habilitación de tus entradas."],
  expired: ["La reserva venció", "Si no pagaste, vuelve al evento para consultar disponibilidad e iniciar una compra nueva."],
  canceled: ["El pago fue cancelado", "Las entradas reservadas volvieron a estar disponibles. Puedes volver al evento para intentar comprar."],
  rejected: ["El pago fue rechazado", "Si ves un cargo, consulta con el proveedor antes de volver a pagar. Conserva la referencia del intento."],
  approved: ["Pago confirmado", "Tus entradas están disponibles en tu cuenta."],
} as const;

export default function PaymentResponsePage() {
  const [search, setSearch] = useState<string>();
  useEffect(() => { setSearch(window.location.search); }, []);
  const userId = useAuthStore(state => state.user?.id);
  const params = new URLSearchParams(search);
  const id = params.get("id");
  const exited = params.get("return") === "cancel" || id === "0";
  const attemptId = params.get("clientTransactionId") ?? params.get("checkoutAttempt");
  const cancelProof = params.get("cancelProof");
  const canConfirmCancellation = id === "0" && /^[a-f0-9]{64}$/.test(cancelProof ?? "");
  const canConfirm = canConfirmCancellation || (id !== null && /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0);
  const validAttempt = Boolean(attemptId && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(attemptId));
  const payment = useQuery({
    queryKey: ["purchase-result", userId, search],
    enabled: Boolean(userId && validAttempt),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: "always",
    queryFn: async ({ signal }) => {
      if (!attemptId) throw new Error("Missing purchase reference");
      const path = `/payments/attempts/${encodeURIComponent(attemptId)}`;
      let purchase: RecoverablePurchase | null = null;
      try {
        purchase = (await eventApi.get<RecoverablePurchase>(path, { signal })).data;
      } catch (error) {
        if (!canConfirm || (isAxiosError(error) && error.response?.status === 404)) throw error;
      }
      if (!canConfirm || (purchase && ["approved", "rejected", "canceled"].includes(purchase.status))) {
        if (purchase?.method === "PAYPHONE" && ["pending", "awaiting_payment"].includes(purchase.status)) {
          purchase = (await eventApi.post<RecoverablePurchase>(`${path}/check`, null, { signal })).data;
        }
        return { purchase, status: purchase?.status ?? "pending", ticketId: purchase?.ticketId };
      }
      try {
        const { data } = await eventApi.post<{ status: PurchaseStatus | "abandoned"; ticketId?: string }>(
          "/payments/confirm", { id, clientTransactionId: attemptId, ...(canConfirmCancellation ? { cancelProof } : {}) }, { signal },
        );
        const status = data.status === "abandoned" ? "expired" : data.status;
        return { purchase, status: Object.hasOwn(paymentMessages, status) ? status : "pending" as const, ticketId: data.ticketId };
      } catch (error) {
        if (purchase?.status === "expired" && isAxiosError(error) && error.response?.status === 400) {
          return { purchase, status: "expired" as const, ticketId: null };
        }
        if (purchase?.method === "PAYPHONE" && ["pending", "awaiting_payment"].includes(purchase.status)) {
          const checked = (await eventApi.post<RecoverablePurchase>(`${path}/check`, null, { signal })).data;
          if (["approved", "rejected", "canceled"].includes(checked.status)) {
            return { purchase: checked, status: checked.status, ticketId: checked.ticketId };
          }
        }
        throw error;
      }
    },
  });
  const purchase = payment.data?.purchase;
  const ticketId = payment.data?.status === "approved" ? payment.data.ticketId : undefined;
  const status = search === undefined || (userId && validAttempt && payment.isFetching) ? "loading"
    : !validAttempt ? "missing"
    : !userId ? "login"
    : payment.isError ? (isAxiosError(payment.error) && payment.error.response?.status === 404 ? "missing" : "error")
    : exited && (payment.data?.status === "pending" || payment.data?.status === "awaiting_payment") ? "exited"
    : payment.data?.status ?? "pending";

  useEffect(() => {
    if (attemptId && (status === "approved" || status === "expired" || status === "canceled" || status === "rejected")) {
      clearCheckoutAttempt(attemptId);
    }
  }, [attemptId, status]);

  const { data: ticket } = useTicket(ticketId ?? "", Boolean(ticketId));
  const event = (ticket as Ticket | undefined)?.event;

  if (!ticketId) {
    const [title, message] = paymentMessages[status];
    const payphoneUrl = status === "awaiting_payment" && !canConfirm ? safePayphoneUrl(purchase?.paymentUrl) : null;
    const smartPayHref = purchase?.method === "SMARTPAY" && purchase.event &&
      (status === "awaiting_payment" || status === "review_required") ? purchaseHref(purchase) : null;
    const closed = status === "expired" || status === "canceled" || status === "rejected";
    const retryPayphone = purchase?.method === "PAYPHONE" && (status === "canceled" || status === "rejected");
    const eventHref = closed && purchase?.event
      ? `/p/${encodeURIComponent(purchase.event.slug)}${retryPayphone ? "?checkout=1" : ""}`
      : null;
    const canRefresh = ["pending", "exited", "error", "awaiting_payment", "review_required"].includes(status);
    return (
      <main className="social-theme flex min-h-dvh items-center justify-center bg-black px-4 py-8 text-white">
        <section className="w-full max-w-md space-y-5 rounded-3xl border border-neutral-800 bg-neutral-950 p-6 text-center" aria-labelledby="payment-state">
          <div role="status" className="space-y-3">
            <h1 id="payment-state" className="text-xl font-semibold">{title}</h1>
            <p className="text-sm text-neutral-300">{message}</p>
          </div>
          {purchase?.event && <p className="text-sm font-medium">{purchase.event.title}</p>}
          {validAttempt && userId && <p className="break-all text-xs text-neutral-400">Referencia: {attemptId}</p>}
          <div className="grid gap-2">
            {status === "login" && <Button asChild className="brand-button min-h-11 rounded-full"><Link href={getLoginHref(`/payments/response${search ?? ""}`)}>Iniciar sesión</Link></Button>}
            {payphoneUrl && <Button asChild className="brand-button min-h-11 rounded-full"><a href={payphoneUrl}>Continuar en PayPhone</a></Button>}
            {smartPayHref && <Button asChild className="brand-button min-h-11 rounded-full"><Link href={smartPayHref}>Ver transferencia</Link></Button>}
            {eventHref && <Button asChild className="brand-button min-h-11 rounded-full"><Link href={eventHref}>{retryPayphone ? "Volver a intentar" : "Volver al evento"}</Link></Button>}
            {canRefresh && <Button type="button" variant="outline" className="min-h-11 rounded-full" disabled={payment.isFetching} onClick={() => void payment.refetch()}>Consultar estado</Button>}
            <Button asChild variant="outline" className="min-h-11 rounded-full"><Link href={purchase?.status === "approved" ? "/tickets" : purchasesHref}>Ver mis entradas</Link></Button>
          </div>
          <AssistantInline checkout />
        </section>
      </main>
    );
  }

  const intro = (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--brand-accent)]">
          <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>Tu próxima experiencia te espera</span>
        </div>
        <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">¡Estás dentro!<br />
          <span className="text-[var(--brand-accent)]">Que todos lo sepan.</span>
        </h1>
        <p className="text-sm text-neutral-300" role="status">Tu compra se realizó correctamente.</p>
      </div>
      {event && (
        <section className="space-y-2 border-y border-neutral-800 py-4" aria-label="Información del evento">
          <h2 className="font-semibold">{event.title}</h2>
          <p className="flex items-center gap-2 text-sm text-neutral-400">
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" /> {eventDateFormatter.format(new Date(event.eventDate))}
          </p>
          <p className="flex items-center gap-2 text-sm text-neutral-400">
            <MapPin className="size-4 shrink-0" aria-hidden="true" /> {formatEventPlace(event)}
          </p>
        </section>
      )}
      {event?.id && (
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Los buenos planes se comparten.</h2>
          <p className="text-sm text-neutral-400">Cuéntale a tus amigos que ya tienes tu entrada e invitarlos a vivir esta experiencia contigo.</p>
        </div>
      )}
    </div>
  );

  return (
    <main className="social-theme min-h-dvh bg-black text-white">
      <header>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" aria-label="TheNextTicket, inicio" className="min-w-0">
            <Image src="/images/logo/thenextticket-login.png" alt="TheNextTicket" width={1693} height={227} className="h-auto w-[200px] min-[360px]:w-[230px] sm:w-[290px]" />
          </Link>
          <Button asChild variant="outline" className="min-h-10 rounded-full border-neutral-700 bg-black text-white hover:bg-neutral-800 hover:text-white">
            <Link href={`/ticket/${encodeURIComponent(ticketId)}`}>
              <TicketIcon className="size-4" aria-hidden="true" /> Mi entrada <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-14">
        {event?.id ? <AttendanceShareComposer key={event.id} eventId={event.id} intro={intro} /> : intro}
        <AssistantInline checkout className="mt-6 max-w-lg" />
      </div>
    </main>
  );
}
