"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import type { Swiper as SwiperInstance } from "swiper";
import { A11y, Autoplay, Parallax } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { getSafeRedirectPath } from "@/utils/getSafeRedirectPath";
import { HomeBanner } from "./HomeBanner";

interface PromotionalBanner {
  id: string;
  title: string;
  subtitle: string;
  buttonLabel: string;
  spanText: string;
  mobileImageUrl: string;
  tabletImageUrl: string;
  desktopImageUrl: string;
  eventUrl: string;
}

const carouselId = "home-banner-slides";
const arrowClass = "absolute top-1/2 z-10 size-11 -translate-y-1/2 rounded-full bg-black/40 text-white hover:bg-black/70";
const slideClass = "!flex !h-auto max-md:aspect-[9/16] md:min-h-[460px]";

function isSupportedImage(value: string) {
  if (getSafeRedirectPath(value, "") === value && value.startsWith("/")) return true;
  try {
    const url = new URL(value);
    return url.origin === "https://res.cloudinary.com" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isEventLink(value: string) {
  return getSafeRedirectPath(value, "") === value && /^\/p\/[^/?#\s]+(?:[?#]|$)/.test(value);
}

function BannerArtwork({ banner, parallax, active }: { banner: PromotionalBanner; parallax: boolean; active: boolean }) {
  return (
    <picture
      className={`absolute inset-0 -z-20 ${parallax ? "max-md:transform-none! md:-inset-x-[10%]" : ""}`}
      data-swiper-parallax={parallax ? "-8%" : undefined}
    >
      <source media="(min-width: 1024px)" srcSet={banner.desktopImageUrl} />
      <source media="(min-width: 768px)" srcSet={banner.tabletImageUrl} />
      {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary delivers the stored variants. */}
      <img
        src={banner.mobileImageUrl}
        alt=""
        loading={active ? "eager" : "lazy"}
        decoding="async"
        className="absolute size-full object-cover object-top md:object-center"
      />
    </picture>
  );
}

function EventPromotion({ banner, parallax, active }: { banner: PromotionalBanner; parallax: boolean; active: boolean }) {
  return (
    <article className="relative isolate flex w-full items-end overflow-hidden bg-neutral-950 md:items-center">
      <BannerArtwork banner={banner} parallax={parallax} active={active} />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-black via-black/65 to-transparent md:bg-linear-to-r md:from-black md:via-black/65" />
      <div className="w-full space-y-4 px-12 pb-[calc(var(--banner-controls-bottom)+3rem)] pt-8 text-center md:px-16 md:py-14 md:text-left">
        <div data-swiper-parallax={parallax ? "-24" : undefined}>
          <p className="text-sm font-semibold text-primary">{banner.spanText}</p>
          <h2 className="mt-2 max-w-2xl break-words text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-5xl">{banner.title}</h2>
        </div>
        <div data-swiper-parallax={parallax ? "-12" : undefined} className="space-y-5">
          <p className="mx-auto max-w-md break-words text-sm text-neutral-200 md:mx-0 md:text-base">{banner.subtitle}</p>
          <Button asChild size="lg" className="brand-button min-h-12 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <Link href={banner.eventUrl}>{banner.buttonLabel}<ArrowRight aria-hidden="true" className="size-4" /></Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

export function HomeBannerSlider({ exploreHref }: { exploreHref: string }) {
  const swiper = useRef<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const reduceMotion = useReducedMotion();
  const { data = [] } = useQuery({
    queryKey: ["home-banners"],
    queryFn: async ({ signal }) => (await eventApi.get<PromotionalBanner[]>("/events/home-banners", { signal })).data,
    retry: false,
  });
  const promos = data.filter(banner => isEventLink(banner.eventUrl) &&
    [banner.mobileImageUrl, banner.tabletImageUrl, banner.desktopImageUrl].every(isSupportedImage));
  const labels = ["Inicio", ...promos.map(banner => banner.title)];
  const parallax = !reduceMotion;

  if (!promos.length) return <HomeBanner exploreHref={exploreHref} />;

  return (
    <section aria-label="Banner principal" className="@container relative isolate overflow-hidden bg-neutral-950 [--banner-controls-bottom:max(var(--banner-min-inset,3.5rem),calc(177.78cqw-100svh+6rem))] [@media(min-height:850px)]:[--banner-min-inset:1.75rem] md:[--banner-controls-bottom:0.5rem]">
      <Swiper
        modules={[A11y, Autoplay, Parallax]}
        autoplay={reduceMotion ? false : { delay: 5000, disableOnInteraction: true, pauseOnMouseEnter: true }}
        a11y={{ id: carouselId, itemRoleDescriptionMessage: "Diapositiva", slideLabelMessage: "{{index}} de {{slidesLength}}" }}
        parallax={parallax}
        speed={reduceMotion ? 0 : 600}
        onSwiper={instance => {
          swiper.current = instance;
          setActiveIndex(instance.activeIndex);
          setIsPlaying(instance.autoplay.running);
        }}
        onAutoplayStart={() => setIsPlaying(true)}
        onAutoplayStop={() => setIsPlaying(false)}
        onSlideChange={instance => setActiveIndex(instance.activeIndex)}
      >
        <SwiperSlide className={slideClass}>
          <div inert={activeIndex !== 0} className="flex w-full">
            <HomeBanner exploreHref={exploreHref} inCarousel />
          </div>
        </SwiperSlide>
        {promos.map((banner, index) => (
          <SwiperSlide key={banner.id} className={slideClass}>
            <div inert={activeIndex !== index + 1} className="flex w-full">
              <EventPromotion banner={banner} parallax={parallax} active={activeIndex === index + 1} />
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
      <Button type="button" size="icon" variant="ghost" aria-label="Banner anterior" aria-controls={carouselId} disabled={activeIndex === 0} onClick={() => swiper.current?.slidePrev()} className={`${arrowClass} left-1 md:left-3`}>
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button type="button" size="icon" variant="ghost" aria-label="Banner siguiente" aria-controls={carouselId} disabled={activeIndex === promos.length} onClick={() => swiper.current?.slideNext()} className={`${arrowClass} right-1 md:right-3`}>
        <ChevronRight aria-hidden="true" />
      </Button>
      <div className="pointer-events-none absolute inset-x-12 bottom-(--banner-controls-bottom) z-10 flex justify-center">
        <div className="pointer-events-auto flex max-w-full items-center overflow-x-auto rounded-full bg-black/50" role="group" aria-label="Elegir banner">
          {labels.map((label, index) => (
            <Button
              key={index ? promos[index - 1].id : "initial-banner"}
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 rounded-full"
              aria-label={`Mostrar banner ${index + 1}: ${label}`}
              aria-controls={carouselId}
              aria-current={activeIndex === index ? "true" : undefined}
              onClick={() => swiper.current?.slideTo(index)}
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${activeIndex === index ? "bg-primary" : "bg-neutral-500"}`} />
            </Button>
          ))}
        </div>
      </div>
      {!reduceMotion && (
        <Button type="button" size="icon" variant="ghost" aria-label={isPlaying ? "Pausar rotación de banners" : "Reanudar rotación de banners"}
          aria-controls={carouselId} className="absolute bottom-(--banner-controls-bottom) right-2 z-10 size-8 rounded-full bg-black/50 text-white hover:bg-black/70"
          onClick={() => {
            const autoplay = swiper.current?.autoplay;
            if (autoplay?.running) autoplay.stop();
            else autoplay?.start();
          }}>
          {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
      )}
    </section>
  );
}
