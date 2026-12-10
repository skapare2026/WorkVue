import { describe, expect, it } from "vitest";
import { classifyHost, validSubdomain, workspaceAvailable, workspaceSubdomain } from "@/lib/tenant-host";

describe("hostname tenant resolution", () => {
  it("treats the apex and www as the product site", () => {
    expect(classifyHost("skapare.app").kind).toBe("main");
    expect(classifyHost("www.skapare.app").kind).toBe("main");
  });
  it("routes admin and demo to platform areas", () => {
    expect(classifyHost("admin.skapare.app").kind).toBe("admin");
    expect(classifyHost("demo.skapare.app").kind).toBe("demo");
  });
  it("resolves customer subdomains", () => {
    expect(classifyHost("Skapare.skapare.app")).toEqual({ kind: "tenant", sub: "skapare", host: "skapare.skapare.app" });
  });
  it("never treats reserved or nested names as customers", () => {
    expect(classifyHost("api.skapare.app").kind).toBe("reserved");
    expect(classifyHost("a.b.skapare.app").kind).toBe("reserved");
  });
  it("treats preview hosts as the product site", () => {
    expect(classifyHost("localhost").kind).toBe("main");
    expect(classifyHost("evil-skapare.app").kind).toBe("main");
  });
  it("rejects reserved subdomains for customers", () => {
    expect(validSubdomain("support")).toBe(false);
    expect(validSubdomain("relux")).toBe(true);
  });
});

describe("connected skapare.app addresses", () => {
  it("routes each address to its own surface", () => {
    expect(classifyHost("skapare.app").kind).toBe("main");
    expect(classifyHost("admin.skapare.app").kind).toBe("admin");
    expect(classifyHost("demo.skapare.app").kind).toBe("demo");
    expect(classifyHost("hr.skapare.app")).toEqual({ kind: "tenant", sub: "hr", host: "hr.skapare.app" });
  });
});

import { canonicalRedirect } from "@/lib/tenant-host";
describe("canonicalRedirect", () => {
  it("sends www to the apex domain keeping the path", () => expect(canonicalRedirect("www.skapare.app", "/pricing", "", "")).toBe("https://skapare.app/pricing"));
  it("sends public visitors on workvue.lovable.app to skapare.app", () => expect(canonicalRedirect("workvue.lovable.app", "/", "", "")).toBe("https://skapare.app/"));
  it("keeps sign-in pages and callbacks on workvue.lovable.app", () => {
    expect(canonicalRedirect("workvue.lovable.app", "/reset-password", "", "")).toBeNull();
    expect(canonicalRedirect("workvue.lovable.app", "/", "", "#access_token=x")).toBeNull();
  });
  it("never redirects customer, admin, demo or preview hosts", () => {
    for (const h of ["hr.skapare.app", "admin.skapare.app", "demo.skapare.app", "skapare.app", "id-preview--abc.lovable.app", "localhost"]) expect(canonicalRedirect(h, "/", "", "")).toBeNull();
  });
});

describe("workspace availability and provisioning names", () => {
  it("requires both an active domain and an active organization mapping", () => {
    expect(workspaceAvailable({ status: "active", company_id: "company-id" })).toBe(true);
    expect(workspaceAvailable({ status: "active", company_id: null })).toBe(false);
    expect(workspaceAvailable({ status: "pending_configuration", company_id: "company-id" })).toBe(false);
  });
  it("derives safe workspace names and avoids reserved names", () => {
    expect(workspaceSubdomain("ACME-IN")).toBe("acme-in");
    expect(workspaceSubdomain("ADMIN")).toBe("workspace");
    expect(workspaceSubdomain("Acme & Sons")).toBe("acme-sons");
    expect(workspaceSubdomain("A".repeat(60)).length).toBeLessThanOrEqual(40);
  });
});
