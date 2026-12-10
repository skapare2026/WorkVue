import { describe, expect, it } from "vitest";
import { mobileLocationSchema } from "@/lib/mobile-location-schema";
describe("mobile identity input", () => {
  const id = "a0000000-0000-4000-8000-000000000001";
  it("accepts both Android and iPhone registration", () => {
    for (const platform of ["android", "ios"]) expect(mobileLocationSchema.safeParse({ action: "register", installation_id: id, name: "Test device", platform }).success).toBe(true);
    expect(mobileLocationSchema.safeParse({ action: "register", installation_id: id, name: "Test device", platform: "browser" }).success).toBe(false);
  });
  it("rejects client-supplied ownership overrides", () => { expect(mobileLocationSchema.safeParse({ action: "register", installation_id: id, name: "Test device", platform: "ios", company_id: id }).success).toBe(false); });
  it("bounds offline batches to 100 valid location records", () => {
    const point = { id, lat: 12.97, lng: 77.59, accuracy: 20, captured_at: "2026-11-26T05:00:00Z" };
    expect(mobileLocationSchema.safeParse({ action: "sync", device_id: id, session_id: id, points: Array.from({ length: 100 }, () => point) }).success).toBe(true);
    expect(mobileLocationSchema.safeParse({ action: "sync", device_id: id, session_id: id, points: Array.from({ length: 101 }, () => point) }).success).toBe(false);
  });
});