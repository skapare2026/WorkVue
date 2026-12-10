import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/demo-workspace/")({
  head: () => ({ meta: [{ title: "Private Demo Workspace — WORKVUE" }, { name: "description", content: "Your isolated WORKVUE role-based demonstration workspace." }, { property: "og:title", content: "WORKVUE Private Demo" }, { property: "og:description", content: "Explore HR and employee workflows with fictional data." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <Navigate to="/demo-workspace/$section" params={{ section: "dashboard" }} replace />,
});
