import Link from "next/link";
import { trackCatalogEvent } from "@/components/analytics/clarity-consent";
import { CalendarDays, MapPin } from "lucide-react";
import { InterestedButton } from "@/components/events/components/interested-button/InterestedButton";
import { Badge } from "@/components/ui/badge";
import type { Event } from "@/interfaces";
import { formatEventPlace } from "@/utils/event-location";

const dateFormat = new Intl.DateTimeFormat("es-EC", {
  day: "2-digit",
  month: "short",
  timeZone: "America/Guayaquil",
});

interface UpcomingEventCardProps {
  event: Event & { slug: string };
}

export function UpcomingEventCard({ event }: UpcomingEventCardProps) {
  const date = new Date(event.eventDate);
  const dateParts = dateFormat.formatToParts(date);
  const day = dateParts.find(part => part.type === "day")?.value;
  const month = dateParts.find(part => part.type === "month")?.value.replace(/\.$/, "");

  return (
    <article className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 transition-colors hover:border-[var(--brand-accent)]">
      <Link
        href={`/p/${encodeURIComponent(event.slug)}`}
        onClick={() => trackCatalogEvent("catalog_event_opened")}
        className="block h-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-accent)]"
      >
        <div className="relative grid aspect-square place-items-center overflow-hidden bg-neutral-900">
          {event.mediaType === "image" && event.mediaUrl ? (
            // The event feed may include images from user-provided domains.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.mediaUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:scale-105" />
          ) : (
            <CalendarDays className="size-10 text-neutral-500" aria-hidden="true" />
          )}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-4">
          <div className="min-w-0 space-y-2">
            {event.category && <Badge variant="outline" className="max-w-full truncate">{event.category}</Badge>}
            <h3 className="text-lg leading-tight font-bold text-white">{event.title}</h3>
            <p className="flex items-start gap-1.5 text-sm text-neutral-400">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="line-clamp-2">{formatEventPlace(event)}</span>
            </p>
          </div>
          <time dateTime={date.toISOString()} className="flex min-w-18 flex-col items-center rounded-xl border border-neutral-800 bg-black px-2 py-2 uppercase">
            <span className="text-[10px] font-bold tracking-wide text-neutral-300">Próxima</span>
            <span className="text-2xl leading-tight font-bold tabular-nums text-white">{day}</span>
            <span className="text-xs font-bold text-[var(--brand-accent)]">{month}</span>
          </time>
        </div>
      </Link>
      <InterestedButton
        event={event}
        iconOnly
        className="absolute top-3 right-3"
      />
    </article>
  );
}
