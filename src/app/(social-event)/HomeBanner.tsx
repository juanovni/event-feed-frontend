"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { A11y, Autoplay } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";

const slideLabels = ["TheNextTicket", "Tributo especial a Magnus R Troy"];
const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]";

interface HomeBannerProps {
  exploreHref: string;
  signedIn: boolean;
}

export function HomeBanner({ exploreHref, signedIn }: HomeBannerProps) {
  const carousel = useRef<SwiperInstance | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) carousel.current?.autoplay.stop();
  }, [reduceMotion]);
  const sizes = signedIn ? "(min-width: 768px) calc(100vw - 16rem), 100vw" : "100vw";

  return (
    <section aria-label="Banner de Inicio" className={`relative isolate overflow-hidden rounded-[1.75rem] bg-[#080808] ${signedIn ? "" : "!mt-5"}`}>
      <Swiper
        className="md:h-[460px]"
        modules={[A11y, Autoplay]}
        autoplay={reduceMotion ? false : { delay: 6000, pauseOnMouseEnter: true, disableOnInteraction: true }}
        onAutoplayStart={() => setIsPlaying(true)}
        onAutoplayStop={() => setIsPlaying(false)}
        a11y={{ id: "home-banner-slides", containerRoleDescriptionMessage: "Carrusel", slideLabelMessage: "{{index}} de {{slidesLength}}" }}
        speed={reduceMotion ? 0 : 320}
        onSwiper={instance => { carousel.current = instance; }}
        onSlideChange={instance => setActiveSlide(instance.activeIndex)}
      >
        <SwiperSlide className="!h-auto">
          <div className="relative isolate flex h-full min-h-[440px] flex-col md:min-h-0 md:justify-center">
            <div className="relative h-48 sm:h-52 md:absolute md:inset-0 md:-z-10 md:h-full">
              <Image
                src="/images/home-concert-banner.png"
                alt=""
                fill
                draggable={false}
                priority
                sizes={sizes}
                className="object-cover object-right"
              />
              <div className="absolute inset-0 bg-linear-to-t from-[#080808] via-transparent to-transparent md:bg-linear-to-r md:from-[#080808] md:via-[#080808]/80 md:to-transparent" />
            </div>

            <div className="relative -mt-9 w-full px-5 pb-12 md:mt-0 md:px-6 md:py-8">
              <h1 className="text-[clamp(2.25rem,5.5vw,4.75rem)] leading-[1.01] font-bold tracking-[-0.065em] text-white">
                <span className="block">Sal de lo típico.</span>
                <span className="block">Encuentra lo que</span>
                <span className="block text-[var(--brand-accent)]">te mueve.</span>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-300 sm:text-base md:mt-7">
                Descubre experiencias únicas cerca de ti y encuentra planes que realmente valen la pena.
              </p>
              <Link href={exploreHref} onFocus={() => carousel.current?.autoplay.stop()} className={`brand-button brand-button-motion brand-button-prominent mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 transition-all ${focusStyle}`}>
                Explorar eventos <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </SwiperSlide>
        <SwiperSlide className="!h-auto">
          <div className="relative h-full min-h-[440px] md:min-h-0">
            <div className="absolute inset-x-0 top-0 bottom-12">
              <Image
                src="/images/home-tributo-magnus-r-troy-1920x480.jpg"
                alt="Tributo especial a Magnus R Troy. Lil New, DJ Faricho y Lil Magic. Viernes 4 de diciembre."
                fill
                draggable={false}
                sizes={sizes}
                className="object-contain"
              />
            </div>
          </div>
        </SwiperSlide>
      </Swiper>

      <div role="group" aria-label="Diapositivas del banner" className="absolute right-4 bottom-2 z-10 flex gap-1 rounded-full bg-black/80 p-1 sm:right-5">
        {slideLabels.map((label, index) => (
          <button
            key={label}
            type="button"
            aria-label={`Mostrar ${label}`}
            aria-controls="home-banner-slides"
            aria-pressed={activeSlide === index}
            onClick={() => {
              carousel.current?.autoplay.stop();
              carousel.current?.slideTo(index);
            }}
            className={`grid h-8 w-9 cursor-pointer place-items-center rounded-full ${focusStyle}`}
          >
            <span className={`h-2 rounded-full ${activeSlide === index ? "w-5 bg-[var(--brand-accent)]" : "w-2 bg-neutral-400"}`} aria-hidden="true" />
          </button>
        ))}
        {!reduceMotion && (
          <button
            type="button"
            aria-label={isPlaying ? "Pausar avance automático" : "Reanudar avance automático"}
            onClick={() => {
              const autoplay = carousel.current?.autoplay;
              if (autoplay?.running) autoplay.stop();
              else autoplay?.start();
            }}
            className={`grid size-8 cursor-pointer place-items-center rounded-full text-white ${focusStyle}`}
          >
            {isPlaying ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
          </button>
        )}
      </div>
    </section>
  );
}
