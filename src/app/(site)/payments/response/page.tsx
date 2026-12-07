"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, CircleCheck, MapPin, Ticket as TicketIcon } from "lucide-react";
import { AttendanceShareComposer } from "@/components/events/components/share-button/AttendanceShareButton";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { clearCheckoutAttempt } from "@/utils/payment-checkout-key";
import { formatEventPlace } from "@/utils/event-location";
import { useTicket } from "@/hooks/ticket/useTicket";
import type { Ticket } from "@/interfaces/ticket.interface";

const eventDateFormatter = new Intl.DateTimeFormat("es-EC", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Guayaquil",
});

export default function PaymentResponsePage() {
  const started = useRef(false);
  const [message, setMessage] = useState("Estamos verificando tu pago.");
  const [ticketId, setTicketId] = useState<string | null>(null);

  const { data: ticket } = useTicket(ticketId ?? "", Boolean(ticketId));
  const event = (ticket as Ticket | undefined)?.event;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const exitedPayment = params.get("return") === "cancel" || id === "0";
    const clientTransactionId = params.get("clientTransactionId")
      ?? (exitedPayment ? params.get("checkoutAttempt") : null);
    const cancelProof = params.get("cancelProof");
    const canConfirmCancellation = id === "0" && /^[a-f0-9]{64}$/.test(cancelProof ?? "");
    const hasPayphoneId = id !== null && /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0;
    if ((!canConfirmCancellation && !hasPayphoneId) || !clientTransactionId) {
      setMessage(exitedPayment
        ? "Saliste de PayPhone. La cancelación está pendiente de verificación."
        : "No se recibieron los datos necesarios para verificar el pago.");
      return;
    }
    eventApi.post("/payments/confirm", { id, clientTransactionId, ...(canConfirmCancellation ? { cancelProof } : {}) })
      .then(({ data }) => {
        if (data.status === "approved" || data.status === "abandoned" || data.status === "canceled") {
          clearCheckoutAttempt(clientTransactionId);
        }
        if (data.status === "approved" && typeof data.ticketId === "string") {
          setTicketId(data.ticketId);
          setMessage("Tu pago fue confirmado.");
        } else if (data.status === "abandoned") {
          setMessage("La reserva venció. Vuelve al evento para iniciar una compra nueva.");
        } else if (data.status === "canceled") {
          setMessage("El pago fue cancelado. Las entradas reservadas volvieron a estar disponibles.");
        } else {
          setMessage("El pago sigue pendiente de verificación.");
        }
      })
      .catch(() => setMessage("No pudimos verificar el pago. Revisa tus entradas o inténtalo más tarde."));
  }, []);

  if (!ticketId) {
    return (
      <main className="social-theme flex min-h-dvh items-center justify-center bg-black px-4 py-8 text-white">
        <section className="w-full max-w-md space-y-5 rounded-3xl border border-neutral-800 bg-neutral-950 p-6 text-center" aria-labelledby="payment-state">
          <h1 id="payment-state" className="text-xl font-semibold">Estado de tu pago</h1>
          <p className="text-sm text-neutral-300" role="status">{message}</p>
          <Button asChild variant="outline" className="min-h-12 w-full rounded-full border-neutral-700 bg-transparent text-white hover:bg-neutral-800 hover:text-white">
            <Link href="/tickets">Ver mis entradas</Link>
          </Button>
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
      </div>
    </main>
  );
}
