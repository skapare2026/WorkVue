/** Pure two-factor rules shared by server functions and tests. */
export const MFA_MAX_FAILURES = 5;
export const MFA_WINDOW_MINUTES = 15;
export const RECOVERY_CODE_COUNT = 10;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

/** Returns the time the user may try again, or null when not locked. */
export function lockedUntil(failures: { created_at: string }[], now = new Date()): Date | null {
  const since = now.getTime() - MFA_WINDOW_MINUTES * 60_000;
  const recent = failures.map((f) => new Date(f.created_at).getTime()).filter((t) => t > since).sort((a, b) => a - b);
  if (recent.length < MFA_MAX_FAILURES) return null;
  const nth = recent[recent.length - MFA_MAX_FAILURES] ?? now.getTime();
  return new Date(nth + MFA_WINDOW_MINUTES * 60_000);
}

export const isSixDigitCode = (v: string) => /^\d{6}$/.test(v);

/** Normalises user-typed recovery codes: case-insensitive, ignores spaces and dashes. */
export const normaliseRecoveryCode = (v: string) => v.toUpperCase().replace(/[\s-]/g, "");

export function makeRecoveryCode(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < 10; i++) s += ALPHABET[(bytes[i] ?? 0) % ALPHABET.length];
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}

export function authenticatorLabel(account: string) {
  return `WORKVUE – ${account}`;
}
