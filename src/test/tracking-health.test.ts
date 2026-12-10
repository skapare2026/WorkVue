import { describe, expect, it } from "vitest";
import { gpsWindowContains, trackingCsv, trackingStatus, type DeviceHealth, type SessionHealth } from "@/lib/tracking-health";
const now = Date.parse("2026-11-26T08:00:00Z");
const device: DeviceHealth = { permission: "background", service_running: true, pending_count: 0, last_seen_at: "2026-11-26T07:59:00Z", last_gps_at: "2026-11-26T07:58:00Z", revoked_at: null };
const session: SessionHealth = { source: "android", started_at: "2026-11-26T04:30:00Z", authorized_until: "2026-11-26T13:30:00Z", ended_at: null, last_point_at: device.last_gps_at };
describe("verified native tracking", () => {
  it("requires fresh communication and accepted GPS for active status", () => {
    expect(trackingStatus(device, session, 15, now)).toBe("Tracking active");
    expect(trackingStatus({ ...device, last_gps_at: null }, session, 15, now)).toBe("GPS signal unavailable");
    expect(trackingStatus({ ...device, last_seen_at: "2026-11-26T07:40:00Z" }, session, 15, now)).toBe("GPS signal unavailable");
  });
  it("does not infer an Android installation from browser records", () => {
    expect(trackingStatus(undefined, { ...session, source: "web" }, 15, now)).toBe("Browser tracking only");
    expect(trackingStatus(undefined, undefined, 15, now)).toBe("Native app not installed");
  });
  it("requires background permission", () => { expect(trackingStatus({ ...device, permission: "foreground" }, session, 15, now)).toBe("GPS permission required"); });
  it("never attributes Android tracking to an iPhone", () => {
    expect(trackingStatus({ ...device, device_os: "ios" }, session, 15, now)).toBe("Device registered");
    expect(trackingStatus({ ...device, device_os: "ios" }, { ...session, source: "ios" }, 15, now)).toBe("Tracking active");
    expect(trackingStatus(device, { ...session, last_point_at: null }, 15, now)).toBe("GPS signal unavailable");
  });
  it("shows unsynchronized records instead of active status", () => { expect(trackingStatus({ ...device, pending_count: 4 }, session, 15, now)).toBe("Offline synchronization pending"); });
  it("stops at checkout or shift completion", () => {
    expect(trackingStatus(device, { ...session, ended_at: "2026-11-26T07:59:00Z" }, 15, now)).toBe("Tracking stopped");
    expect(trackingStatus(device, session, 15, Date.parse("2026-11-26T13:30:00Z"))).not.toBe("Tracking active");
  });
  it("bounds Relux's nine hours from 10:00 to 19:00 IST, including offline captures", () => {
    expect(gpsWindowContains("2026-11-26T04:29:59Z", session.started_at, "2026-11-26T13:30:00Z", null)).toBe(false);
    expect(gpsWindowContains("2026-11-26T04:30:00Z", session.started_at, "2026-11-26T13:30:00Z", null)).toBe(true);
    expect(gpsWindowContains("2026-11-26T13:30:00Z", session.started_at, "2026-11-26T13:30:00Z", null)).toBe(false);
    expect(gpsWindowContains("2026-11-26T08:00:00Z", session.started_at, "2026-11-26T13:30:00Z", "2026-11-26T07:00:00Z")).toBe(false);
  });
  it("neutralizes formulas in tracking exports but preserves numeric values", () => {
    expect(trackingCsv([["=EMP()", "@name", -12]])).toBe('"\'=EMP()","\'@name","-12"');
  });
});