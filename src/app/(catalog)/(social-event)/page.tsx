"use client";

import { geistSans } from "@/config/fonts";
import { useEvents } from "@/hooks/event/useEvent";
import type { Event } from "@/interfaces";
import { HomeBannerSlider } from "./HomeBannerSlider";
import { HomeNearby } from "./HomeNearby";
import { PastEvents } from "./PastEvents";
import { UpcomingEventsCarousel } from "./UpcomingEventsCarousel";

export default function HomePage() {
  const { data, isLoading, isError } = useEvents();
  const now = Date.now();
  const upcoming = ((data ?? []) as Event[])
    .filter((event): event is Event & { slug: string } => Boolean(event.slug) && new Date(event.eventDate).getTime() > now)
    .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
  const mapEvents = upcoming.flatMap(event => {
    const { lat, log, slug } = event;
    if (!slug || typeof lat !== "number" || typeof log !== "number"
        || !Number.isFinite(lat) || !Number.isFinite(log)
        || Math.abs(lat) > 90 || Math.abs(log) > 180 || (lat === 0 && log === 0)) return [];
    return [{ id: event.id, title: event.title, user: event.user, slug, latitude: lat, longitude: log }];
  });

  const exploreHref = "/explorar";
  const nearbyHref = "/nearby";

  return (
    <div className={`space-y-16 pb-16 md:space-y-24 ${geistSans.className}`}>
      <HomeBannerSlider exploreHref={exploreHref} />

      <UpcomingEventsCarousel
        events={upcoming}
        exploreHref={exploreHref}
        emptyMessage={isLoading ? "Cargando eventos…" : isError ? "No se pudieron cargar los eventos." : "Todavía no hay próximos eventos para mostrar."}
      />

      <HomeNearby events={mapEvents} nearbyHref={nearbyHref} />

      <PastEvents />
    </div>
  );
}
