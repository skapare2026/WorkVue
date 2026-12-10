import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCompany } from "@/hooks/use-workspace";
import { hr, type Employee } from "@/lib/hr-store";
import { setEmployeeStatus } from "@/lib/employees-db";

/** Real companies write to the database and refresh every view; demo companies keep the sample browser store. */
export function useEmployeeActions() {
  const co = useCompany().data;
  const qc = useQueryClient();
  const live = !!co && !co.is_demo;
  const refresh = () => qc.invalidateQueries({ queryKey: ["org-employees", co?.id] });
  const toggleStatus = async (e: Employee) => {
    const next = e.status === "Active" ? "Inactive" : "Active";
    if (!live) { hr.toggleStatus(e.id); toast.success(`${e.name} ${next === "Active" ? "activated" : "deactivated"}`); return; }
    try { await setEmployeeStatus(co.id, e.id, next); await refresh(); toast.success(`${e.name} ${next === "Active" ? "activated" : "deactivated"}`); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Could not update status"); }
  };
  return { live, companyId: co?.id ?? null, refresh, toggleStatus };
}
