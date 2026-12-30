"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Event } from "@/interfaces";
import { HomeEventsCarousel } from "./HomeEventsCarousel";
import { UpcomingEventCard } from "./UpcomingEventCard";

interface UpcomingEventsCarouselProps {
  events: (Event & { slug: string })[];
  exploreHref: string;
  emptyMessage: string;
}

export function UpcomingEventsCarousel({ events, exploreHref, emptyMessage }: UpcomingEventsCarouselProps) {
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
      slides={events.map(event => ({
        key: event.id,
        card: <UpcomingEventCard event={event} />,
      }))}
    />
  );
}
