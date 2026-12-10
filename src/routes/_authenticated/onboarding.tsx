import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Notice, PageHeader, Panel, Sel } from "@/components/kit";
import { hr, progressOf, useHR } from "@/lib/hr-store";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Employee Onboarding — WORKVUE" }, { name: "description", content: "Onboarding and document checklists for new joiners." }, { property: "og:title", content: "Employee Onboarding — WORKVUE" }, { property: "og:description", content: "Onboarding and document checklists." }] }),
  component: Onboarding,
});

function Onboarding() {
  const st = useHR();
  const ids = Object.keys(st.onboarding);
  const [sel, setSel] = useState<string | null>(null);
  const [start, setStart] = useState("");
  const cur = sel && st.onboarding[sel] ? sel : ids[0];
  const emp = (id: string) => st.employees.find((e) => e.id === id);
  const ob = cur ? st.onboarding[cur] : null;
  const others = st.employees.filter((e) => !st.onboarding[e.id]);
  return (
    <div className="space-y-5">
      <PageHeader title="Employee Onboarding" desc={`${ids.length} joiners in progress`}>
        <Sel aria-label="Employee to onboard" value={start} onChange={(e) => setStart(e.target.value)} options={[["", "Start onboarding for…"], ...others.map((e) => [e.id, e.name] as [string, string])]} className="w-56" />
        <Button disabled={!start} onClick={() => { hr.startOnboarding(start); setSel(start); setStart(""); toast.success("Onboarding started"); }}>Start</Button>
      </PageHeader>
      <Notice>Document checklist tracks fictional reference numbers only. No real PAN, Aadhaar, bank details or files are collected.</Notice>
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Panel title="New joiners">
          <ul className="space-y-1">{ids.map((id) => { const p = progressOf(st.onboarding[id]!); return (
            <li key={id}><button onClick={() => setSel(id)} className={`w-full rounded-lg p-2 text-left text-sm ${id === cur ? "bg-accent/10" : "hover:bg-muted"}`}>
              <div className="flex justify-between font-medium"><span>{emp(id)?.name}</span><span>{p}%</span></div>
              <Progress value={p} className="mt-1.5 h-1.5" /></button></li>); })}
            {!ids.length && <li className="text-sm text-muted-foreground">No active onboarding.</li>}</ul>
        </Panel>
        {ob && cur && (
          <div className="space-y-4">
            <Panel title={`${emp(cur)?.name} — ${emp(cur)?.designation}`} action={<div className="flex gap-2"><Link to="/employees/$id" params={{ id: cur }} className="text-sm text-accent">Profile</Link></div>}>
              <p className="text-sm text-muted-foreground">Joining {emp(cur)?.joiningDate} · {emp(cur)?.department} · Progress {progressOf(ob)}%</p>
              <Progress value={progressOf(ob)} className="mt-2" />
            </Panel>
            <div className="grid gap-4 md:grid-cols-2">
              {(["tasks", "docs"] as const).map((k) => (
                <Panel key={k} title={k === "tasks" ? "Onboarding checklist" : "Document checklist"}>
                  <ul className="space-y-1">{ob[k].map((t, i) => (
                    <li key={t.label}><button onClick={() => hr.toggleItem(cur, k, i)} className="flex w-full items-center gap-2 rounded-md p-1.5 text-left text-sm hover:bg-muted">
                      {t.done ? <CheckCircle2 className="size-4 text-success" /> : <Circle className="size-4 text-muted-foreground" />}
                      <span className={t.done ? "line-through opacity-70" : ""}>{t.label}</span>
                      {"ref" in t && <span className="ml-auto font-mono text-xs text-muted-foreground">{(t as { ref: string }).ref}</span>}
                    </button></li>))}</ul>
                </Panel>
              ))}
            </div>
            <Button disabled={progressOf(ob) < 100} onClick={() => { hr.completeOnboarding(cur); setSel(null); toast.success("Onboarding completed"); }}>Mark onboarding complete</Button>
          </div>
        )}
      </div>
    </div>
  );
}
