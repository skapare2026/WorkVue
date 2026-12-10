import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, Panel, Tag } from "@/components/kit";
import { Sensitive } from "@/components/protect";
import { POLICIES } from "@/lib/assistant";

export const Route = createFileRoute("/_authenticated/documents")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Documents & Policies — WORKVUE" }, { name: "description", content: "Employee handbook and approved company policies." }, { property: "og:title", content: "Documents & Policies — WORKVUE" }, { property: "og:description", content: "Employee handbook." }] }),
  component: Docs,
});

function Docs() {
  return (
    <div className="space-y-5">
      <PageHeader title="Documents & Policies" desc="Employee handbook · sample policy text for the demo company" />
      <Sensitive>
        <div className="grid gap-4 md:grid-cols-2">
          {Object.entries(POLICIES).map(([ref, p]) => <Panel key={ref} title={p.title} action={<Tag>{ref}</Tag>}><p className="text-sm leading-relaxed">{p.body}</p></Panel>)}
        </div>
      </Sensitive>
    </div>
  );
}
