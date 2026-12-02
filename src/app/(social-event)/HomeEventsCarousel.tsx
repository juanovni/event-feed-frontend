"use client";

import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { A11y } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";

interface HomeEventsCarouselProps {
  id: string;
  title: string;
  slides: { key: string; card: ReactNode }[];
  action?: ReactNode;
  notice?: ReactNode;
  emptyMessage?: string;
}

const arrowClass = "grid size-10 place-items-center rounded-full border border-neutral-700 text-[var(--brand-accent)] transition-colors hover:border-[var(--brand-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] disabled:opacity-40";

export function HomeEventsCarousel({ id, title, slides, action, notice, emptyMessage }: HomeEventsCarouselProps) {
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
    <section aria-labelledby={`${id}-heading`} className="mx-auto max-w-screen-2xl px-4 md:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 id={`${id}-heading`} className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        <div className="flex items-center gap-3">
          {action}
          {slides.length > 1 && !navigation.locked && (
            <div className="flex gap-2">
              <button type="button" className={arrowClass} aria-label="Evento anterior" aria-controls={id} disabled={navigation.atStart} onClick={() => swiper.current?.slidePrev()}>
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <button type="button" className={arrowClass} aria-label="Siguiente evento" aria-controls={id} disabled={navigation.atEnd} onClick={() => swiper.current?.slideNext()}>
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
      {notice}
      {slides.length > 0 ? (
        <Swiper
          modules={[A11y]}
          a11y={{ id, containerRoleDescriptionMessage: "Carrusel", itemRoleDescriptionMessage: "Evento", slideLabelMessage: "{{index}} de {{slidesLength}}" }}
          slidesPerView={slides.length > 1 ? 1.16 : 1}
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
          {slides.map(({ key, card }) => (
            <SwiperSlide key={key} className="!h-auto [&>article]:h-full">
              {card}
            </SwiperSlide>
          ))}
        </Swiper>
      ) : (
        <p className="rounded-2xl border border-neutral-800 bg-neutral-950 p-6 text-sm text-neutral-300" role="status">{emptyMessage}</p>
      )}
    </section>
  );
}
