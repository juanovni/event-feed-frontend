"use client";

import { TileLayer, ZoomControl } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import styles from "./MapTheme.module.css";

const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL;

export function MapTiles() {
  return (
    <>
      <ZoomControl position="topright" />
      <TileLayer
        className={tileUrl ? undefined : styles.tiles}
        url={tileUrl || "https://tile.openstreetmap.org/{z}/{x}/{y}.png"}
        attribution={'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}
      />
    </>
  );
}
