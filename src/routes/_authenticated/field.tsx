import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Notice, PageHeader, Panel, Sel, Tag } from "@/components/kit";
import { REGIONS, SKILLS, hr, todayISO, useHR } from "@/lib/hr-store";
import { FieldTracking } from "@/components/field-tracking";
import { addDays, onLeave, rankCandidates, type Candidate } from "@/lib/hr-logic";

export const Route = createFileRoute("/_authenticated/field")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Field Workforce — WORKVUE" }, { name: "description", content: "Field engineer allocation, availability and EV installation projects." }, { property: "og:title", content: "Field Workforce — WORKVUE" }, { property: "og:description", content: "Field engineer allocation for EV projects." }] }),
  component: Field,
});

function Field() {
  const st = useHR();
  const T = todayISO();
  const p0 = st.projects[0];
  const [f, setF] = useState({ projectId: p0?.id ?? "", skill: p0?.skill ?? SKILLS[0]!, location: p0?.location ?? REGIONS[0]!, from: addDays(T, 1), to: addDays(T, 3) });
  const [res, setRes] = useState<Candidate[] | null>(null);
  const [override, setOverride] = useState<Record<string, string>>({});
  const name = (id: string) => st.employees.find((e) => e.id === id)?.name ?? id;
  const find = () => {
    if (f.to < f.from) { toast.error("End date is before start date."); return; }
    const joinYears = Object.fromEntries(st.employees.map((e) => [e.id, Math.floor((Date.parse(T) - Date.parse(e.joiningDate)) / 3.15e10)]));
    setRes(rankCandidates({ profiles: st.profiles, activeIds: new Set(st.employees.filter((e) => e.status === "Active").map((e) => e.id)), leaves: st.leaves, shifts: st.shifts, assigns: st.assigns, ...f, joinYears }));
  };
  const confirm = (c: Candidate) => {
    const onlyAssignConflicts = c.blockers.every((b) => b.startsWith("Already assigned"));
    if (!c.eligible) {
      if (!onlyAssignConflicts) { toast.error("Not assignable: leave, shift, inactive status or certification blocks this person."); return; }
      if ((override[c.empId] ?? "").trim().length < 5) { toast.error("Enter a manager resolution note to override the conflict."); return; }
    }
    hr.addAssignment(c.eligible ? { empId: c.empId, ...f } : { empId: c.empId, ...f, override: override[c.empId] ?? "" }, c.eligible ? [] : c.conflictIds);
    toast.success(`${name(c.empId)} assigned to ${f.projectId}${c.eligible ? "" : " — conflicting assignment released"}`);
    setRes(null);
  };
  const days = Array.from({ length: 14 }, (_, i) => addDays(T, i));
  if (!p0) return (
    <div className="space-y-5">
      <PageHeader title="Field Workforce" desc="Live field tracking for your organization" />
      <Notice>No field projects have been set up for this organization yet, so engineer assignment isn't available. Live locations below show authorized browser or registered mobile-device records.</Notice>
      <FieldTracking />
    </div>
  );
  return (
    <div className="space-y-5">
      <PageHeader title="Field Workforce" desc={`${st.profiles.length} field engineers · ${st.projects.length} EV projects (fictional)`} />
      <Panel title="1 · Create field assignment">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Lbl label="Project"><Sel value={f.projectId} onChange={(e) => { const p = st.projects.find((x) => x.id === e.target.value)!; setF({ ...f, projectId: p.id, skill: p.skill, location: p.location }); setRes(null); }} options={st.projects.map((p) => [p.id, `${p.id} · ${p.name}`] as [string, string])} /></Lbl>
          <Lbl label="Required skill"><Sel value={f.skill} onChange={(e) => { setF({ ...f, skill: e.target.value }); setRes(null); }} options={SKILLS} /></Lbl>
          <Lbl label="Location"><Sel value={f.location} onChange={(e) => { setF({ ...f, location: e.target.value }); setRes(null); }} options={REGIONS} /></Lbl>
          <Lbl label="From"><Inp type="date" value={f.from} onChange={(e) => { setF({ ...f, from: e.target.value }); setRes(null); }} /></Lbl>
          <Lbl label="To"><Inp type="date" value={f.to} onChange={(e) => { setF({ ...f, to: e.target.value }); setRes(null); }} /></Lbl>
          <div className="flex items-end"><Button className="w-full" onClick={find}>Find engineers</Button></div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Ranking: same region +40 · EV installs +1 each (max 30) · valid certifications +5 each · tenure +2/yr (max 10). Blocked by approved leave, overlapping assignments, non-field shifts, expiring certifications or inactive status.</p>
      </Panel>
      {res && (
        <Panel title="2 · Ranked candidates">
          {!res.length && <p className="text-sm text-muted-foreground">No engineer has the skill “{f.skill}”.</p>}
          <ul className="divide-y">{res.map((c, i) => (
            <li key={c.empId} className="grid gap-2 py-3 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-muted-foreground">#{i + 1}</span><Link to="/employees/$id" params={{ id: c.empId }} className="font-medium hover:text-accent">{name(c.empId)}</Link><Tag>{c.eligible ? "Eligible" : "Unavailable"}</Tag><span className="text-xs text-muted-foreground">Score {c.score}</span></div>
                <p className="mt-1 text-xs text-muted-foreground">Why: {c.reasons.join(" · ") || "No scoring factors"}</p>
                {c.blockers.map((b) => <p key={b} className="text-xs text-destructive">✕ {b}</p>)}
                {!c.eligible && c.blockers.every((b) => b.startsWith("Already assigned")) && <Inp className="mt-2 max-w-md" placeholder="Manager resolution note to override conflict" value={override[c.empId] ?? ""} onChange={(e) => setOverride({ ...override, [c.empId]: e.target.value })} />}
              </div>
              <Button size="sm" variant={c.eligible ? "default" : "outline"} onClick={() => confirm(c)}>{c.eligible ? "3 · Confirm assignment" : "Resolve & assign"}</Button>
            </li>))}</ul>
        </Panel>
      )}
      <Panel title="Availability calendar — next 14 days" className="overflow-x-auto">
        <table className="min-w-[760px] text-xs">
          <thead><tr><th className="w-44 text-left font-medium text-muted-foreground">Engineer</th>{days.map((d) => <th key={d} className="px-1 font-medium text-muted-foreground">{d.slice(8)}</th>)}</tr></thead>
          <tbody>{st.profiles.map((p) => (
            <tr key={p.empId}><td className="py-1 pr-2">{name(p.empId)} <span className="text-muted-foreground">· {p.region}</span></td>{days.map((d) => {
              const a = st.assigns.find((x) => x.empId === p.empId && x.from <= d && d <= x.to); const lv = onLeave(st.leaves, p.empId, d);
              return <td key={d} className="px-0.5 py-1"><div title={a ? a.projectId : lv ? "Leave" : "Available"} className={`h-5 rounded text-center leading-5 ${a ? "bg-primary text-primary-foreground" : lv ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{a ? "P" : lv ? "L" : ""}</div></td>; })}</tr>))}</tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">P = project assignment · L = approved leave · blank = available</p>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Projects (fictional)">
          <ul className="space-y-2 text-sm">{st.projects.map((p) => <li key={p.id}><b>{p.id}</b> {p.name}<div className="text-xs text-muted-foreground">{p.client} · {p.location} · needs {p.skill}</div></li>)}</ul>
        </Panel>
        <Panel title="Assignment schedule & history">
          <ul className="divide-y text-sm">{[...st.assigns].sort((a, b) => b.from.localeCompare(a.from)).map((a) => (
            <li key={a.id} className="flex items-center gap-2 py-2"><div className="flex-1"><b>{name(a.empId)}</b> → {a.projectId}<div className="text-xs text-muted-foreground">{a.from} → {a.to} · {a.skill}{a.to < T ? " · completed" : ""}{a.override ? ` · override: “${a.override}”` : ""}</div></div>
              {a.to >= T && <Button size="icon" variant="ghost" aria-label="Cancel assignment" onClick={() => { hr.removeAssignment(a.id); toast.success("Assignment cancelled"); }}><Trash2 /></Button>}</li>))}</ul>
        </Panel>
      </div>
      <Notice>Assignment availability is computed from leave, shift and assignment records. Live locations below show authorized browser or registered mobile-device records.</Notice>
      <FieldTracking />
    </div>
  );
}
