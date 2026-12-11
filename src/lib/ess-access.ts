import { supabase } from "@/integrations/supabase/client";
import type { Employee } from "@/lib/hr-store";

export type EssAccessStatus = "active" | "deactivated" | "invitation_pending" | "not_linked";

export function essAccessStatus(input: { linked: boolean; disabledAt: string | null; invitation: "Pending" | "Accepted" | "Expired" | "Revoked" | null }): EssAccessStatus {
  if (input.disabledAt) return "deactivated";
  if (input.linked) return "active";
  if (input.invitation === "Pending") return "invitation_pending";
  return "not_linked";
}

export function postAuthPath(roles: string[], hasInvitation: boolean): "/accept-invite" | "/dashboard" | "/self-service" {
  if (hasInvitation) return "/accept-invite";
  if (roles.includes("employee") && !roles.some((r) => ["hr_admin", "finance_manager", "technical_manager", "manager"].includes(r))) return "/self-service";
  return "/dashboard";
}

type CreatedInvitation = { id: string; token: string };
function createdInvitation(value: unknown): CreatedInvitation {
  if (!value || typeof value !== "object" || !("id" in value) || typeof value.id !== "string" || !("token" in value) || typeof value.token !== "string") throw new Error("No invitation returned");
  return { id: value.id, token: value.token };
}

/** Creates a single-use employee invitation; email delivery is deliberately not claimed. */
export async function createEssInvitation(companyId: string, employeeId: string, email: string): Promise<{ id: string; url: string }> {
  const { data, error } = await supabase.rpc("create_company_invitation", { _company: companyId, _email: email.trim().toLowerCase(), _role: "employee", _employee: employeeId });
  if (error) throw error;
  const created = createdInvitation(data);
  return { id: created.id, url: `${window.location.origin}/accept-invite?token=${encodeURIComponent(created.token)}` };
}

export async function setEssAccess(employeeId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase.rpc("set_employee_ess_access", { _employee_id: employeeId, _enabled: enabled });
  if (error) throw error;
}

/** Validates and maps the narrowly scoped own-profile RPC, not the capped company directory. */
export function ownEmployee(value: unknown): Employee | null {
  if (!value || typeof value !== "object") return null;
  const e = value as Record<string, unknown>;
  const strings = ["id", "name", "designation", "department", "joining_date", "location", "employment_type", "status", "email", "phone"];
  if (strings.some((key) => typeof e[key] !== "string")) return null;
  return {
    id: e["id"] as string, name: e["name"] as string, designation: e["designation"] as string, department: e["department"] as string,
    managerId: typeof e["manager_id"] === "string" ? e["manager_id"] : null, joiningDate: e["joining_date"] as string,
    location: e["location"] as string, employmentType: e["employment_type"] as string,
    status: e["status"] === "Inactive" ? "Inactive" : "Active", email: e["email"] as string, phone: e["phone"] as string,
  };
}
