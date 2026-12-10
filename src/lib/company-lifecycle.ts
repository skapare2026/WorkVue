/** Pure rules for Super Admin company lifecycle actions (tested in src/test/company-lifecycle.test.ts). */
export const DEFAULT_RECOVERY_DAYS = 30;

export type DeleteCheck = { isDemo: boolean; subscriptionStatus: string | null; unpaidInvoices: number; companyName: string; typedName: string };

/** Reasons that block permanent deletion; empty means it may proceed. */
export function deletionBlockers(c: DeleteCheck): string[] {
  const out: string[] = [];
  if (c.isDemo) out.push("Demo companies cannot be deleted — use Reset Demo Data.");
  if (c.subscriptionStatus === "active" || c.subscriptionStatus === "past_due") out.push("The subscription is still active — suspend or archive the company first.");
  if (c.unpaidInvoices > 0) out.push(`${c.unpaidInvoices} unpaid invoice(s) — mark them paid or void first.`);
  if (c.typedName !== c.companyName) out.push("Type the exact company name to confirm.");
  return out;
}

/** Submission never bypasses the server's final authorization and password check. */
export function canSubmitCompanyDeletion(c: DeleteCheck, password: string, reason: string, checksReady: boolean, busy: boolean): boolean {
  return checksReady && !busy && deletionBlockers(c).length === 0 && password.length > 0 && reason.trim().length >= 3;
}

export function recoveryUntil(from: Date, days: number): Date {
  return new Date(from.getTime() + Math.max(1, Math.min(365, Math.round(days))) * 86400000);
}

/** An archived company can be restored only inside its recovery period. */
export function canRestore(status: string, until: string | null, now: Date = new Date()): boolean {
  return status === "archived" && !!until && new Date(until).getTime() >= now.getTime();
}

/** Status to return to on restore: the one before archiving, never "archived" itself. */
export function restoreStatus(previous: string | null): string {
  return previous && previous !== "archived" ? previous : "suspended";
}
