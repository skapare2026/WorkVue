// Rule-based "AI Workflow Simulation" — deterministic, no model calls.
import { addDays, rankCandidates, rangesOverlap, DEFAULT_LEAVE_POLICY } from "./hr-logic";
import { SKILLS, expiringCerts, progressOf, todayISO, type useHR } from "./hr-store";

type St = ReturnType<typeof useHR>;
export type Reply = { text: string; refs?: string[]; actions?: { label: string; to: string }[] };

export const POLICIES: Record<string, { title: string; body: string }> = {
  "POL-LV-01": { title: "Leave Policy", body: `Each employee is credited ${DEFAULT_LEAVE_POLICY.monthlyCredit} paid leave days on the 1st of every month. Unused days expire at the end of that month (no carry-forward). Statutory maternity leave (up to ${DEFAULT_LEAVE_POLICY.maternityDays} days) is tracked separately. Unpaid leave is deducted in payroll. Manager or HR approval is required and approved leave may not overlap.` },
  "POL-AT-02": { title: "Attendance Policy", body: "General shift 09:00–18:00. A day under 4.5 working hours is a Half Day. Corrections need a recorded reason and manager verification." },
  "POL-SH-03": { title: "Shift Policy", body: "Shifts: General 09–18, Morning 06–14, Evening 14–22, Field Service 08–17. Overlapping shifts on the same day must be resolved by the manager." },
  "POL-FS-04": { title: "Field Safety Policy", body: "Field engineers must hold valid licences/certifications for the full assignment period. HV work requires a current HV Safety certificate." },
  "POL-CD-05": { title: "Code of Conduct", body: "Employees must keep customer site data confidential and follow their organization's site safety rules." },
};

export function answer(q: string, st: St, role: string): Reply {
  const s = q.toLowerCase();
  const T = todayISO();
  const name = (id: string) => st.employees.find((e) => e.id === id)?.name ?? id;
  if (/salary|pay|ctc|payroll/.test(s)) {
    if (role !== "HR Admin") return { text: "I can't share salary information with your current role. Only HR Admin users can view payroll data.", refs: [] };
    return { text: "Salary details are available in Payroll Preview (illustrative calculations only).", actions: [{ label: "Open Payroll Preview", to: "/payroll" }] };
  }
  if (/\b(apply|request)\b[^\n]{0,80}?\bleave\b|leave procedure/.test(s.slice(0, 500)))
    return { text: "To apply for leave:\n1. Open Leave Management → Apply for leave.\n2. Choose employee, leave type and dates, and add a reason.\n3. Paid leave is checked against this month's credit (2 days, expiring at month end); use Unpaid leave beyond that. Overlap with approved leave is blocked.\n4. Your manager approves or rejects; balances update on approval.", refs: ["POL-LV-01"], actions: [{ label: "Apply for leave", to: "/leave" }] };
  if (/available|who can|find.*engineer|field assign/.test(s)) {
    const skill = SKILLS.find((k) => s.includes(k.toLowerCase())) ?? (/dc|fast/.test(s) ? "EV DC Fast Charger" : /maint/.test(s) ? "Electrical Maintenance" : /survey/.test(s) ? "Site Survey" : /hv/.test(s) ? "HV Safety Work" : "EV AC Charger Install");
    const location = ["Pune", "Mumbai", "Nashik", "Bengaluru"].find((l) => s.includes(l.toLowerCase())) ?? "Pune";
    const from = /next week/.test(s) ? addDays(T, 7) : /tomorrow/.test(s) ? addDays(T, 1) : T;
    const to = addDays(from, 2);
    const r = rankCandidates({ profiles: st.profiles, activeIds: new Set(st.employees.filter((e) => e.status === "Active").map((e) => e.id)), leaves: st.leaves, shifts: st.shifts, assigns: st.assigns, skill, location, from, to, joinYears: {} });
    const ok = r.filter((c) => c.eligible), no = r.filter((c) => !c.eligible);
    return {
      text: `For “${skill}” in ${location}, ${from} → ${to}:\n` +
        (ok.length ? ok.map((c, i) => `${i + 1}. ${name(c.empId)} — score ${c.score} (${c.reasons.join(", ")})`).join("\n") : "No eligible engineers.") +
        (no.length ? `\n\nUnavailable:\n${no.map((c) => `• ${name(c.empId)} — ${c.blockers.join("; ")}`).join("\n")}` : "") +
        "\n\nThis is a recommendation only — confirm in Field Workforce.",
      refs: ["POL-FS-04"], actions: [{ label: "Open allocation", to: "/field" }],
    };
  }
  if (/conflict|clash|overlap/.test(s)) {
    const out: string[] = [];
    st.assigns.forEach((a) => {
      const lv = st.leaves.find((l) => l.empId === a.empId && l.status !== "Rejected" && rangesOverlap(l.from, l.to, a.from, a.to));
      if (lv) out.push(`${name(a.empId)}: ${lv.status.toLowerCase()} leave ${lv.from}→${lv.to} overlaps ${a.projectId} (${a.from}→${a.to}).`);
    });
    st.leaves.filter((l) => l.status === "Pending").forEach((l) => {
      const ov = st.leaves.find((x) => x.id !== l.id && x.empId === l.empId && x.status === "Approved" && rangesOverlap(x.from, x.to, l.from, l.to));
      if (ov) out.push(`${name(l.empId)}: pending leave overlaps already-approved leave.`);
    });
    const seen = new Map<string, string[]>();
    st.shifts.forEach((x) => { const k = x.empId + x.date; seen.set(k, [...(seen.get(k) ?? []), x.shift]); });
    seen.forEach((v, k) => { if (v.length > 1) out.push(`${name(k.slice(0, 6))}: multiple shifts on ${k.slice(6)} (${v.join(", ")}).`); });
    expiringCerts(st, 30).forEach((c) => { if (st.assigns.some((a) => a.empId === c.empId && a.to >= c.expiry && a.to >= T)) out.push(`${name(c.empId)}: ${c.name} expires ${c.expiry} during an active assignment.`); });
    return { text: out.length ? `Possible scheduling conflicts:\n• ${out.join("\n• ")}` : "No scheduling conflicts detected across leave, shifts and assignments.", refs: ["POL-SH-03", "POL-LV-01"], actions: [{ label: "Shift calendar", to: "/shifts" }, { label: "Field calendar", to: "/field" }] };
  }
  if (/suggest|action|todo|to do|what should/.test(s)) {
    const pend = st.leaves.filter((l) => l.status === "Pending").length;
    const ex = expiringCerts(st, 30).length;
    const ob = Object.entries(st.onboarding).filter(([, o]) => progressOf(o) < 100).length;
    const inactive = st.employees.filter((e) => e.status === "Inactive").length;
    return {
      text: `Suggested actions for HR managers:\n• Review ${pend} pending leave request(s).\n• Plan renewals for ${ex} certification(s) expiring within 30 days.\n• Follow up on ${ob} incomplete onboarding checklist(s).\n• Review ${inactive} inactive employee record(s).\n\nNo emails or messages are sent automatically — every action needs your approval.`,
      actions: [{ label: "Leave approvals", to: "/leave" }, { label: "Certifications", to: "/skills" }, { label: "Onboarding", to: "/onboarding" }],
    };
  }
  const pol = Object.entries(POLICIES).find(([, p]) => s.includes((p.title.split(" ")[0] ?? "").toLowerCase()) || (/shift|timing/.test(s) && p.title.startsWith("Shift")) || (/safety|certif|licen/.test(s) && p.title.startsWith("Field")) || (/conduct|confiden/.test(s) && p.title.startsWith("Code")));
  if (pol || /policy|policies/.test(s)) {
    const list = pol ? [pol] : Object.entries(POLICIES);
    return { text: list.map(([id, p]) => `${p.title} (${id}): ${p.body}`).join("\n\n"), refs: list.map(([id]) => id) };
  }
  return { text: "I can help with: HR policies (leave, attendance, shifts, field safety), how to apply for leave, finding available field engineers (e.g. “Who is available for DC fast charger work in Mumbai tomorrow?”), scheduling conflicts, and suggested HR actions." };
}
