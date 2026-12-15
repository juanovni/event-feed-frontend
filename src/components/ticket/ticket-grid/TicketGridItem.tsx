'use client';

import Image from "next/image";
import Link from "next/link";
import { Calendar, Clock, CreditCard, MapPin, DollarSign } from "lucide-react";
import { AccessPass } from "@/interfaces";
import { currencyFormat, formatDate, formatTime, getTicketStatus } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Props {
  ticket: AccessPass;
}

export const TicketGridItem = ({ ticket }: Props) => {
  const status = getTicketStatus(ticket);
  const isAttendancePass = ticket.source === "attendance";

  const statusLabel = {
    redeemed: "Canjeado",
    partial: "Parcialmente canjeado",
    pending: "Por canjear",
    upcoming: "Próximo",
  }[status];

  return (
    <Link href={`/ticket/${ticket.id}`} className="block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
      <Card className="h-full py-0 overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:shadow-[var(--shadow-glow)] backdrop-blur-sm bg-gradient-to-br from-card/50 to-card/30 border-border/50">
        <div className="relative h-48 overflow-hidden">
          <Image
            width={200}
            height={200}
            src={ticket.event.mediaUrl}
            alt={ticket.event.title}
            loading="eager"
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-background/25 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4">
            <h3 className="line-clamp-2 w-fit rounded-sm bg-black/80 px-2 text-xl font-bold text-white">{ticket.event.title}</h3>
          </div>
        </div>

        <CardContent className="text-sm p-4 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{statusLabel}</Badge>
            {isAttendancePass && <Badge variant="outline">Acceso confirmado</Badge>}
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="size-5 shrink-0 text-primary" />
            <span className="font-medium">{ticket.event.location}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar size={18} className="text-primary" />
            <span>{formatDate(ticket.event.eventDate)}</span>
            <Clock size={18} className="text-primary" />
            <span>{formatTime(ticket.event.eventDate)}</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center md:justify-between pt-2 border-t border-border/50 gap-2">

            <div className="flex items-center gap-2 text-sm">
              <CreditCard size={18} className="text-primary" />
              <span className="text-muted-foreground">{isAttendancePass ? "Acceso:" : "Ticket:"}</span>
              <span className="font-mono text-xs text-foreground">
                {isAttendancePass ? "Confirmado" : ticket.ticketNumber}
              </span>
            </div>

            <div className="flex items-center text-sm md:text-lg md:justify-end">
              {isAttendancePass ? (
                <p className="font-semibold text-emerald-300">{status === "redeemed" ? "Acceso canjeado" : "QR disponible"}</p>
              ) : (
                <>
                  <DollarSign className="h-4 md:h-5 w-4 md:w-5" />
                  <p className="font-semibold">
                    {ticket.total === 0
                      ? "Entrada gratuita"
                      : `${currencyFormat(ticket.total)} ${ticket.event.currency}`}
                  </p>
                </>
              )}
            </div>

          </div>

        </CardContent>
      </Card>
    </Link>
  );
};
