import { createFileRoute, Link } from "@tanstack/react-router";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/kit";
import { useDemoData } from "@/lib/demo-view";
import { DemoDashboard } from "@/components/demo-dashboards";
import { DemoModule } from "@/components/demo-modules";

const SECTIONS = new Set(["dashboard","employees","attendance","leave","payroll","claims","cashbook","field","documents","handbook","reports","settings"]);

export const Route = createFileRoute("/_authenticated/demo-workspace/$section")({
  head: () => ({ meta: [{ title: "Interactive Demo Workspace — WORKVUE" }, { name: "description", content: "Private role-based HR Administrator and Employee demonstration with fictional workforce records." }, { property: "og:title", content: "WORKVUE Interactive Demo Workspace" }, { property: "og:description", content: "Explore complete HR and employee workflows in an isolated sample company." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: DemoWorkspacePage,
});

function DemoWorkspacePage() {
  const { section } = Route.useParams();
  const q = useDemoData();
  if (q.isLoading) return <div className="flex min-h-[60vh] items-center justify-center"><div className="text-center"><FlaskConical className="mx-auto size-8 animate-pulse text-accent" /><p className="mt-3 text-sm text-muted-foreground">Preparing your private fictional workspace…</p></div></div>;
  if (q.isError || !q.data) return <Panel title="Demo session unavailable"><Notice>{q.error instanceof Error ? q.error.message : "This demo has expired or is unavailable."}</Notice><Button asChild className="mt-4"><Link to="/auth">Return to Login</Link></Button></Panel>;
  if (!SECTIONS.has(section)) return <Panel title="Unknown demo module"><Button asChild className="mt-3"><Link to="/demo-workspace/$section" params={{ section: "dashboard" }}>Back to dashboard</Link></Button></Panel>;
  return section === "dashboard" ? <DemoDashboard data={q.data} /> : <DemoModule section={section} data={q.data} />;
}
