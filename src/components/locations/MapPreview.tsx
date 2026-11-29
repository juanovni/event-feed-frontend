"use client";

import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

const LocationPreviewMap = dynamic(() => import("./LocationPreviewMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-neutral-950" role="status" aria-label="Cargando mapa" />,
});

interface MapPreviewProps {
  latitude: string;
  longitude: string;
  locationName: string;
}

export function MapPreview({ latitude, longitude, locationName }: MapPreviewProps) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!latitude.trim() || !longitude.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)
      || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }

  return (
    <div className="w-full min-w-0 space-y-2">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 text-[var(--brand-accent)]" />
        <p className="text-sm font-medium">Vista previa de ubicación</p>
      </div>
      <div className="isolate h-48 w-full overflow-hidden rounded-md border border-gray-200 shadow-sm">
        <LocationPreviewMap key={`${lat},${lng}`} latitude={lat} longitude={lng} />
      </div>
      <p className="text-xs text-gray-600 break-words">{locationName}</p>
    </div>
  );
}
