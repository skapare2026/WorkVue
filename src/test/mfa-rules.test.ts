import { describe, expect, it } from "vitest";
import { authenticatorLabel, isSixDigitCode, lockedUntil, makeRecoveryCode, normaliseRecoveryCode } from "@/lib/mfa-rules";

const now = new Date("2026-12-09T10:00:00Z");
const at = (minAgo: number) => ({ created_at: new Date(now.getTime() - minAgo * 60_000).toISOString() });

describe("MFA rate limiting", () => {
  it("allows four recent failures", () => expect(lockedUntil([at(1), at(2), at(3), at(4)], now)).toBeNull());
  it("locks after five failures within 15 minutes", () => {
    const l = lockedUntil([at(1), at(2), at(3), at(4), at(10)], now);
    expect(l?.toISOString()).toBe(new Date(now.getTime() + 5 * 60_000).toISOString());
  });
  it("ignores failures older than 15 minutes", () => expect(lockedUntil([at(1), at(2), at(3), at(4), at(20)], now)).toBeNull());
});

describe("MFA codes", () => {
  it("accepts only six digits", () => { expect(isSixDigitCode("123456")).toBe(true); expect(isSixDigitCode("12345")).toBe(false); expect(isSixDigitCode("12a456")).toBe(false); });
  it("formats recovery codes and normalises typing", () => {
    const c = makeRecoveryCode(new Uint8Array(10).fill(3));
    expect(c).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    expect(normaliseRecoveryCode(c.toLowerCase().replace("-", " "))).toBe(c.replace("-", ""));
  });
  it("labels the authenticator account", () => expect(authenticatorLabel("Super Admin")).toBe("WORKVUE – Super Admin"));
});
