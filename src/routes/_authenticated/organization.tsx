import { createFileRoute, Link } from "@tanstack/react-router";
import { ModuleGate } from "@/components/module-gate";
import { PageHeader, Panel, Tag } from "@/components/kit";
import { DEPARTMENTS, LOCATIONS, useHR } from "@/lib/hr-store";

export const Route = createFileRoute("/_authenticated/organization")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Organization — WORKVUE" }, { name: "description", content: "Departments, locations and department heads." }, { property: "og:title", content: "Organization — WORKVUE" }, { property: "og:description", content: "Company structure." }] }),
  component: () => <ModuleGate module="organization"><Org /></ModuleGate>,
});

function Org() {
  const st = useHR();
  const active = st.employees.filter((e) => e.status === "Active");
  const name = (id: string | null) => st.employees.find((e) => e.id === id)?.name ?? "—";
  return (
    <div className="space-y-5">
      <PageHeader title="Organization" desc="Departments, locations and reporting heads · full reporting tree is on Employees → Hierarchy" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {DEPARTMENTS.map((d) => {
          const people = active.filter((e) => e.department === d);
          const head = people.find((e) => !people.some((p) => p.id === e.managerId)) ?? people[0];
          return <Panel key={d} title={d}><div className="font-display text-3xl font-extrabold">{people.length}</div><p className="text-xs text-muted-foreground">active employees</p><p className="mt-2 text-sm">Head: {head ? <Link to="/employees/$id" params={{ id: head.id }} className="text-primary hover:underline">{head.name}</Link> : "—"}</p>{head && <p className="text-xs text-muted-foreground">Reports to {name(head.managerId)}</p>}</Panel>;
        })}
      </div>
      <Panel title="Locations"><div className="flex flex-wrap gap-2">{LOCATIONS.map((l) => <Tag key={l}>{`${l} · ${active.filter((e) => e.location === l).length}`}</Tag>)}</div></Panel>
    </div>
  );
}
