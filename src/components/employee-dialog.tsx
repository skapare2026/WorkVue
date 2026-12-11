import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { useEmployeeActions } from "@/hooks/use-employee-actions";
import { nextEmployeeId, saveEmployee } from "@/lib/employees-db";
import { createEssInvitation } from "@/lib/ess-access";
import { invitationError } from "@/lib/invitations";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Sel } from "@/components/kit";
import { DEPARTMENTS, EMP_TYPES, LOCATIONS, hr, useHR, todayISO, type Employee } from "@/lib/hr-store";

export function EmployeeDialog({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const st = useHR();
  const { live, companyId, refresh } = useEmployeeActions();
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(true);
  const [saved, setSaved] = useState<{ name: string; link: string | null; invitationError: string | null } | null>(null);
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
      let link: string | null = null; let activationError: string | null = null;
      try {
        await saveEmployee(companyId, f, !employee);
        if (!employee && invite) {
          try { link = (await createEssInvitation(companyId, f.id, email)).url; }
          catch (error) { activationError = invitationError(error); }
        }
        await refresh();
      } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save the employee."); setBusy(false); return; }
      setBusy(false);
      if (!employee && invite) { setSaved({ name: f.name, link, invitationError: activationError }); return; }
      toast.success(employee ? "Employee updated" : `${f.name} added`);
      onClose(); return;
    }
    hr.upsert(f, st.role === "HR Admin" ? Number(salary) || undefined : undefined);
    toast.success(employee ? "Employee updated" : `${f.name} added — onboarding started`);
    onClose();
  };
  if (saved) return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>{saved.name} added</DialogTitle></DialogHeader>
    {saved.link ? <div className="space-y-3"><p className="text-sm text-muted-foreground">Copy this secure, single-use activation link. It expires in 48 hours and cannot be recovered later. Email was not sent.</p><div className="flex items-center gap-2"><Inp aria-label="Employee activation link" readOnly value={saved.link} /><Button size="icon" variant="outline" aria-label="Copy employee activation link" onClick={async () => { try { await navigator.clipboard.writeText(saved.link!); toast.success("Activation link copied"); } catch { toast.message("Select and copy the link shown."); } }}><Copy className="size-4" /></Button></div></div> : <p className="text-sm text-destructive">The employee was saved, but no invitation was created: {saved.invitationError} Use Employees → ESS Access Management to retry without creating another employee.</p>}
    <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter></DialogContent></Dialog>;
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
        {!employee && live && <label className="flex items-start gap-2 rounded-md border p-3 text-sm"><input type="checkbox" className="mt-1" checked={invite} onChange={(e) => setInvite(e.target.checked)} /><span>Create an ESS activation invitation<span className="block text-xs text-muted-foreground">A secure link will appear after the employee is saved. No email is sent automatically.</span></span></label>}
        {!live && <p className="text-xs text-muted-foreground">Demo only — do not enter real PAN, Aadhaar or bank details.</p>}
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={busy || (!employee && live && !f.id)}>{busy ? "Saving…" : !employee && live && !f.id ? "Assigning ID…" : "Save"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
