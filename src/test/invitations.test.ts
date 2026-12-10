import { describe, expect, it } from "vitest";
import { invitationStatus } from "@/lib/invitations";
const now = Date.parse("2026-12-02T08:00:00Z");
const pending = { accepted_at: null, revoked_at: null, expires_at: "2026-12-04T08:00:00Z" };
describe("invitation lifecycle", () => {
  it("keeps a fresh 48-hour invitation pending", () => expect(invitationStatus(pending, now)).toBe("Pending"));
  it("expires at the exact expiry time", () => expect(invitationStatus(pending, now + 48 * 3600000)).toBe("Expired"));
  it("revoked invitations are unavailable before expiry", () => expect(invitationStatus({ ...pending, revoked_at: "2026-12-02T09:00:00Z" }, now)).toBe("Revoked"));
  it("accepted invitations cannot return to pending", () => expect(invitationStatus({ ...pending, accepted_at: "2026-12-02T09:00:00Z" }, now)).toBe("Accepted"));
});