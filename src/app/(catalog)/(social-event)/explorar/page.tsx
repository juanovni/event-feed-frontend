"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CalendarDays, MapPin, Search } from "lucide-react";
import { trackCatalogEvent } from "@/components/analytics/clarity-consent";
import { EventGridItem } from "@/components/events/event-grid/EventGridItem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEvents } from "@/hooks/event/useEvent";
import type { Event } from "@/interfaces/event.interface";
import { useAuthStore } from "@/store/auth/authStore";
import { formatEventPlace } from "@/utils/event-location";

const eventDate = new Intl.DateTimeFormat("es-EC", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Guayaquil",
});

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-EC");
}

function ExploreCard({ event, selected, onSelect }: { event: Event; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-controls="explore-event-detail"
      className={`flex h-full w-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border bg-neutral-950 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] ${
        selected ? "border-[var(--brand-accent)]" : "border-neutral-800 hover:border-neutral-500"
      }`}
    >
      <span className="relative grid aspect-[4/5] w-full place-items-center overflow-hidden bg-neutral-900">
        {event.mediaType === "image" && event.mediaUrl ? (
          <Image src={event.mediaUrl} alt="" fill unoptimized className="object-cover" />
        ) : (
          <CalendarDays className="size-8 text-neutral-500" aria-hidden="true" />
        )}
      </span>
      <span className="flex flex-1 flex-col items-start gap-2 px-3 py-3 sm:px-4">
        {event.category && <Badge variant="outline" className="max-w-full truncate">{event.category}</Badge>}
        <span className="line-clamp-2 text-sm font-bold leading-snug text-white sm:text-base">{event.title}</span>
        <span className="mt-auto flex items-start gap-1.5 text-xs text-neutral-300">
          <CalendarDays className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {eventDate.format(new Date(event.eventDate))}
        </span>
        <span className="flex items-start gap-1.5 text-xs text-neutral-300">
          <MapPin className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">{formatEventPlace(event)}</span>
        </span>
      </span>
    </button>
  );
}

export default function ExplorePage() {
  const { data, isLoading, isError, refetch } = useEvents();
  const events: Event[] | undefined = data;
  const signedIn = useAuthStore(state => Boolean(state.user));
  const [category, setCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const detailPanel = useRef<HTMLElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);

  const categories = useMemo(() => {
    const names = new Set(events?.flatMap(event => event.category ? [event.category] : []));
    return [...names].sort((a, b) => a.localeCompare(b, "es-EC"));
  }, [events]);

  const filtered = useMemo(() => {
    const query = normalizeSearch(search.trim());
    return events?.filter(event => (
      (!category || event.category === category) &&
      (!query || [event.title, event.city, event.venue, event.location, event.user.name, event.user.username]
        .some(value => value && normalizeSearch(value).includes(query)))
    )) ?? [];
  }, [events, category, search]);

  const selectedEvent = events?.find(event => event.id === selectedId) ?? events?.[0];
  const hasFilters = Boolean(category || search.trim());

  function selectEvent(id: string) {
    trackCatalogEvent("catalog_event_selected");
    setSelectedId(id);
    if (!window.matchMedia("(min-width: 64rem)").matches) {
      detailPanel.current?.focus({ preventScroll: true });
      detailPanel.current?.scrollIntoView({ block: "start" });
    }
  }

  function resetFilters() {
    setSearch("");
    setCategory(null);
  }

  return (
    <div className="w-full space-y-6 px-2 pb-12 pt-14 md:px-0 md:pt-0">
      <header className="space-y-3">
        <h1 className="text-2xl font-bold md:text-3xl">Busca tus eventos</h1>
        <label htmlFor="explore-search" className="sr-only">Buscar eventos por nombre, organizador, ciudad o lugar</label>
        <div className="relative w-full">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            id="explore-search"
            type="search"
            placeholder="Busca por evento, organizador o lugar"
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="pl-9 focus-visible:ring-[var(--brand-accent)]"
          />
        </div>
        <div role="group" aria-label="Filtrar por categoría" className="flex flex-wrap gap-2">
          {[null, ...categories].map(name => (
            <Button
              key={name ?? ""}
              type="button"
              variant={category === name ? "default" : "outline"}
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
              className={`min-h-10 rounded-full focus-visible:ring-[var(--brand-accent)] ${
                category === name
                  ? "brand-button"
                  : "border-neutral-700 bg-black text-neutral-200 hover:border-neutral-400"
              }`}
            >
              {name ?? "Todas"}
            </Button>
          ))}
        </div>
      </header>

      <section aria-labelledby="explore-results">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="explore-results" ref={listHeading} tabIndex={-1} className="scroll-mt-16 text-2xl font-bold tracking-tight sm:text-3xl">Eventos</h2>
            {!isLoading && !isError && (
              <p role="status" className="text-sm text-neutral-400">{filtered.length} {filtered.length === 1 ? "resultado" : "resultados"}</p>
            )}
          </div>
          {signedIn && <Link href="/followers" className="text-sm font-semibold text-[var(--brand-accent)] hover:underline">Siguiendo</Link>}
        </div>

        {isLoading ? (
          <p role="status" className="rounded-2xl border border-neutral-800 p-5 text-neutral-300">Cargando eventos…</p>
        ) : isError ? (
          <div className="space-y-3 rounded-2xl border border-neutral-800 p-5">
            <p role="alert">No se pudieron cargar los eventos.</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>Reintentar</Button>
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] 2xl:gap-7">
            {filtered.length ? (
              <ul className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-3">
                {filtered.map(event => (
                  <li key={event.id} className="min-w-0">
                    <ExploreCard event={event} selected={selectedEvent?.id === event.id} onSelect={() => selectEvent(event.id)} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-950 p-5 text-neutral-300">
                <p>{hasFilters ? "No encontramos eventos con esos filtros." : "Todavía no hay eventos para mostrar."}</p>
                {hasFilters && (
                  <button type="button" onClick={resetFilters} className="cursor-pointer font-semibold text-[var(--brand-accent)] hover:underline">
                    Limpiar filtros
                  </button>
                )}
              </div>
            )}

            {selectedEvent && (
              <aside id="explore-event-detail" ref={detailPanel} tabIndex={-1} aria-label={selectedEvent.title} className="min-w-0 scroll-mt-16 lg:sticky lg:top-6">
                <button type="button" onClick={() => {
                  listHeading.current?.focus({ preventScroll: true });
                  listHeading.current?.scrollIntoView({ block: "start" });
                }} className="mb-3 inline-flex items-center gap-1 text-sm text-[var(--brand-accent)] lg:hidden">
                  <ArrowLeft className="size-4" aria-hidden="true" /> Resultados
                </button>
                <div key={selectedEvent.id} className="brand-scrollbar rounded-2xl lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
                  <EventGridItem event={selectedEvent} variant="preview" />
                </div>
              </aside>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
