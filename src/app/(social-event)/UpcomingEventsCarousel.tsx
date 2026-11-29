"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { A11y } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import { useSavedEvents } from "@/hooks/event/useSavedEvents";
import type { Event } from "@/interfaces";
import { UpcomingEventCard } from "./UpcomingEventCard";

interface UpcomingEventsCarouselProps {
  events: (Event & { slug: string })[];
  exploreHref: string;
  emptyMessage: string;
}

const arrowClass = "grid size-10 place-items-center rounded-full border border-neutral-700 text-[var(--brand-accent)] transition-colors hover:border-[var(--brand-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] disabled:opacity-40";

export function UpcomingEventsCarousel({ events, exploreHref, emptyMessage }: UpcomingEventsCarouselProps) {
  const savedEvents = useSavedEvents(events.length > 0);
  const reduceMotion = useReducedMotion();
  const swiper = useRef<SwiperInstance | null>(null);
  const [navigation, setNavigation] = useState({ locked: true, atStart: true, atEnd: false });

  const syncNavigation = (instance: SwiperInstance) => {
    swiper.current = instance;
    setNavigation(current => {
      const next = { locked: instance.isLocked, atStart: instance.isBeginning, atEnd: instance.isEnd };
      return current.locked === next.locked && current.atStart === next.atStart && current.atEnd === next.atEnd ? current : next;
    });
  };

  return (
    <section aria-labelledby="upcoming-heading" className="mx-auto max-w-screen-2xl px-4 md:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 id="upcoming-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">Próximos eventos</h2>
        <div className="flex items-center gap-3">
          <Link href={exploreHref} className="inline-flex items-center gap-2 rounded text-sm font-semibold text-[var(--brand-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]">
            Ver todos <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          {events.length > 1 && !navigation.locked && (
            <div className="flex gap-2">
              <button type="button" className={arrowClass} aria-label="Evento anterior" aria-controls="upcoming-event-slides" disabled={navigation.atStart} onClick={() => swiper.current?.slidePrev()}>
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <button type="button" className={arrowClass} aria-label="Siguiente evento" aria-controls="upcoming-event-slides" disabled={navigation.atEnd} onClick={() => swiper.current?.slideNext()}>
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
      {events.length > 0 && savedEvents.isError && (
        <p role="alert" className="mb-4 text-sm text-neutral-300">
          No se pudieron cargar tus eventos guardados.{" "}
          <button type="button" className="underline" onClick={() => void savedEvents.refetch()}>Reintentar</button>
        </p>
      )}
      {events.length > 0 ? (
        <Swiper
          modules={[A11y]}
          a11y={{ id: "upcoming-event-slides", containerRoleDescriptionMessage: "Carrusel", itemRoleDescriptionMessage: "Evento", slideLabelMessage: "{{index}} de {{slidesLength}}" }}
          slidesPerView={events.length > 1 ? 1.16 : 1}
          spaceBetween={12}
          breakpointsBase="container"
          breakpoints={{
            620: { slidesPerView: 2, spaceBetween: 16 },
            900: { slidesPerView: 3, spaceBetween: 16 },
            1200: { slidesPerView: 4, spaceBetween: 16 },
          }}
          speed={reduceMotion ? 0 : 280}
          watchOverflow
          onSwiper={syncNavigation}
          onSlideChange={syncNavigation}
          onSlidesUpdated={syncNavigation}
          onLock={syncNavigation}
          onUnlock={syncNavigation}
          onReachBeginning={syncNavigation}
          onReachEnd={syncNavigation}
          onFromEdge={syncNavigation}
        >
          {events.map(event => {
            const saved = savedEvents.data?.some(item => item.eventId === event.id) ?? false;
            return (
              <SwiperSlide key={event.id} className="!h-auto [&>article]:h-full">
                <UpcomingEventCard
                  event={event}
                  saved={saved}
                  saveDisabled={savedEvents.isLoading || savedEvents.isError || savedEvents.isUpdating}
                  onToggleSaved={() => savedEvents.setSaved({ eventId: event.id, saved: !saved })}
                />
              </SwiperSlide>
            );
          })}
        </Swiper>
      ) : (
        <p className="rounded-2xl border border-neutral-800 bg-neutral-950 p-6 text-sm text-neutral-300" role="status">{emptyMessage}</p>
      )}
    </section>
  );
}
