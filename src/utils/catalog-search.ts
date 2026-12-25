import type { Event } from "@/interfaces/event.interface";

export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-EC");
}

export function matchesCatalogSearch(event: Event, query: string) {
  return !query || [event.title, event.city, event.venue, event.location, event.user.name, event.user.username]
    .some(value => value && normalizeSearch(value).includes(query));
}

export const eventDate = new Intl.DateTimeFormat("es-EC", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Guayaquil",
});
