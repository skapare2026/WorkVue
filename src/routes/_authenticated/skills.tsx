import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, PageHeader, Panel, Sel, Tag } from "@/components/kit";
import { REGIONS, SKILLS, expiringCerts, hr, todayISO, useHR } from "@/lib/hr-store";
import { addDays } from "@/lib/hr-logic";

export const Route = createFileRoute("/_authenticated/skills")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Skills & Certifications — WORKVUE" }, { name: "description", content: "Field engineer skills, EV experience and certification expiry alerts." }, { property: "og:title", content: "Skills & Certifications — WORKVUE" }, { property: "og:description", content: "Skills and certification tracking." }] }),
  component: Skills,
});

function Skills() {
  const st = useHR();
  const T = todayISO();
  const name = (id: string) => st.employees.find((e) => e.id === id)?.name ?? id;
  const alerts = expiringCerts(st, 30);
  const [sel, setSel] = useState(st.profiles[0]?.empId ?? "");
  const [cert, setCert] = useState({ name: "", expiry: addDays(T, 365) });
  const [newEmp, setNewEmp] = useState("");
  const p = st.profiles.find((x) => x.empId === sel);
  const candidates = st.employees.filter((e) => !st.profiles.some((x) => x.empId === e.id));
  return (
    <div className="space-y-5">
      <PageHeader title="Skills & Certifications" desc="Electrical licences, safety certifications and EV installation experience" />
      <Panel title={`Expiry alerts (next 30 days) · ${alerts.length}`}>
        <ul className="divide-y text-sm">{alerts.map((a) => <li key={a.empId + a.name} className="flex items-center gap-2 py-2"><Tag>{a.expired ? "Expired" : "Expiring"}</Tag><span className="flex-1"><b>{name(a.empId)}</b> — {a.name}</span><span className="text-xs text-muted-foreground">{a.expiry}</span></li>)}
          {!alerts.length && <li className="py-2 text-muted-foreground">No certifications expiring soon.</li>}</ul>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Panel title="Skills matrix" className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs">
            <thead><tr><th className="text-left font-medium text-muted-foreground">Engineer</th><th className="font-medium text-muted-foreground">Region</th><th className="font-medium text-muted-foreground">EV installs</th>{SKILLS.map((s) => <th key={s} className="px-1 font-medium text-muted-foreground">{s}</th>)}</tr></thead>
            <tbody>{st.profiles.map((x) => (
              <tr key={x.empId} className={`cursor-pointer border-t ${x.empId === sel ? "bg-accent/10" : "hover:bg-muted/50"}`} onClick={() => setSel(x.empId)}>
                <td className="py-1.5"><Link to="/employees/$id" params={{ id: x.empId }} className="font-medium hover:text-accent">{name(x.empId)}</Link></td><td className="text-center">{x.region}</td><td className="text-center">{x.evInstalls}</td>
                {SKILLS.map((s) => <td key={s} className="text-center">{x.skills.includes(s) ? "●" : "–"}</td>)}</tr>))}</tbody>
          </table>
          <div className="mt-3 flex gap-2"><Sel aria-label="Add field profile" value={newEmp} onChange={(e) => setNewEmp(e.target.value)} options={[["", "Add field profile for…"], ...candidates.map((e) => [e.id, e.name] as [string, string])]} />
            <Button disabled={!newEmp} onClick={() => { hr.updateProfile({ empId: newEmp, region: "Pune", skills: [], certs: [], evInstalls: 0 }); setSel(newEmp); setNewEmp(""); toast.success("Field profile created"); }}>Add</Button></div>
        </Panel>
        {p && (
          <Panel title={`Edit — ${name(p.empId)}`}>
            <div className="grid gap-3">
              <Lbl label="Assigned region"><Sel value={p.region} onChange={(e) => hr.updateProfile({ ...p, region: e.target.value })} options={REGIONS} /></Lbl>
              <Lbl label="EV installations completed"><Inp type="number" min={0} value={p.evInstalls} onChange={(e) => hr.updateProfile({ ...p, evInstalls: Math.max(0, Number(e.target.value)) })} /></Lbl>
              <div className="grid gap-1 text-xs font-medium text-muted-foreground">Skills
                {SKILLS.map((s) => <label key={s} className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={p.skills.includes(s)} onChange={() => hr.updateProfile({ ...p, skills: p.skills.includes(s) ? p.skills.filter((x) => x !== s) : [...p.skills, s] })} />{s}</label>)}</div>
              <div className="text-xs font-medium text-muted-foreground">Certifications</div>
              <ul className="text-sm">{p.certs.map((c) => <li key={c.name} className="flex items-center justify-between py-0.5"><span>{c.name} <span className="text-xs text-muted-foreground">exp {c.expiry}</span></span>
                <span className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => { hr.updateProfile({ ...p, certs: p.certs.map((x) => x.name === c.name ? { ...x, expiry: addDays(x.expiry > T ? x.expiry : T, 365) } : x) }); toast.success("Renewed for 1 year"); }}>Renew</Button>
                  <Button size="sm" variant="ghost" onClick={() => hr.updateProfile({ ...p, certs: p.certs.filter((x) => x.name !== c.name) })}>Remove</Button></span></li>)}</ul>
              <div className="grid grid-cols-[1fr_auto] gap-2"><Inp placeholder="Certification name" value={cert.name} onChange={(e) => setCert({ ...cert, name: e.target.value })} /><Inp type="date" value={cert.expiry} onChange={(e) => setCert({ ...cert, expiry: e.target.value })} /></div>
              <Button variant="outline" onClick={() => { if (!cert.name.trim()) { toast.error("Enter a certification name"); return; } hr.updateProfile({ ...p, certs: [...p.certs.filter((x) => x.name !== cert.name), cert] }); setCert({ name: "", expiry: addDays(T, 365) }); toast.success("Certification added"); }}>Add certification</Button>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
