import Image from "next/image";
import Link from "next/link";
import pastEvents from "@/data/past-events.json";
import { MapPin } from "lucide-react";
import { HomeEventsCarousel } from "./HomeEventsCarousel";

export function PastEvents() {
  return (
    <HomeEventsCarousel
      id="past-event-slides"
      title="Eventos pasados"
      slides={pastEvents.map(({ title, city, day, month, image, slug }) => ({
        key: image,
        card: (
          <article className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 transition-colors hover:border-[var(--brand-accent)]">
            <Link href={`/p/${slug}`} className="block h-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-accent)]">
              <div className="relative aspect-square overflow-hidden bg-neutral-900">
                <Image
                  src={`/images/past-events/${image}.jpg`}
                  alt=""
                  fill
                  sizes="(min-width: 1440px) 25vw, (min-width: 1155px) 33vw, (min-width: 875px) 50vw, 85vw"
                  className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:scale-105"
                />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-4">
                <div className="min-w-0 space-y-2">
                  <h3 className="text-lg leading-tight font-bold text-white">{title}</h3>
                  <p className="flex items-start gap-1.5 text-sm text-neutral-400">
                    <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{city}</span>
                  </p>
                </div>
                <div className="flex min-w-18 flex-col items-center rounded-xl border border-neutral-800 bg-black px-2 py-2 uppercase">
                  <span className="text-[10px] font-bold tracking-wide text-neutral-300">Pasado</span>
                  <span className="text-2xl leading-tight font-bold tabular-nums text-white">{day}</span>
                  <span className="text-xs font-bold text-[var(--brand-accent)]">{month}</span>
                </div>
              </div>
            </Link>
          </article>
        ),
      }))}
    />
  );
}
