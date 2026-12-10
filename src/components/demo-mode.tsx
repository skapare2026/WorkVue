import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PlayCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { hr } from "@/lib/hr-store";

const STEPS = [
  { to: "/dashboard", title: "Executive dashboard", tip: "Every card is computed live from shared records — headcount, attendance, leave, approvals and field availability." },
  { to: "/employees", title: "Employee directory", tip: "Search, filter by department, open a profile, add or edit an employee, and activate/deactivate. Check the Hierarchy tab." },
  { to: "/onboarding", title: "Onboarding", tip: "Tick checklist and document items for new joiners. Fictional references only — no real IDs collected." },
  { to: "/attendance", title: "Attendance", tip: "Daily register with filters. Click Correct to change a status with a recorded reason. GPS/biometric are Not Connected." },
  { to: "/leave", title: "Leave approvals", tip: "Approve a pending request — balances, calendar and dashboard update. Overlapping leave is blocked." },
  { to: "/shifts", title: "Shift roster", tip: "Assign a Morning shift to someone on General to see the overlap warning." },
  { to: "/field", title: "Field engineer allocation", tip: "Pick PRJ-101, Find engineers — see deterministic ranking, reasons and blockers, then confirm." },
  { to: "/skills", title: "Certifications", tip: "Expiry alerts for licences. Renew one and the alert clears." },
  { to: "/payroll", title: "Payroll preview", tip: "Illustrative salary breakdown, loss of pay, and a downloadable sample payslip." },
  { to: "/assistant", title: "AI HR Assistant", tip: "AI Workflow Simulation — ask about policies, availability or conflicts." },
  { to: "/reports", title: "HR Reports", tip: "Department analytics derived from the same records." },
];

export function DemoMode() {
  const [step, setStep] = useState<number | null>(null);
  const nav = useNavigate();
  const go = (i: number) => { setStep(i); nav({ to: STEPS[i]!.to }); };
  if (step === null) return <Button size="sm" variant="outline" onClick={() => go(0)}><PlayCircle /> <span className="hidden sm:inline">WORKVUE Demo Mode</span></Button>;
  const s = STEPS[step]!;
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setStep(null)}><X /> <span className="hidden sm:inline">Exit demo</span></Button>
      <div role="dialog" aria-label="Demo guide" className="fixed bottom-4 right-4 z-50 w-[min(360px,calc(100vw-2rem))] rounded-xl border bg-card p-4 shadow-card">
        <p className="text-xs text-muted-foreground">WORKVUE Demo Mode · Step {step + 1} of {STEPS.length}</p>
        <h3 className="font-display mt-1 font-semibold">{s.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{s.tip}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={step === 0} onClick={() => go(step - 1)}>Back</Button>
          {step < STEPS.length - 1 ? <Button size="sm" onClick={() => go(step + 1)}>Next</Button> : <Button size="sm" onClick={() => setStep(null)}>Finish</Button>}
          <Button size="sm" variant="ghost" onClick={() => { hr.reset(); toast.success("Demo data reset"); }}>Reset data</Button>
        </div>
      </div>
    </>
  );
}
