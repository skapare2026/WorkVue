import { supabase } from "@/integrations/supabase/client";
import type { Employee } from "@/lib/hr-store";

/** Turn a database error into a message an HR admin can act on. */
export function employeeSaveError(e: { code?: string; message?: string } | null): string {
  if (!e) return "Could not save the employee.";
  if (e.code === "23505") return "An employee with this email or ID already exists in your company.";
  if (e.code === "42501") return "You don't have permission to manage employees in this company.";
  if (/limit/i.test(e.message ?? "")) return "Your plan's employee limit has been reached.";
  return e.message || "Could not save the employee.";
}

export async function nextEmployeeId(): Promise<string> {
  const { data, error } = await supabase.rpc("next_employee_id");
  if (error || !data) throw new Error(employeeSaveError(error));
  return data;
}

/** Insert or update an employee in the signed-in admin's own company; resolves only after the database confirms. */
export async function saveEmployee(companyId: string, f: Employee, isNew: boolean) {
  const row = { name: f.name.trim(), designation: f.designation.trim(), department: f.department, manager_id: f.managerId || null,
    joining_date: f.joiningDate, location: f.location, employment_type: f.employmentType, status: f.status, email: f.email.trim().toLowerCase(), phone: f.phone };
  const q = isNew
    ? supabase.from("employees").insert({ ...row, id: f.id, company_id: companyId }).select("id").single()
    : supabase.from("employees").update(row).eq("id", f.id).eq("company_id", companyId).select("id").single();
  const { data, error } = await q;
  if (error || !data) throw new Error(employeeSaveError(error));
}

export async function setEmployeeStatus(companyId: string, id: string, status: "Active" | "Inactive") {
  const { data, error } = await supabase.from("employees").update({ status }).eq("id", id).eq("company_id", companyId).select("id").single();
  if (error || !data) throw new Error(employeeSaveError(error));
}
