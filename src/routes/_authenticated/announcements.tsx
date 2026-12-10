import { createFileRoute } from "@tanstack/react-router";
import { Megaphone } from "lucide-react";
import { PageHeader, Panel } from "@/components/kit";

export const Route = createFileRoute("/_authenticated/announcements")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Announcements — WORKVUE" }, { name: "description", content: "Company announcements." }, { property: "og:title", content: "Announcements — WORKVUE" }, { property: "og:description", content: "Company news." }] }),
  component: () => (
    <div className="space-y-5">
      <PageHeader title="Announcements" />
      <Panel><p className="flex items-center gap-2 text-sm text-muted-foreground"><Megaphone className="size-4" /> Company announcements are planned for Phase 7 (Self-Service). No announcements are published yet.</p></Panel>
    </div>
  ),
});
