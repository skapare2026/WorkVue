/** Who may send which push notification, and how FCM responses are classified. Pure; tested. */
export type AppRole = "hr_admin" | "finance_manager" | "technical_manager" | "manager" | "employee";
export const PUSH_CATEGORIES = ["attendance_reminder", "leave_update", "claim_update", "payslip", "announcement"] as const;
export type PushCategory = (typeof PUSH_CATEGORIES)[number];

const SENDERS: Record<PushCategory, AppRole[]> = {
  attendance_reminder: ["hr_admin"],
  leave_update: ["hr_admin"],
  claim_update: ["hr_admin", "finance_manager"],
  payslip: ["hr_admin", "finance_manager"],
  announcement: ["hr_admin"],
};
/** Screen opened on tap; must stay within the app's notification path allowlist. */
/** Titles are fixed server-side so senders cannot impersonate system or security alerts. */
export const PUSH_TITLE: Record<PushCategory, string> = {
  attendance_reminder: "WORKVUE · Attendance reminder",
  leave_update: "WORKVUE · Leave update",
  claim_update: "WORKVUE · Claim update",
  payslip: "WORKVUE · Payslip",
  announcement: "WORKVUE · Company announcement",
};
/** Fixed server-side text: senders cannot inject arbitrary message content. */
export const PUSH_BODY: Record<PushCategory, string> = {
  attendance_reminder: "Please review your attendance in WORKVUE.",
  leave_update: "There is an update on your leave request.",
  claim_update: "There is an update on your claim.",
  payslip: "A new payslip is available in WORKVUE.",
  announcement: "A new company announcement is available in WORKVUE.",
};
export const PUSH_PATH: Record<PushCategory, string> = {
  attendance_reminder: "/attendance",
  leave_update: "/leave",
  claim_update: "/claims",
  payslip: "/self-service",
  announcement: "/announcements",
};

export function canSendPush(roles: readonly string[], category: PushCategory): boolean {
  return roles.some((r) => (SENDERS[category] as string[]).includes(r));
}

/** Deactivated employees keep their membership/history but must not receive ESS pushes. */
export function activePushRecipients(memberIds: readonly string[], deactivatedIds: readonly string[]): string[] {
  const disabled = new Set(deactivatedIds);
  return memberIds.filter((id) => !disabled.has(id));
}

export type SendOutcome = "sent" | "stale" | "retryable" | "failed";
/** 404 UNREGISTERED / 400 INVALID_ARGUMENT mean the token is dead and must be deleted. */
export function classifyFcmResponse(status: number, body: string): SendOutcome {
  if (status >= 200 && status < 300) return "sent";
  if (status === 404 || /UNREGISTERED/.test(body)) return "stale";
  if (status === 400 && /INVALID_ARGUMENT/.test(body) && /token/i.test(body)) return "stale";
  if (status === 429 || status >= 500) return "retryable";
  return "failed";
}
