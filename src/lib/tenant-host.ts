export const ROOT_DOMAIN = "skapare.app";
export const WORKSPACE_SUPPORT_EMAIL = "support@skaparegroup.com";
export const RESERVED_SUBDOMAINS = ["admin", "www", "demo", "api", "support", "app", "mail", "auth", "login", "status", "help", "docs", "staff", "static", "cdn", "billing"];

export type HostKind = { kind: "main" } | { kind: "admin" } | { kind: "demo" } | { kind: "reserved"; sub: string } | { kind: "tenant"; sub: string; host: string };
export type WorkspaceResolution = {
  status: string;
  reason?: string;
  warning?: string | null;
  company_id?: string | null;
  company_code?: string | null;
  name?: string | null;
  logo_url?: string | null;
  is_demo?: boolean | null;
};

/** Classify a hostname. Only `<sub>.skapare.app` can be a customer workspace; everything else (preview, lovable.app, localhost) is the main product. */
export function classifyHost(hostname: string): HostKind {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (h === ROOT_DOMAIN || !h.endsWith(`.${ROOT_DOMAIN}`)) return { kind: "main" };
  const sub = h.slice(0, -(ROOT_DOMAIN.length + 1));
  if (sub === "www") return { kind: "main" };
  if (sub === "admin") return { kind: "admin" };
  if (sub === "demo") return { kind: "demo" };
  if (sub.includes(".") || RESERVED_SUBDOMAINS.includes(sub)) return { kind: "reserved", sub };
  return { kind: "tenant", sub, host: h };
}

export function validSubdomain(sub: string) {
  const s = sub.trim().toLowerCase();
  return /^[a-z0-9]([a-z0-9-]{0,40}[a-z0-9])?$/.test(s) && !RESERVED_SUBDOMAINS.includes(s);
}

/** Base name for automatic provisioning; the database atomically adds a numeric suffix on collisions. */
export function workspaceSubdomain(companyCode: string) {
  const cleaned = companyCode.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");
  return cleaned && !RESERVED_SUBDOMAINS.includes(cleaned) ? cleaned : "workspace";
}

export function workspaceAvailable(tenant: Pick<WorkspaceResolution, "status" | "company_id"> | null | undefined) {
  return tenant?.status === "active" && !!tenant.company_id;
}

export type WorkspaceIssue = { title: string; description: string; retryable: boolean };
export function workspaceIssue(reason?: string): WorkspaceIssue {
  switch (reason) {
    case "invalid_subdomain":
    case "reserved_subdomain": return { title: "Workspace not found", description: "This WORKVUE address is not registered to a customer workspace. Check the address with your HR team.", retryable: false };
    case "pending_approval": return { title: "Workspace pending approval", description: "This organization has not been approved yet. Its workspace will become available after Skapare approves and configures it.", retryable: false };
    case "pending_configuration": return { title: "Workspace setup in progress", description: "The organization is registered, but its domain still needs DNS configuration. No customer sign-in is enabled at this address yet.", retryable: false };
    case "pending_verification": return { title: "Workspace verification in progress", description: "The domain is configured and is waiting for DNS and HTTPS verification. Please try again after your administrator confirms activation.", retryable: false };
    case "verification_failed": return { title: "Workspace verification failed", description: "This address could not pass domain verification. Your company administrator or Skapare support needs to review its configuration.", retryable: false };
    case "suspended_workspace": return { title: "Workspace suspended", description: "Access to this workspace is currently suspended. Contact your company administrator or Skapare support.", retryable: false };
    case "inactive_organization": return { title: "Workspace inactive", description: "This organization is no longer active at this address. Existing records have not been deleted by this routing check.", retryable: false };
    case "inactive_subscription": return { title: "Subscription inactive", description: "This workspace's subscription is inactive or expired. Contact your company administrator or Skapare support to reactivate it.", retryable: false };
    case "lookup_error": return { title: "We couldn't check this workspace", description: "The verified workspace registry could not be reached. Retry the check; do not use another organization's address.", retryable: true };
    default: return { title: "Workspace not available", description: "This WORKVUE address is not currently linked to an active, verified organization. Check the address with your HR team.", retryable: false };
  }
}

const AUTH_PATHS = ["/auth", "/login", "/staff-login", "/register", "/forgot-password", "/reset-password", "/accept-invite", "/~oauth"];

/** Where a public visitor should be sent instead, or null to stay. www → apex; the public Lovable address → apex unless an auth flow is in progress. */
export function canonicalRedirect(hostname: string, path: string, search: string, hash: string): string | null {
  const h = hostname.toLowerCase();
  const rest = `${path}${search}${hash}`;
  if (h === `www.${ROOT_DOMAIN}`) return `https://${ROOT_DOMAIN}${rest}`;
  if (h === "workvue.lovable.app") {
    if (path.startsWith("/api") || AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return null;
    if (/(access_token|refresh_token|code|token_hash|error_description)=/.test(search + hash)) return null;
    return `https://${ROOT_DOMAIN}${rest}`;
  }
  return null;
}
