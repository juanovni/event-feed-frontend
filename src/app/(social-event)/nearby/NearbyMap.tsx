"use client";
import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import Link from "next/link";
import { CircleMarker, MapContainer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import { MapTiles } from "@/components/locations/MapTiles";
import styles from "@/components/locations/MapTheme.module.css";
import type { Bounds } from "./page";

export type MapPosition = { lat: number; lng: number };
export type MapMarkerEvent = {
  id: string;
  slug: string;
  title: string;
  latitude: number;
  longitude: number;
  user: { avatar?: string | null };
};

interface NearbyMapProps {
  events: MapMarkerEvent[];
  position: MapPosition | null;
  selected?: string | null;
  focusId?: string | null;
  onFocusHandled?: () => void;
  onSelect?: (id: string) => void;
  onBoundsChange?: (bounds: Bounds) => void;
  visible?: boolean;
  scrollWheelZoom?: boolean;
  className?: string;
}
function Controls({ position, events, focusId, onFocusHandled, onBoundsChange, onZoom, visible }: NearbyMapProps & { onZoom: (zoom: number) => void }) {
  const map = useMap();

  const report = () => {
    onZoom(map.getZoom());
    if (!onBoundsChange) return;
    const bounds = map.getBounds();
    const west = bounds.getWest();
    const east = bounds.getEast();
    const coversWorld = east - west >= 360;
    onBoundsChange({
      south: Math.max(-90, bounds.getSouth()),
      north: Math.min(90, bounds.getNorth()),
      west: coversWorld ? -180 : L.Util.wrapNum(west, [-180, 180], true),
      east: coversWorld ? 180 : L.Util.wrapNum(east, [-180, 180], true),
    });
  };
  useMapEvents({ moveend: report, zoomend: report });
  useEffect(() => { report(); }, [map]);
  useEffect(() => { if (position) map.setView([position.lat, position.lng], 13); }, [map, position]);
  useEffect(() => { if (visible) { map.invalidateSize(); report(); } }, [map, visible]);
  useEffect(() => {
    const event = events.find(item => item.id === focusId);
    if (event) {
      map.setView([event.latitude, event.longitude], Math.max(map.getZoom(), 14));
      onFocusHandled?.();
    }
  }, [focusId, events, map, onFocusHandled]);
  return null;
}

export default function NearbyMap({
  events, position, selected, focusId, onFocusHandled, onSelect, onBoundsChange,
  visible = true, scrollWheelZoom = true, className = "h-[500px] md:h-[600px]",
}: NearbyMapProps) {
  const [zoom, setZoom] = useState(7);
  const groups = useMemo(() => { const result = new Map<string, MapMarkerEvent[]>(); for (const event of events) { const point = L.CRS.EPSG3857.latLngToPoint(L.latLng(event.latitude, event.longitude), zoom); const key = zoom >= 17 ? `${event.latitude.toFixed(5)},${event.longitude.toFixed(5)}` : `${Math.floor(point.x / 70)},${Math.floor(point.y / 70)}`; const group = result.get(key) ?? []; group.push(event); result.set(key, group); } return [...result.values()]; }, [events, zoom]);
  return <MapContainer center={[-1.8, -78.5]} zoom={7} scrollWheelZoom={scrollWheelZoom} zoomControl={false} className={`w-full ${className} ${styles.map}`} aria-label="Mapa de eventos">
    <MapTiles />
    <Controls position={position} events={events} focusId={focusId} onFocusHandled={onFocusHandled} onBoundsChange={onBoundsChange} onZoom={setZoom} visible={visible} />
    {position && <CircleMarker center={[position.lat, position.lng]} radius={7} pathOptions={{ color: "var(--brand-accent)", fillColor: "#101010", fillOpacity: 1, weight: 2 }}><Popup>Tu ubicación aproximada</Popup></CircleMarker>}
    {groups.map(group => {
      const event = group[0];
      const isSelected = group.some(item => item.id === selected);
      const marker = document.createElement("div");
      marker.className = `flex h-11 w-11 items-center justify-center rounded-full border-2 p-0.5 font-bold shadow-md ${styles.marker}`;
      if (isSelected) marker.classList.add(styles.selectedMarker);

      if (group.length === 1 && event.user.avatar) {
        const image = document.createElement("img");
        image.src = event.user.avatar;
        image.alt = "";
        image.className = "h-full w-full rounded-full object-cover";
        image.onerror = () => { marker.textContent = "1"; };
        marker.append(image);
      } else {
        marker.textContent = String(group.length);
      }

      const icon = L.divIcon({ html: marker, className: "", iconSize: [44, 44], iconAnchor: [22, 22] });
      return (
        <Marker
          key={group.map(item => item.id).join(":")}
          position={[event.latitude, event.longitude]}
          icon={icon}
          eventHandlers={onSelect ? { click: () => onSelect(event.id) } : undefined}
        >
          <Popup>
            <div className="space-y-2">
              {group.map(item => onSelect ? (
                <button key={item.id} type="button" className="block text-left font-medium underline" onClick={() => onSelect(item.id)}>
                  {item.title}
                </button>
              ) : (
                <Link key={item.id} href={`/p/${encodeURIComponent(item.slug)}`} className="block font-medium underline">
                  {item.title}
                </Link>
              ))}
            </div>
          </Popup>
        </Marker>
      );
    })}
  </MapContainer>;
}
