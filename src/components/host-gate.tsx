import { useEffect, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ShieldAlert, Loader2 } from "lucide-react";
import { logWorkspaceResolutionFailure, useHostTenant } from "@/hooks/use-host-tenant";
import { Button } from "@/components/ui/button";
import { canonicalRedirect, WORKSPACE_SUPPORT_EMAIL, workspaceAvailable, workspaceIssue } from "@/lib/tenant-host";

/** Applies hostname rules: customer subdomains open their own login; unknown/unverified ones get a safe error — never a default workspace. */
export function HostGate({ children }: { children: ReactNode }) {
  const { kind, tenant, loading, error, retry } = useHostTenant();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const navigate = useNavigate();
  const ok = kind.kind !== "tenant" || workspaceAvailable(tenant);
  const reservedHost = kind.kind === "reserved" ? `${kind.sub}.skapare.app` : null;
  useEffect(() => {
    const to = canonicalRedirect(window.location.hostname, window.location.pathname, window.location.search, window.location.hash);
    if (to) window.location.replace(to);
  }, [path]);
  useEffect(() => {
    if (reservedHost) void logWorkspaceResolutionFailure(reservedHost, "reserved_subdomain");
  }, [reservedHost]);
  useEffect(() => {
    if (path !== "/" && path !== "/auth") return; // keep visitors on their own address: sign-out lands on that host's login
    if (kind.kind === "admin") navigate({ to: "/staff-login", replace: true });
    else if (kind.kind === "demo") navigate({ to: "/demo", replace: true });
    else if (kind.kind === "tenant" && ok && !loading) navigate({ to: "/login", replace: true });
  }, [kind.kind, ok, loading, path, navigate]);
  if (kind.kind === "reserved" || (kind.kind === "tenant" && !loading && !ok)) {
    const issue = workspaceIssue(kind.kind === "reserved" ? "reserved_subdomain" : error ? "lookup_error" : tenant?.reason);
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="max-w-md rounded-lg border bg-card p-6 text-center shadow-sm">
          <ShieldAlert className="mx-auto size-8 text-destructive" />
          <h1 className="mt-3 text-lg font-semibold">{issue.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{issue.description}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {issue.retryable && <Button size="sm" onClick={() => void retry()}>Retry workspace check</Button>}
            <Button asChild size="sm" variant="outline"><a href={`mailto:${WORKSPACE_SUPPORT_EMAIL}?subject=WORKVUE%20workspace%20help`}>Contact support</a></Button>
            <Button asChild size="sm" variant="ghost"><a href="https://skapare.app">Go to WORKVUE</a></Button>
          </div>
          <a className="mt-3 inline-block text-xs text-muted-foreground hover:underline" href={`mailto:${WORKSPACE_SUPPORT_EMAIL}`}>{WORKSPACE_SUPPORT_EMAIL}</a>
        </div>
      </div>
    );
  }
  if (kind.kind === "tenant" && loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin text-accent" /></div>;
  return <>{children}</>;
}
