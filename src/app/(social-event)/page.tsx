"use client";

import Image from "next/image";
import Link from "next/link";
import { geistSans } from "@/config/fonts";
import { useEvents } from "@/hooks/event/useEvent";
import type { Event } from "@/interfaces";
import { useAuthStore } from "@/store";
import { HomeBanner } from "./HomeBanner";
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

      <HomeBanner exploreHref={exploreHref} signedIn={signedIn} />

      <UpcomingEventsCarousel
        events={upcoming}
        exploreHref={exploreHref}
        emptyMessage={!signedIn ? "Inicia sesión para ver los próximos eventos." : isLoading ? "Cargando eventos…" : isError ? "No se pudieron cargar los eventos." : "Todavía no hay próximos eventos para mostrar."}
      />

      <HomeNearby events={mapEvents} nearbyHref={nearbyHref} signedIn={signedIn} />
    </div>
  );
}
