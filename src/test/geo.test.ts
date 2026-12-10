import { describe, expect, it } from "vitest";
import { classifyGeoError, haversineM, insideFence, isStale, routeDistanceM } from "@/lib/geo";

describe("geo rules", () => {
  it("measures ~1.11 km per 0.01° latitude", () => {
    expect(Math.round(haversineM({ lat: 12.97, lng: 77.59 }, { lat: 12.98, lng: 77.59 }))).toBe(1112);
  });
  it("skips points worse than the accuracy limit in route distance", () => {
    const pts = [{ lat: 12.97, lng: 77.59, accuracy: 10 }, { lat: 13.5, lng: 77.59, accuracy: 900 }, { lat: 12.98, lng: 77.59, accuracy: 10 }];
    expect(routeDistanceM(pts, 100)).toBe(1112);
  });
  it("geofence includes points within radius only", () => {
    const f = { lat: 12.9716, lng: 77.5946, radius_m: 300 };
    expect(insideFence({ lat: 12.9730, lng: 77.5946 }, f)).toBe(true);
    expect(insideFence({ lat: 12.9760, lng: 77.5946 }, f)).toBe(false);
  });
  it("maps browser error codes", () => {
    expect(classifyGeoError(1)).toBe("denied");
    expect(classifyGeoError(2)).toBe("unavailable");
    expect(classifyGeoError(3)).toBe("timeout");
  });
  it("flags missing updates after 3 intervals", () => {
    const now = Date.parse("2026-11-25T08:00:00Z");
    expect(isStale("2026-11-25T07:44:00Z", "2026-11-25T04:30:00Z", 5, now)).toBe(true);
    expect(isStale("2026-11-25T07:50:00Z", "2026-11-25T04:30:00Z", 5, now)).toBe(false);
  });
});
