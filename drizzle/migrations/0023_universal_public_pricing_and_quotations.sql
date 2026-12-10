ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS annual_price numeric,
  ADD COLUMN IF NOT EXISTS monthly_price numeric,
  ADD COLUMN IF NOT EXISTS annual_min_monthly numeric,
  ADD COLUMN IF NOT EXISTS monthly_min_invoice numeric,
  ADD COLUMN IF NOT EXISTS public_description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS public_features text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS public_visible boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS public_recommended boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS promotional_offer text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS volume_discounts jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pricing_disclaimer text NOT NULL DEFAULT '';

UPDATE public.subscription_plans SET
  annual_price = 149, monthly_price = 179, annual_min_monthly = 3999, monthly_min_invoice = 4799,
  price_per_employee = 149, min_monthly = 3999, public_visible = true, public_recommended = false,
  public_description = 'Core HR operations for growing organizations.',
  public_features = ARRAY['Employee management','Employee directory','Attendance management','Leave management','Holiday calendar','Employee self-service','Document management','Standard HR reports','Role-based access','Standard email support'],
  pricing_disclaimer = 'Annual commitment: 12 monthly equivalents. Monthly billing is invoiced monthly.'
WHERE lower(regexp_replace(code, '[^a-zA-Z]', '', 'g')) = 'essential';

UPDATE public.subscription_plans SET
  annual_price = 249, monthly_price = 299, annual_min_monthly = 6999, monthly_min_invoice = 8399,
  price_per_employee = 249, min_monthly = 6999, public_visible = true, public_recommended = true,
  public_description = 'Connected HR, payroll and approvals for scaling teams.',
  public_features = ARRAY['Everything in Essential','Payroll management','Payslip generation and downloads','Standard claims and reimbursements','Shift management','Employee handbook','Employee onboarding','Standard approval workflows','Advanced reporting','HR analytics','Priority support'],
  pricing_disclaimer = 'Annual commitment: 12 monthly equivalents. Monthly billing is invoiced monthly.'
WHERE lower(regexp_replace(code, '[^a-zA-Z]', '', 'g')) = 'professional';

UPDATE public.subscription_plans SET
  annual_price = 0, monthly_price = 0, annual_min_monthly = 0, monthly_min_invoice = 0,
  public_visible = true, public_recommended = false,
  public_description = 'Tailored workforce solutions based on your organization''s operational requirements.',
  public_features = ARRAY['Everything in Professional','Advanced field workforce management','Live GPS tracking','Geo-fencing and route history','Employee cash book','Employee advances','Advanced claims and reimbursements','Multi-level approval workflows','Customized attendance and LOP policies','Customized leave policies','Company-specific dashboards','Native Android and iOS integration — subject to implementation and successful integration testing','Third-party integrations — subject to implementation and testing','AI-powered HR capabilities — planned; current assistant is an AI Workflow Simulation','Dedicated implementation','Dedicated technical support','Customized SLA'],
  pricing_disclaimer = 'Custom scope, contract duration, payment terms, taxes and service levels are defined in a confidential quotation.'
WHERE lower(regexp_replace(code, '[^a-zA-Z]', '', 'g')) = 'enterprise';

CREATE TABLE public.premium_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL DEFAULT 'sparkles',
  public_visible boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.premium_addons TO authenticated;
GRANT ALL ON public.premium_addons TO service_role;
ALTER TABLE public.premium_addons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Skapare staff read add-ons" ON public.premium_addons FOR SELECT TO authenticated USING (public.is_platform_staff(auth.uid()));
CREATE POLICY "Skapare staff manage add-ons" ON public.premium_addons FOR ALL TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

INSERT INTO public.premium_addons (code,name,description,icon,sort) VALUES
 ('live_gps','Live GPS and Field Workforce Tracking','Location-enabled field operations with organization-controlled tracking policies.','map-pin',10),
 ('geofencing','Geo-fencing and Route History','Approved-site boundaries and route visibility for authorized field managers.','route',20),
 ('cashbook','Cash Book Management','Configurable employee cash records, reconciliation and carry-forward workflows.','book-open',30),
 ('advances','Employee Advance Management','Controlled advance requests, top-ups and repayment visibility.','wallet',40),
 ('advanced_claims','Advanced Claims Workflows','Customized verification, multi-level approvals and settlement workflows.','receipt',50),
 ('native_mobile','Native Android and iOS Integration','Advanced native mobile GPS tracking is available subject to implementation and successful integration testing.','smartphone',60),
 ('dashboards','Custom Dashboards and Analytics','Organization-specific operational views and reporting requirements.','chart',70),
 ('ai_hr','AI-Powered HR Solutions','Planned AI capabilities; the current HR assistant is an AI Workflow Simulation.','sparkles',80),
 ('integrations','API and Third-Party Integrations','Custom integrations scoped, implemented and tested for each organization.','plug',90),
 ('migration','Data Migration','Managed migration planning and validation based on source data and complexity.','database',100),
 ('support','Dedicated Support and SLA','Dedicated technical support and customer-specific service commitments.','headphones',110)
ON CONFLICT (code) DO NOTHING;

CREATE SEQUENCE IF NOT EXISTS public.sales_enquiry_reference_seq;
ALTER TABLE public.demo_leads
  ADD COLUMN IF NOT EXISTS reference text UNIQUE,
  ADD COLUMN IF NOT EXISTS designation text,
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS field_employee_count text,
  ADD COLUMN IF NOT EXISTS current_hrms text,
  ADD COLUMN IF NOT EXISTS required_modules text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS customization_requirements text,
  ADD COLUMN IF NOT EXISTS preferred_demo_date date,
  ADD COLUMN IF NOT EXISTS additional_comments text;
UPDATE public.demo_leads SET reference = 'WVQ-' || to_char(created_at, 'YYMMDD') || '-' || lpad(nextval('public.sales_enquiry_reference_seq')::text, 6, '0') WHERE reference IS NULL;
ALTER TABLE public.demo_leads ALTER COLUMN reference SET NOT NULL;
ALTER TABLE public.demo_leads ALTER COLUMN reference SET DEFAULT 'WVQ-' || to_char(current_date, 'YYMMDD') || '-' || lpad(nextval('public.sales_enquiry_reference_seq')::text, 6, '0');
ALTER TABLE public.demo_leads DROP CONSTRAINT IF EXISTS demo_leads_kind_chk;
ALTER TABLE public.demo_leads ADD CONSTRAINT demo_leads_kind_chk CHECK (kind IN ('demo','sales','book_demo','quote','addon'));

CREATE SEQUENCE IF NOT EXISTS public.customer_quotation_reference_seq;
CREATE TABLE public.customer_quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid REFERENCES public.demo_leads(id) ON DELETE SET NULL,
  quote_number text UNIQUE NOT NULL DEFAULT 'WVQ-' || to_char(current_date, 'YYMMDD') || '-Q' || lpad(nextval('public.customer_quotation_reference_seq')::text, 6, '0'),
  company_name text NOT NULL,
  contact_email text NOT NULL,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Sent','Accepted','Expired')),
  annual_per_employee numeric NOT NULL DEFAULT 0 CHECK (annual_per_employee >= 0),
  monthly_per_employee numeric NOT NULL DEFAULT 0 CHECK (monthly_per_employee >= 0),
  minimum_monthly numeric NOT NULL DEFAULT 0 CHECK (minimum_monthly >= 0),
  implementation_fee numeric NOT NULL DEFAULT 0 CHECK (implementation_fee >= 0),
  customization_fee numeric NOT NULL DEFAULT 0 CHECK (customization_fee >= 0),
  recurring_charge numeric NOT NULL DEFAULT 0 CHECK (recurring_charge >= 0),
  discount_pct numeric NOT NULL DEFAULT 0 CHECK (discount_pct >= 0 AND discount_pct <= 100),
  contract_months integer NOT NULL DEFAULT 12 CHECK (contract_months > 0),
  valid_until date,
  tax_terms text NOT NULL DEFAULT 'Prices exclude applicable GST and taxes.',
  payment_terms text NOT NULL DEFAULT '',
  feature_availability text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_quotations TO authenticated;
GRANT ALL ON public.customer_quotations TO service_role;
ALTER TABLE public.customer_quotations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Skapare staff read quotations" ON public.customer_quotations FOR SELECT TO authenticated USING (public.is_platform_staff(auth.uid()));
CREATE POLICY "Skapare staff manage quotations" ON public.customer_quotations FOR ALL TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

REVOKE ALL ON SEQUENCE public.sales_enquiry_reference_seq FROM anon, authenticated, public;
REVOKE ALL ON SEQUENCE public.customer_quotation_reference_seq FROM anon, authenticated, public;
GRANT ALL ON SEQUENCE public.sales_enquiry_reference_seq TO service_role;
GRANT ALL ON SEQUENCE public.customer_quotation_reference_seq TO service_role;