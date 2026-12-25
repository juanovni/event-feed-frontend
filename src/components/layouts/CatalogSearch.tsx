"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Search } from "lucide-react";
import { trackCatalogEvent } from "@/components/analytics/clarity-consent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEvents } from "@/hooks/event/useEvent";
import type { Event } from "@/interfaces/event.interface";
import { eventDate, matchesCatalogSearch, normalizeSearch } from "@/utils/catalog-search";
import { formatEventPlace } from "@/utils/event-location";

const listId = "catalog-suggestions";

export function CatalogSearch() {
  const router = useRouter();
  const exploring = usePathname() === "/explorar";
  const params = useSearchParams();
  const query = exploring ? params.get("q") ?? "" : "";
  const [expanded, setExpanded] = useState(false);
  const [value, setValue] = useState(query);
  useEffect(() => setValue(query), [query]);

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [active, setActive] = useState(-1);
  const term = normalizeSearch(value.trim());
  const open = showSuggestions && !!term;
  const catalog = useEvents(undefined, open);
  const events: Event[] | undefined = catalog.data;
  const suggestions = useMemo(() => {
    if (!open || !events) return [];
    const matches = events.filter(event => event.slug && matchesCatalogSearch(event, term));
    const rank = (event: Event) => {
      const title = normalizeSearch(event.title);
      return title.startsWith(term) ? 0 : title.includes(term) ? 1 : 2;
    };
    return matches.sort((a, b) => rank(a) - rank(b)).slice(0, 5);
  }, [events, open, term]);
  const selectedId = suggestions[active] ? listId + "-" + active : undefined;

  useEffect(() => {
    if (selectedId) document.getElementById(selectedId)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  function closeSuggestions() {
    setShowSuggestions(false);
    setActive(-1);
  }

  function collapse(form: HTMLFormElement) {
    closeSuggestions();
    setExpanded(false);
    if (document.activeElement instanceof HTMLElement && form.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }

  function destination(text: string) {
    const next = new URLSearchParams(exploring ? params.toString() : "");
    if (text) next.set("q", text);
    else next.delete("q");
    return next.size ? "/explorar?" + next : "/explorar";
  }

  return (
    <form role="search" aria-label="Catálogo de eventos" data-catalog-expanded={expanded}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          closeSuggestions();
          setExpanded(false);
        }
      }}
      onKeyDown={event => {
        if ((expanded || open) && event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          collapse(event.currentTarget);
        }
      }}
      className="relative flex h-11 min-w-0 max-w-xl flex-1 items-center gap-1 rounded-full border border-neutral-800 bg-neutral-950 p-1 pl-3 focus-within:border-[var(--brand-accent)] sm:h-12 sm:gap-3 sm:pl-11 lg:pl-4"
      onSubmit={event => {
        event.preventDefault();
        if (expanded) collapse(event.currentTarget);
        else closeSuggestions();
        const text = value.trim();
        setValue(text);
        if (exploring) {
          window.history.replaceState(null, "", destination(text));
          window.scrollTo(0, 0);
        } else router.push(destination(text));
      }}>
      {expanded && (
        <Button type="button" variant="ghost" size="icon" aria-label="Cerrar búsqueda"
          className="absolute left-1 size-9 rounded-full motion-safe:animate-in motion-safe:fade-in lg:hidden"
          onMouseDown={event => event.preventDefault()}
          onClick={event => collapse(event.currentTarget.form!)}>
          <ArrowLeft aria-hidden className="size-5" />
        </Button>
      )}
      <Search aria-hidden className={`absolute left-4 hidden size-4 shrink-0 text-neutral-300 lg:static ${expanded ? "lg:block" : "sm:block"}`} />
      <div className="relative min-w-0 flex-1">
        {!value && (
          <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center text-neutral-400 md:text-sm">
            Buscar<span className="hidden min-[390px]:inline">&nbsp;eventos</span><span className="hidden sm:inline">, organizadores o lugares</span>
          </span>
        )}
        <Input type="search" id="explore-search" aria-label="Buscar eventos por nombre, organizador, ciudad o lugar"
          role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
          aria-controls={open ? listId : undefined} aria-activedescendant={selectedId}
          onFocus={() => {
            setExpanded(window.matchMedia("(width < 64rem)").matches);
            setShowSuggestions(true);
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || !open) return;
            if (event.key === "Enter" && selectedId) {
              event.preventDefault();
              document.getElementById(selectedId)?.click();
            } else if (suggestions.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              const last = suggestions.length - 1;
              setActive(event.key === "ArrowDown" ? (active >= last ? 0 : active + 1) : (active <= 0 ? last : active - 1));
            }
          }}
          enterKeyHint="search" value={value}
          onChange={event => {
            const text = event.target.value;
            setActive(-1);
            setShowSuggestions(true);
            setValue(text);
            if (exploring) window.history.replaceState(null, "", destination(text));
          }}
          className="border-0 bg-transparent px-0 shadow-none placeholder:text-neutral-400 focus-visible:ring-0 dark:bg-transparent" />
      </div>
      <Button type="submit" onMouseDown={event => { if (expanded) event.preventDefault(); }} size="icon" aria-label="Buscar en Explorar" className="brand-button brand-button-motion size-9 shrink-0 rounded-full sm:size-10">
        <ArrowRight aria-hidden className="size-5" />
      </Button>
      {open && (
        <div data-clarity-mask="true" className="absolute inset-x-0 top-full z-10 mt-3 rounded-2xl border border-neutral-800 bg-neutral-950 p-2 shadow-2xl motion-safe:animate-in motion-safe:fade-in">
          <p role="status" className="px-3 py-2 text-xs font-semibold text-neutral-400">
            {suggestions.length ? "Eventos sugeridos" : catalog.isPending ? "Buscando eventos…"
              : catalog.isError ? "No pudimos cargar las sugerencias. Prueba en Explorar."
              : "No encontramos eventos. Prueba con otro nombre o ciudad."}
          </p>
          <div id={listId} role="listbox" aria-label="Eventos sugeridos" className="brand-scrollbar max-h-[min(22rem,42dvh)] overflow-y-auto overscroll-contain">
            {suggestions.map((event, index) => (
              <Link key={event.id} id={listId + "-" + index} href={`/p/${encodeURIComponent(event.slug!)}`}
                prefetch={false} role="option" tabIndex={-1} aria-selected={index === active}
                onMouseDown={e => e.preventDefault()}
                onClick={() => {
                  trackCatalogEvent("catalog_event_opened");
                  closeSuggestions();
                }}
                className="group flex items-center gap-3 rounded-xl p-2 hover:bg-neutral-900 aria-selected:bg-neutral-900 aria-selected:text-[var(--brand-accent)]">
                <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-neutral-800">
                  {event.mediaType === "image" && event.mediaUrl
                    ? <Image src={event.mediaUrl} alt="" fill unoptimized className="object-cover" />
                    : <CalendarDays aria-hidden className="size-5 text-neutral-400" />}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm">{event.title}</strong>
                  <span className="block truncate text-xs text-neutral-400">
                    {[eventDate.format(new Date(event.eventDate)), formatEventPlace(event)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ArrowUpRight aria-hidden className="size-4 shrink-0 text-neutral-400 group-hover:text-[var(--brand-accent)]" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
