import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, Panel, Sel, Inp, Tag } from "@/components/kit";
import { EmployeeDialog } from "@/components/employee-dialog";
import { useEmployeeActions } from "@/hooks/use-employee-actions";
import { DEPARTMENTS, useHR, type Employee } from "@/lib/hr-store";
import { useMyRoles } from "@/hooks/use-my-roles";
import { EssAccessManagement } from "@/components/ess-access-management";

export const Route = createFileRoute("/_authenticated/employees")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
      { title: "Employee Management — WORKVUE" },
      { name: "description", content: "Employee directory, profiles and reporting hierarchy." },
      { property: "og:title", content: "Employee Management — WORKVUE" },
      { property: "og:description", content: "Employee directory, profiles and reporting hierarchy." },
    ],
  }),
  component: Employees,
});

function Employees() {
  const st = useHR();
  const me = useMyRoles();
  const act = useEmployeeActions();
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("All");
  const [status, setStatus] = useState("All");
  const [edit, setEdit] = useState<Employee | null | undefined>(undefined);
  const byId = useMemo(() => Object.fromEntries(st.employees.map((e) => [e.id, e])), [st.employees]);
  const list = st.employees.filter((e) =>
    (dept === "All" || e.department === dept) && (status === "All" || e.status === status) &&
    `${e.id} ${e.name} ${e.designation} ${e.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-5">
      <PageHeader title="Employee Management" desc={`${st.employees.length} employees · ${st.employees.filter((e) => e.status === "Active").length} active`}>
        {me.isHR && <Button onClick={() => setEdit(null)}><Plus /> Add employee</Button>}
      </PageHeader>
      <Tabs defaultValue="dir">
        <TabsList><TabsTrigger value="dir">Directory</TabsTrigger><TabsTrigger value="tree">Hierarchy</TabsTrigger>{me.isHR && <TabsTrigger value="ess">ESS Access Management</TabsTrigger>}</TabsList>
        <TabsContent value="dir" className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-[1fr_200px_150px]">
            <div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Inp aria-label="Search employees" placeholder="Search name, ID, designation…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" /></div>
            <Sel aria-label="Department filter" value={dept} onChange={(e) => setDept(e.target.value)} options={["All", ...DEPARTMENTS]} />
            <Sel aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value)} options={["All", "Active", "Inactive"]} />
          </div>
          <Panel className="overflow-x-auto p-0 md:p-0">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>{["ID", "Name", "Department", "Manager", "Location", "Type", "Status", ""].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y">
                {list.map((e) => (
                  <tr key={e.id} className="hover:bg-muted/40">
                    <td className="px-4 py-2.5 font-mono text-xs">{e.id}</td>
                    <td className="px-4 py-2.5"><Link to="/employees/$id" params={{ id: e.id }} className="font-medium hover:text-accent">{e.name}</Link><div className="text-xs text-muted-foreground">{e.designation}</div></td>
                    <td className="px-4 py-2.5">{e.department}</td>
                    <td className="px-4 py-2.5">{e.managerId ? byId[e.managerId]?.name : "—"}</td>
                    <td className="px-4 py-2.5">{e.location}</td>
                    <td className="px-4 py-2.5">{e.employmentType}</td>
                    <td className="px-4 py-2.5"><Tag>{e.status}</Tag></td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {me.isHR && <><Button size="icon" variant="ghost" aria-label={`Edit ${e.name}`} onClick={() => setEdit(e)}><Pencil /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Toggle status ${e.name}`} onClick={() => act.toggleStatus(e)}><Power /></Button></>}
                    </td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">No employees match these filters.</td></tr>}
              </tbody>
            </table>
          </Panel>
        </TabsContent>
        <TabsContent value="tree"><Panel><Tree all={st.employees} parent={null} /></Panel></TabsContent>
        {me.isHR && <TabsContent value="ess"><EssAccessManagement /></TabsContent>}
      </Tabs>
      {edit !== undefined && <EmployeeDialog employee={edit} onClose={() => setEdit(undefined)} />}
    </div>
  );
}

function Tree({ all, parent }: { all: Employee[]; parent: string | null }) {
  const kids = all.filter((e) => e.managerId === parent);
  if (!kids.length) return null;
  return (
    <ul className={parent ? "ml-4 border-l pl-4" : ""}>
      {kids.map((e) => (
        <li key={e.id} className="py-1">
          <Link to="/employees/$id" params={{ id: e.id }} className="text-sm font-medium hover:text-accent">{e.name}</Link>
          <span className="ml-2 text-xs text-muted-foreground">{e.designation} · {e.department}</span>
          <Tree all={all} parent={e.id} />
        </li>
      ))}
    </ul>
  );
}
