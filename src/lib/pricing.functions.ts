import { assertMfaPolicy } from "@/lib/mfa-policy";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { INDUSTRIES, isOfficialEmail } from "@/lib/demo-roles";
import { QUOTE_MODULES } from "@/lib/pricing";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function assertStaff(ctx: { supabase: any; userId: string; claims: Record<string, unknown> }) {
  const { data } = await ctx.supabase.rpc("is_platform_staff", { _uid: ctx.userId });
  if (!data) throw new Error("Forbidden: Skapare staff only");
  await assertMfaPolicy(ctx.supabase);
  return admin();
}

/** Explicit safe projection: no customer subscription, negotiated price or internal entitlement data is returned. */
export const getPublicPricing = createServerFn({ method: "GET" }).handler(async () => {
  const db = await admin();
  const [plans, addons] = await Promise.all([
    db.from("subscription_plans").select("code,name,annual_price,monthly_price,annual_min_monthly,monthly_min_invoice,public_description,public_features,public_recommended,promotional_offer,pricing_disclaimer,sort").eq("public_visible", true).order("sort"),
    db.from("premium_addons").select("id,code,name,description,icon,sort").eq("public_visible", true).order("sort"),
  ]);
  if (plans.error || addons.error) {
    console.error(plans.error ?? addons.error);
    throw new Error("Pricing is temporarily unavailable");
  }
  return { plans: plans.data ?? [], addons: addons.data ?? [] };
});

const publicPlanInput = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(80),
  price_per_employee: z.number().min(0).max(1000000),
  min_monthly: z.number().min(0).max(1000000000),
  implementation_fee: z.number().min(0).max(1000000000),
  employee_limit: z.number().int().min(1).max(1000000),
  modules: z.array(z.string().max(60)).max(100),
  annual_price: z.number().min(0).max(1000000),
  monthly_price: z.number().min(0).max(1000000),
  annual_min_monthly: z.number().min(0).max(1000000000),
  monthly_min_invoice: z.number().min(0).max(1000000000),
  public_description: z.string().trim().max(500),
  public_features: z.array(z.string().trim().min(1).max(200)).max(50),
  public_visible: z.boolean(),
  public_recommended: z.boolean(),
  promotional_offer: z.string().trim().max(500),
  volume_discounts: z.array(z.object({ min_employees: z.number().int().min(1), discount_pct: z.number().min(0).max(100) })).max(20),
  pricing_disclaimer: z.string().trim().max(1000),
});

export const savePublicPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => publicPlanInput.parse(value))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const { error } = await db.from("subscription_plans").update({ ...data, updated_at: new Date().toISOString() }).eq("code", data.code);
    if (error) throw new Error("Could not save the plan");
    return { ok: true };
  });

const addonInput = z.object({
  id: z.string().uuid(), name: z.string().trim().min(2).max(150), description: z.string().trim().min(2).max(1000),
  icon: z.string().trim().max(40), public_visible: z.boolean(), sort: z.number().int().min(0).max(10000),
});

export const savePremiumAddon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => addonInput.parse(value))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const { error } = await db.from("premium_addons").update({ name: data.name, description: data.description, icon: data.icon, public_visible: data.public_visible, sort: data.sort, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Could not save the add-on");
    return { ok: true };
  });

const quoteEnquiry = z.object({
  companyName: z.string().trim().min(2).max(150),
  contactPerson: z.string().trim().min(2).max(100),
  designation: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255).refine(isOfficialEmail, "Please use your official company email"),
  mobile: z.string().trim().regex(/^[+0-9 ()-]{7,20}$/, "Enter a valid mobile number"),
  industry: z.enum(INDUSTRIES as [string, ...string[]]),
  country: z.string().trim().min(2).max(80),
  employeeCount: z.coerce.number().int().min(1).max(1000000),
  fieldEmployeeCount: z.coerce.number().int().min(0).max(1000000),
  currentHrms: z.string().trim().max(150),
  requiredModules: z.array(z.enum(QUOTE_MODULES)).min(1, "Select at least one required module").max(QUOTE_MODULES.length),
  customizationRequirements: z.string().trim().max(3000),
  preferredDemoDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  additionalComments: z.string().trim().max(2000),
  addon: z.string().trim().max(150).optional(),
}).refine((v) => v.fieldEmployeeCount <= v.employeeCount, { message: "Field employees cannot exceed total employees", path: ["fieldEmployeeCount"] });

export const submitQuoteEnquiry = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) => quoteEnquiry.parse(value))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: row, error } = await db.from("demo_leads").insert({
      kind: data.addon ? "addon" : "quote", full_name: data.contactPerson, company_name: data.companyName,
      email: data.email.toLowerCase(), phone: data.mobile, industry: data.industry, employee_count: String(data.employeeCount),
      designation: data.designation, country: data.country, field_employee_count: String(data.fieldEmployeeCount),
      current_hrms: data.currentHrms || null, required_modules: data.requiredModules,
      customization_requirements: data.customizationRequirements || null, preferred_demo_date: data.preferredDemoDate || null,
      additional_comments: data.additionalComments || null, message: data.addon ? `Add-on enquiry: ${data.addon}` : null,
    }).select("reference").single();
    if (error || !row) { console.error(error); throw new Error("Could not submit your enquiry. Please try again."); }
    return { ok: true, reference: row.reference as string };
  });

const quotationInput = z.object({
  id: z.string().uuid().optional(), enquiry_id: z.string().uuid().nullable(), company_name: z.string().trim().min(2).max(150), contact_email: z.string().trim().email().max(255),
  status: z.enum(["Draft", "Sent", "Accepted", "Expired"]), annual_per_employee: z.number().min(0), monthly_per_employee: z.number().min(0), minimum_monthly: z.number().min(0),
  implementation_fee: z.number().min(0), customization_fee: z.number().min(0), recurring_charge: z.number().min(0), discount_pct: z.number().min(0).max(100),
  contract_months: z.number().int().min(1).max(120), valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), tax_terms: z.string().trim().max(1000),
  payment_terms: z.string().trim().max(1000), feature_availability: z.string().trim().max(2000), notes: z.string().trim().max(3000),
});

export const saveCustomerQuotation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => quotationInput.parse(value))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const { id, ...values } = data;
    const payload = { ...values, created_by: context.userId, updated_at: new Date().toISOString() };
    const query = id ? db.from("customer_quotations").update(payload).eq("id", id) : db.from("customer_quotations").insert(payload);
    const { data: row, error } = await query.select("id,quote_number").single();
    if (error || !row) { console.error(error); throw new Error("Could not save the confidential quotation"); }
    return row;
  });
