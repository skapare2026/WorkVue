export type InvitationState = { accepted_at: string | null; revoked_at: string | null; expires_at: string };
export function invitationStatus(invite: InvitationState, now = Date.now()): "Pending" | "Accepted" | "Expired" | "Revoked" {
  if (invite.accepted_at) return "Accepted";
  if (invite.revoked_at) return "Revoked";
  return Date.parse(invite.expires_at) <= now ? "Expired" : "Pending";
}
export function invitationError(error: unknown): string {
  const message = error && typeof error === "object" && "message" in error ? String(error.message) : "";
  if (/active invitation already exists/i.test(message)) return "An active invitation already exists for this email and role. Copy or regenerate that invitation instead.";
  if (/deactivated|Reactivate ESS/i.test(message)) return "ESS access is deactivated. Reactivate it before creating or accepting an invitation.";
  if (/another company/i.test(message)) return "This account already belongs to another company. Contact your administrator; no account access was changed.";
  if (/invited email/i.test(message)) return "Please sign in using the email address that received the invitation.";
  if (/confirm your email/i.test(message)) return "Verify your email address before accepting this invitation.";
  if (/invalid|used|revoked|expired|already accepted/i.test(message)) return "This invitation is no longer available. Ask your administrator for a new link.";
  if (/not allowed|forbidden|permission/i.test(message)) return "You do not have permission to manage invitations for this company.";
  if (/workspace/i.test(message)) return "This company workspace is unavailable. Contact your administrator.";
  if (/valid email/i.test(message)) return "Enter a valid email address.";
  if (/employee/i.test(message)) return "Choose an unlinked employee from this company, or leave Employee ID empty.";
  return "The invitation could not be completed. Please try again or contact your administrator.";
}