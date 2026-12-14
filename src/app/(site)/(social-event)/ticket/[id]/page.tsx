"use client";

import { use, useMemo } from "react";
import { TicketInstructions } from "../ui/TicketInstructions";
import { TicketQRCode } from "../ui/TicketQRCode";
import { useEvents, useTicket } from "@/hooks";
import { TicketDetails } from "../ui/TicketDetails";
import { TicketEmpty } from "../ui/TicketEmpty";
import { TicketHeader } from "../ui/TicketHeader";
import { AttendanceShareButton } from "@/components/events/components/share-button/AttendanceShareButton";
import { TicketSkeleton } from "../ui/TicketSkeleton";
import { findAccessPassById, isAttendanceAccessPassId } from "@/utils";

interface Props {
  params: Promise<{ id: string }>;
}

export default function TicketPage({ params }: Props) {
  const { id } = use(params);
  const isAttendancePass = isAttendanceAccessPassId(id);
  const { data: ticket, isLoading: isLoadingTicket, isError: isErrorTicket } = useTicket(id, !isAttendancePass);
  const shouldLoadEvents = isAttendancePass || isErrorTicket;
  const { data: events = [], isLoading: isLoadingEvents } = useEvents(undefined, shouldLoadEvents);

  const accessPass = useMemo(
    () => findAccessPassById(id, ticket ? [ticket] : [], events),
    [id, ticket, events]
  );

  const isLoading = (!isAttendancePass && isLoadingTicket) || (shouldLoadEvents && isLoadingEvents && !accessPass);

  if (isLoading) {
    return (
      <TicketSkeleton />
    );
  }

  if (!accessPass) {
    return (
      <TicketEmpty />
    );
  }

  return (
    <div className="min-h-screen max-w-5xl mx-auto px-4 pt-8 pb-8 space-y-6">
      <TicketHeader event={accessPass.event} />
      <section className="space-y-3 rounded-2xl border border-[#e5ff00]/30 bg-neutral-950 p-4 text-white" aria-labelledby="ticket-share">
        <div>
          <h2 id="ticket-share" className="font-semibold">¡Que todos sepan que vas!</h2>
          <p className="text-sm text-neutral-400">Comparte tu plan con una tarjeta del evento.</p>
        </div>
        <AttendanceShareButton key={accessPass.event.id} eventId={accessPass.event.id} label="Compartir mi asistencia" />
      </section>
      <div className="space-y-4">
        <TicketQRCode key={accessPass.id} ticket={accessPass} />

        <TicketInstructions />
      </div>
    </div>
  );

}
