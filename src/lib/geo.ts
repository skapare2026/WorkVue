/** Pure location rules shared by attendance, field tracking and tests. */
export type Pt = { lat: number; lng: number };
export type GeoErrorCode = "denied" | "unavailable" | "timeout" | "unsupported" | "insecure" | "low_accuracy";

export function haversineM(a: Pt, b: Pt): number {
  const R = 6371000, r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Route length; points with accuracy worse than the threshold are skipped to avoid GPS-jitter inflation. */
export function routeDistanceM(points: (Pt & { accuracy?: number })[], maxAccuracy = Infinity): number {
  const ok = points.filter((p) => (p.accuracy ?? 0) <= maxAccuracy);
  let d = 0;
  for (let i = 1; i < ok.length; i++) d += haversineM(ok[i - 1]!, ok[i]!);
  return Math.round(d);
}

export function insideFence(p: Pt, fence: Pt & { radius_m: number }): boolean {
  return haversineM(p, fence) <= fence.radius_m;
}

/** Browser GeolocationPositionError code → reason. */
export function classifyGeoError(code: number): GeoErrorCode {
  return code === 1 ? "denied" : code === 3 ? "timeout" : "unavailable";
}

export const GEO_ERROR_TEXT: Record<GeoErrorCode, string> = {
  denied: "Location permission denied. Allow location for this site in your browser settings.",
  unavailable: "Location unavailable. Turn on device location or move to open sky.",
  timeout: "Location request timed out. Try again.",
  unsupported: "This browser does not support location.",
  insecure: "Location needs a secure (https) page.",
  low_accuracy: "Location found but accuracy is poor.",
};

/** Minutes since last point beyond which an active session counts as missing updates. */
export function isStale(lastIso: string | null, startedIso: string, intervalMin: number, now = Date.now()): boolean {
  const ref = Date.parse(lastIso ?? startedIso);
  return now - ref > intervalMin * 3 * 60000;
}
