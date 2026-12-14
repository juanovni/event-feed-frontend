'use client';

import Image from "next/image";
import Link from "next/link";
import { Calendar, Clock, CreditCard, MapPin, DollarSign, CheckCircle, Ticket as TickeIcon, Clock3 } from "lucide-react";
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

  const statusConfig = {
    redeemed: {
      label: "Canjeado",
      color: "bg-green-50 text-green-800 border-green-200",
      icon: <CheckCircle className="w-4 h-4 text-green-600" />,
    },
    partial: {
      label: "Parcialmente canjeado",
      color: "bg-amber-50 text-amber-800 border-amber-200",
      icon: <Clock3 className="w-4 h-4 text-amber-600" />,
    },
    pending: {
      label: "Por canjear",
      color: "bg-yellow-50 text-yellow-800 border-yellow-200",
      icon: <TickeIcon className="w-4 h-4 text-yellow-600" />,
    },
    upcoming: {
      label: "Próximo",
      color: "bg-blue-50 text-blue-800 border-blue-200",
      icon: <Clock3 className="w-4 h-4 text-blue-600" />,
    },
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

          <div className="absolute top-3 right-3 flex items-center gap-1">
            <Badge className={`${statusConfig.color} border px-2 py-1 text-xs font-medium`}>
              <div className="flex items-center gap-1">
                {statusConfig.icon}
                <span>{statusConfig.label}</span>
              </div>
            </Badge>
          </div>

        </div>

        <CardContent className="text-sm p-4 space-y-2">
          {isAttendancePass && (
            <Badge variant="outline" className="w-fit border-emerald-200 bg-emerald-50 text-emerald-700">
              Acceso confirmado
            </Badge>
          )}

          <div className="flex items-center gap-2 text-smtext-muted-foreground">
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
