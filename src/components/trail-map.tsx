"use client";

import type { Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

/** USGS topographic sheets, with a marker or the trail's mapped line. */
export function TrailMap({ lat, lng, line, label }: { lat: number; lng: number; line?: GeoJSON.FeatureCollection | null; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: LeafletMap | undefined;
    let gone = false;
    import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return;
      map = L.map(box.current, { scrollWheelZoom: false }).setView([lat, lng], 12);
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 16,
        attribution: "Map: U.S. Geological Survey",
      }).addTo(map);
      if (line) {
        const layer = L.geoJSON(line, { style: { color: "#8c1f1a", weight: 4, opacity: 0.9 } }).addTo(map);
        map.fitBounds(layer.getBounds(), { padding: [24, 24] });
      } else {
        L.circleMarker([lat, lng], { radius: 9, color: "#261911", weight: 2, fillColor: "#b4532a", fillOpacity: 1 }).addTo(map);
      }
    });
    return () => {
      gone = true;
      map?.remove();
    };
  }, [lat, lng, line]);
  return <div ref={box} role="region" aria-label={label} className="isolate h-80 w-full border border-line md:h-[28rem]" />;
}
