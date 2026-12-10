import { useEffect, useState } from "react";
import { useEmployeeActions } from "@/hooks/use-employee-actions";
import { nextEmployeeId, saveEmployee } from "@/lib/employees-db";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Sel } from "@/components/kit";
import { DEPARTMENTS, EMP_TYPES, LOCATIONS, hr, useHR, todayISO, type Employee } from "@/lib/hr-store";

export function EmployeeDialog({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const st = useHR();
  const { live, companyId, refresh } = useEmployeeActions();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState<Employee>(employee ?? {
    id: live ? "" : hr.nextId(), name: "", designation: "", department: "HR", managerId: live ? null : "EMP001", joiningDate: todayISO(),
    location: LOCATIONS[0]!, employmentType: "Full-time", status: "Active", email: "", phone: "+91 90000 ",
  });
  const [salary, setSalary] = useState(String(st.salaries[f.id] ?? 40000));
  const up = (k: keyof Employee) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value || (k === "managerId" ? null : "") });
  useEffect(() => {
    if (!employee && live && !f.id) nextEmployeeId().then((id) => setF((x) => ({ ...x, id }))).catch((e: Error) => toast.error(e.message));
  }, [employee, live, f.id]);
  const save = async () => {
    if (!f.name.trim() || !f.designation.trim() || !/^\S+@\S+\.\S+$/.test(f.email)) { toast.error("Name, designation and a valid email are required."); return; }
    const email = f.email.trim().toLowerCase();
    if (st.employees.some((x) => x.id !== f.id && x.email.toLowerCase() === email)) { toast.error("An employee with this email already exists."); return; }
    if (live && companyId) {
      if (!f.id) { toast.error("Employee ID is still being assigned — try again."); return; }
      setBusy(true);
      try { await saveEmployee(companyId, f, !employee); await refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Could not save the employee."); setBusy(false); return; }
      setBusy(false);
      toast.success(employee ? "Employee updated" : `${f.name} added`);
      onClose(); return;
    }
    hr.upsert(f, st.role === "HR Admin" ? Number(salary) || undefined : undefined);
    toast.success(employee ? "Employee updated" : `${f.name} added — onboarding started`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{employee ? `Edit ${employee.name}` : "Add employee"}</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Lbl label="Employee ID"><Inp value={f.id || "Assigning…"} disabled /></Lbl>
          <Lbl label="Full name"><Inp value={f.name} onChange={up("name")} /></Lbl>
          <Lbl label="Designation"><Inp value={f.designation} onChange={up("designation")} /></Lbl>
          <Lbl label="Department"><Sel value={f.department} onChange={up("department")} options={[...DEPARTMENTS]} /></Lbl>
          <Lbl label="Reporting manager"><Sel value={f.managerId ?? ""} onChange={up("managerId")} options={[["", "— None —"], ...st.employees.filter((e) => e.id !== f.id).map((e) => [e.id, `${e.name} (${e.id})`] as [string, string])]} /></Lbl>
          <Lbl label="Joining date"><Inp type="date" value={f.joiningDate} onChange={up("joiningDate")} /></Lbl>
          <Lbl label="Work location"><Sel value={f.location} onChange={up("location")} options={LOCATIONS} /></Lbl>
          <Lbl label="Employment type"><Sel value={f.employmentType} onChange={up("employmentType")} options={[...EMP_TYPES]} /></Lbl>
          <Lbl label="Work email"><Inp type="email" value={f.email} onChange={up("email")} placeholder="name@workvue-demo.example" /></Lbl>
          <Lbl label="Contact number (sample)"><Inp value={f.phone} onChange={up("phone")} /></Lbl>
          {st.role === "HR Admin" && <Lbl label="Monthly gross (₹, illustrative)"><Inp type="number" value={salary} onChange={(e) => setSalary(e.target.value)} /></Lbl>}
        </div>
        {!live && <p className="text-xs text-muted-foreground">Demo only — do not enter real PAN, Aadhaar or bank details.</p>}
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
