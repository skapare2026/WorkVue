import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapPerson = { id: string; name: string; color: string; route: { lat: number; lng: number; at: string; accuracy: number; kind: string }[] };
export type MapFence = { id: string; name: string; lat: number; lng: number; radius_m: number };

/** Browser-only Leaflet map. Load via React.lazy behind ClientOnly. */
export default function LocationMap({ people, fences }: { people: MapPerson[]; fences: MapFence[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current).setView([12.9716, 77.5946], 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const g = layer.current; const m = map.current; if (!g || !m) return;
    g.clearLayers(); const bounds: L.LatLngExpression[] = [];
    const safePopup = (text: string) => { const node = document.createElement("div"); node.textContent = text; return node; };
    fences.forEach((f) => { L.circle([f.lat, f.lng], { radius: f.radius_m, color: "var(--muted-foreground)", weight: 1, fillOpacity: 0.08 }).bindTooltip(safePopup(f.name)).addTo(g); bounds.push([f.lat, f.lng]); });
    people.forEach((p) => {
      const pts = p.route.map((r) => [r.lat, r.lng] as [number, number]);
      if (pts.length > 1) L.polyline(pts, { color: p.color, weight: 3, opacity: 0.8 }).addTo(g);
      p.route.forEach((r) => { if (r.kind !== "track") L.circleMarker([r.lat, r.lng], { radius: 5, color: p.color }).bindPopup(safePopup(`${p.name} · ${r.kind === "check_in" ? "Check-in" : "Check-out"} ${new Date(r.at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} · ±${Math.round(r.accuracy)} m`)).addTo(g); });
      const last = p.route[p.route.length - 1];
      if (last) {
        L.circle([last.lat, last.lng], { radius: last.accuracy, color: p.color, weight: 1, fillOpacity: 0.1 }).addTo(g);
        L.circleMarker([last.lat, last.lng], { radius: 8, color: "var(--card)", weight: 2, fillColor: p.color, fillOpacity: 1 }).bindPopup(safePopup(`${p.name} · Latest ${new Date(last.at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} · Accuracy ±${Math.round(last.accuracy)} m`)).addTo(g);
      }
      bounds.push(...pts);
    });
    if (bounds.length) m.fitBounds(L.latLngBounds(bounds), { padding: [30, 30], maxZoom: 16 });
  }, [people, fences]);
  return <div ref={el} className="h-[420px] w-full overflow-hidden rounded-md border" />;
}
