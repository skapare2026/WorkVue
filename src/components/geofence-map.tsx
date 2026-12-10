import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function GeofenceMap({ lat, lng, radius, onPick }: { lat: number; lng: number; radius: number; onPick: (lat: number, lng: number) => void }) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const circle = useRef<L.Circle | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    if (!element.current) return;
    const m = L.map(element.current).setView([lat, lng], 15);
    map.current = m;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(m);
    circle.current = L.circle([lat, lng], { radius, color: "var(--accent)", fillOpacity: 0.15 }).addTo(m);
    m.on("click", (event: L.LeafletMouseEvent) => pick.current(event.latlng.lat, event.latlng.lng));
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(element.current);
    return () => { observer.disconnect(); m.remove(); map.current = null; circle.current = null; };
  }, []);
  useEffect(() => {
    circle.current?.setLatLng([lat, lng]).setRadius(radius);
    if (map.current && !map.current.getBounds().contains([lat, lng])) map.current.panTo([lat, lng]);
  }, [lat, lng, radius]);
  return <div ref={element} aria-label="Select office location on map" className="relative z-0 h-64 w-full rounded-md border" />;
}