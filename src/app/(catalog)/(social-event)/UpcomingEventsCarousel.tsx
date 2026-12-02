"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useSavedEvents } from "@/hooks/event/useSavedEvents";
import type { Event } from "@/interfaces";
import { HomeEventsCarousel } from "./HomeEventsCarousel";
import { UpcomingEventCard } from "./UpcomingEventCard";

interface UpcomingEventsCarouselProps {
  events: (Event & { slug: string })[];
  exploreHref: string;
  emptyMessage: string;
}

export function UpcomingEventsCarousel({ events, exploreHref, emptyMessage }: UpcomingEventsCarouselProps) {
  const savedEvents = useSavedEvents(events.length > 0);

  return (
    <HomeEventsCarousel
      id="upcoming-event-slides"
      title="Próximos eventos"
      emptyMessage={emptyMessage}
      action={
          <Link href={exploreHref} className="inline-flex items-center gap-2 rounded text-sm font-semibold text-[var(--brand-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]">
            Ver todos <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
      }
      notice={events.length > 0 && savedEvents.isError && (
        <p role="alert" className="mb-4 text-sm text-neutral-300">
          No se pudieron cargar tus eventos guardados.{" "}
          <button type="button" className="underline" onClick={() => void savedEvents.refetch()}>Reintentar</button>
        </p>
      )}
      slides={events.map(event => {
        const saved = savedEvents.data?.some(item => item.eventId === event.id) ?? false;
        return {
          key: event.id,
          card: (
            <UpcomingEventCard
              event={event}
              saved={saved}
              saveDisabled={savedEvents.saveDisabled}
              onToggleSaved={() => savedEvents.toggleSaved(event, !saved)}
            />
          ),
        };
      })}
    />
  );
}
