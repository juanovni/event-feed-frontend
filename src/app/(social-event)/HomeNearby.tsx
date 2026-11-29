"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, LocateFixed, MapPin } from "lucide-react";
import type { MapMarkerEvent, MapPosition } from "./nearby/NearbyMap";

const mapHeight = "h-[360px] md:h-[500px]";
const NearbyMap = dynamic(() => import("./nearby/NearbyMap"), {
  ssr: false,
  loading: () => <div className={`${mapHeight} animate-pulse bg-neutral-950`} role="status" aria-label="Cargando mapa" />,
});

interface HomeNearbyProps {
  events: MapMarkerEvent[];
  nearbyHref: string;
  signedIn: boolean;
}

export function HomeNearby({ events, nearbyHref, signedIn }: HomeNearbyProps) {
  const [position, setPosition] = useState<MapPosition | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");

  const locate = () => {
    if (!navigator.geolocation) {
      setLocationError("Tu navegador no permite consultar la ubicación.");
      return;
    }

    setLocationError("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ lat: coords.latitude, lng: coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationError("No pudimos obtener tu ubicación. Puedes explorar el mapa manualmente.");
        setLocating(false);
      },
      { timeout: 10000 },
    );
  };

  return (
    <section aria-labelledby="nearby-heading" className="space-y-5 px-4 md:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="nearby-heading" className="flex items-center gap-2 text-3xl font-bold tracking-tight sm:text-4xl">
            <MapPin className="size-6 shrink-0 text-[var(--brand-accent)]" aria-hidden="true" />
            Cerca de ti
          </h2>
          <p className="mt-2 text-sm text-neutral-300">
            {signedIn ? "Explora los próximos eventos en el mapa." : "Inicia sesión para ver los eventos en el mapa."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-neutral-600 px-5 text-sm font-semibold hover:border-[var(--brand-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] disabled:opacity-60"
          >
            <LocateFixed className="size-4" aria-hidden="true" />
            {locating ? "Buscando ubicación…" : "Mi ubicación"}
          </button>
          <Link
            href={nearbyHref}
            className="brand-button brand-button-motion brand-button-prominent inline-flex min-h-12 items-center gap-2 rounded-full px-5 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]"
          >
            Abrir mapa <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      {locationError && <p className="text-sm text-neutral-300" role="alert">{locationError}</p>}
      <div className="isolate overflow-hidden rounded-[1.75rem] border border-neutral-800">
        <NearbyMap events={events} position={position} scrollWheelZoom={false} className={mapHeight} />
      </div>
    </section>
  );
}
