"use client";

import { getPublicTicketPrice, isTicketOnSale } from "@/utils/ticket-sale-price";
import { useState, type ReactNode } from "react";
import { AvatarsFriendsWidget } from "@/components/ui/widgets/AvatarsFriendsWidget";
import { NavigationWidget } from "@/components/ui/widgets/NavigationWidget";
import { currencyFormat, formatDate, formatTime } from "@/utils";
import { Calendar, Clock, Heart, MapPin, ThumbsUp, Users } from "lucide-react";
import { Event } from "@/interfaces";
import { useAuthStore } from '@/store';
import { Badge } from "@/components/ui/badge";
import { PublisherBadge } from "../components/publisher-badge/PublisherBadge";
import { cn } from "@/lib/utils";
import { formatEventPlace } from "@/utils/event-location";
import ExpandableText from "@/components/ui/expandable-text/ExpandableText";

interface Props {
  event: Event;
  distanceKm?: number;
  titleAction?: ReactNode;
}

const formatDistance = (distanceKm: number) => (
  distanceKm < 1
    ? `A ${Math.max(1, Math.round(distanceKm * 1000))} m de ti`
    : `A ${distanceKm.toLocaleString("es-EC", { maximumFractionDigits: 1 })} km de ti`
);

export const EventInformation = ({ event, distanceKm, titleAction }: Props) => {
  const [expanded, setExpanded] = useState(false);
  const availableTickets = event.pastEventArchive || new Date(event.eventDate).getTime() <= Date.now()
    ? [] : (event.eventTicketTypes ?? []).filter(ticket => isTicketOnSale(ticket));
  const { user } = useAuthStore();
  const isEventOwner = user?.id === event.user.id;

  return (
    <div className="mt-2 p-4">
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <h2 className="text-md md:text-xl font-bold text-balance flex-1">{event.title}</h2>
          {event.category && <Badge variant="secondary">{event.category}</Badge>}
          {titleAction}
        </div>
        {isEventOwner && <PublisherBadge isOwner={isEventOwner} />}
        {event.description?.trim() && (
          <div className="mt-2">
            <ExpandableText text={event.description} maxLines={expanded ? 10 : 1} />
          </div>
        )}
      </div>
      <div className="text-sm space-y-2">
        <div className="flex items-center gap-2 text-smtext-muted-foreground">
          <MapPin className="size-5 shrink-0 text-primary" />
          <span className="font-medium">{formatEventPlace(event)}</span>
          {typeof distanceKm === "number" && (
            <Badge variant="secondary" className="ml-auto shrink-0 font-medium">
              {formatDistance(distanceKm)}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar size={18} className="shrink-0 text-primary font-bold" />
          <span className="font-medium">{formatDate(event.eventDate)}</span>
          <Clock size={18} className="shrink-0 text-primary font-bold" />
          <span className="font-medium">{formatTime(event.eventDate)}</span>
        </div>

        <div className="flex items-start gap-2 text-sm">
          {/* Evento gratuito */}
          {event.cost === 0 && (!event.eventTicketTypes || event.eventTicketTypes.length === 0) && (
            <p className="font-medium">Entrada gratuita</p>
          )}

          {Boolean(event.eventTicketTypes?.length) && !availableTickets.length && (
            <p className="font-medium">Entradas no disponibles</p>
          )}

          {/* Un solo tipo de ticket */}
          {availableTickets.length === 1 && (
            <div className="flex flex-col">
              <span className="font-medium">
                ${currencyFormat(getPublicTicketPrice(availableTickets[0]))} {event.currency === "USA" ? "USD" : event.currency} · IVA incluido
              </span>
              <span className="text-xs text-muted-foreground">
                {availableTickets[0].name}
              </span>
            </div>
          )}

          {/* Múltiples tipos de tickets */}
          {availableTickets.length > 1 && (
            <div className="flex flex-col">
              <span className="font-medium">
                Desde{" "}
                ${currencyFormat(
                  Math.min(...availableTickets.map(getPublicTicketPrice))
                )}{" "}
                {event.currency === "USA" ? "USD" : event.currency} · IVA incluido
              </span>

              <ul className="text-xs text-muted-foreground space-y-1 mt-1">
                {availableTickets.map((ticket) => (
                  <li key={ticket.id}>
                    <span className="font-medium text-foreground">{ticket.name}:</span>{" "}
                    ${currencyFormat(getPublicTicketPrice(ticket))}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-sm mt-2">
          <div className="flex items-center gap-1">
            <ThumbsUp size={18} className="text-primary font-bold" />
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">{event.interested}</span> interesados
            </p>
          </div>

          <div className="flex items-center gap-1">
            <Users size={18} className="text-primary font-bold" />
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">{event.attendees}</span> confirmados
            </p>
          </div>
        </div>

        {user && (
          <AvatarsFriendsWidget eventId={event.id} />
        )}

      </div>

      {/* {user && user?.role !== "publisher" && (
        <NavigationWidget distanceKm={distanceKm} />
      )} */}

    </div>
  )
}
