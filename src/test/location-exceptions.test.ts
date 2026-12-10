import { describe, expect, it } from "vitest";
import { exceptionFacts, needsAiSummary, cleanSummary } from "@/lib/location-exceptions";
const base = { id: "a", punch_kind: "in", allowed: true, inside_geofence: true, suspicious: false, exception_reason: null, distance_m: 12.4, accuracy_m: 8, ai_summary: null };
describe("location exception summaries", () => {
  it("skips normal punches", () => expect(needsAiSummary(base)).toBe(false));
  it("flags outside, blocked or suspicious punches", () => {
    expect(needsAiSummary({ ...base, inside_geofence: false })).toBe(true);
    expect(needsAiSummary({ ...base, allowed: false })).toBe(true);
    expect(needsAiSummary({ ...base, suspicious: true })).toBe(true);
  });
  it("only summarizes new exceptions", () => expect(needsAiSummary({ ...base, suspicious: true, ai_summary: "done" })).toBe(false));
  it("sends no personal or location data", () => {
    const f = exceptionFacts({ ...base, employee_id: "X-1", lat: 1, lng: 2 } as typeof base);
    expect(Object.keys(f)).not.toContain("employee_id"); expect(Object.keys(f)).not.toContain("lat");
  });
  it("keeps reasons short", () => expect(cleanSummary("x".repeat(300))?.length).toBe(160));
});
