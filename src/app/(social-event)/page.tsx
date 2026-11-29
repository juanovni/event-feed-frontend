"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { geistSans } from "@/config/fonts";
import { useEvents } from "@/hooks/event/useEvent";
import type { Event } from "@/interfaces";
import { useAuthStore } from "@/store";
import { HomeNearby } from "./HomeNearby";
import { UpcomingEventsCarousel } from "./UpcomingEventsCarousel";

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-accent)]";

export default function HomePage() {
  const signedIn = useAuthStore(state => Boolean(state.user));
  const { data, isLoading, isError } = useEvents(undefined, signedIn);
  const now = Date.now();
  const upcoming = ((signedIn ? data ?? [] : []) as Event[])
    .filter((event): event is Event & { slug: string } => Boolean(event.slug) && new Date(event.eventDate).getTime() > now)
    .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
  const mapEvents = upcoming.flatMap(event => {
    const { lat, log, slug } = event;
    if (!slug || typeof lat !== "number" || typeof log !== "number"
        || !Number.isFinite(lat) || !Number.isFinite(log)
        || Math.abs(lat) > 90 || Math.abs(log) > 180) return [];
    return [{ id: event.id, title: event.title, user: event.user, slug, latitude: lat, longitude: log }];
  });

  const exploreHref = signedIn ? "/explorar" : "/auth/login?redirect=%2Fexplorar";
  const nearbyHref = signedIn ? "/nearby" : "/auth/login?redirect=%2Fnearby";

  return (
    <div className={`space-y-16 pb-16 md:space-y-24 ${geistSans.className}`}>
      {!signedIn && (
        <header className="mx-auto flex max-w-screen-2xl items-center justify-between gap-4 px-4 pt-3 sm:px-8">
          <Link href="/" aria-label="TheNextTicket, inicio" className={`min-w-0 rounded ${focusStyle}`}>
            <Image src="/images/logo/thenextticket-login.png" width={1693} height={227} alt="TheNextTicket" className="h-auto w-36 sm:w-56" />
          </Link>
          <Link href="/auth/login" className={`rounded-full border border-neutral-700 px-4 py-2 text-sm whitespace-nowrap ${focusStyle}`}>
            Iniciar sesión
          </Link>
        </header>
      )}

      <section aria-labelledby="home-heading" className={`relative isolate flex flex-col overflow-hidden rounded-[1.75rem] bg-[#080808] min-h-[440px] md:h-[460px] md:min-h-0 md:justify-center ${signedIn ? "" : "!mt-5"}`}>
        <div className="relative h-48 sm:h-52 md:absolute md:inset-0 md:-z-10 md:h-full">
          <Image
            src="/images/home-concert-banner.png"
            alt=""
            fill
            priority
            sizes={signedIn ? "(min-width: 768px) calc(100vw - 16rem), 100vw" : "100vw"}
            className="object-cover object-right"
          />
          <div className="absolute inset-0 bg-linear-to-t from-[#080808] via-transparent to-transparent md:bg-linear-to-r md:from-[#080808] md:via-[#080808]/80 md:to-transparent" />
        </div>

        <div className="relative -mt-9 w-full px-5 pb-10 md:mt-0 md:px-6 md:py-8">
          <h1 id="home-heading" className="text-[clamp(2.25rem,5.5vw,4.75rem)] leading-[1.01] font-bold tracking-[-0.065em] text-white">
            <span className="block">Sal de lo típico.</span>
            <span className="block">Encuentra lo que</span>
            <span className="block text-[var(--brand-accent)]">te mueve.</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-300 sm:text-base md:mt-7">
            Descubre experiencias únicas cerca de ti y encuentra planes que realmente valen la pena.
          </p>
          <Link
            href={exploreHref}
            className={`brand-button brand-button-motion brand-button-prominent mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 transition-all ${focusStyle}`}
          >
            Explorar eventos <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <UpcomingEventsCarousel
        events={upcoming}
        exploreHref={exploreHref}
        emptyMessage={!signedIn ? "Inicia sesión para ver los próximos eventos." : isLoading ? "Cargando eventos…" : isError ? "No se pudieron cargar los eventos." : "Todavía no hay próximos eventos para mostrar."}
      />

      <HomeNearby events={mapEvents} nearbyHref={nearbyHref} signedIn={signedIn} />
    </div>
  );
}
