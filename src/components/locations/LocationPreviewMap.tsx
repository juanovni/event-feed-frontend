"use client";

import { CircleMarker, MapContainer } from "react-leaflet";
import { MapTiles } from "./MapTiles";
import styles from "./MapTheme.module.css";

interface LocationPreviewMapProps {
  latitude: number;
  longitude: number;
}

export default function LocationPreviewMap({ latitude, longitude }: LocationPreviewMapProps) {
  return (
    <MapContainer
      center={[latitude, longitude]}
      zoom={14}
      zoomControl={false}
      scrollWheelZoom={false}
      className={`h-full w-full ${styles.map}`}
      aria-label="Mapa de ubicación del evento"
    >
      <MapTiles />
      <CircleMarker
        center={[latitude, longitude]}
        radius={8}
        pathOptions={{ color: "var(--brand-accent)", fillColor: "#101010", fillOpacity: 1, weight: 3 }}
        interactive={false}
      />
    </MapContainer>
  );
}
