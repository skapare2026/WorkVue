ALTER TABLE public.company_subscriptions DROP CONSTRAINT sub_cycle_chk;
ALTER TABLE public.company_subscriptions ADD CONSTRAINT sub_cycle_chk CHECK (billing_cycle = ANY (ARRAY['monthly','quarterly','annual']));
CREATE UNIQUE INDEX IF NOT EXISTS companies_code_unique ON public.companies (upper(company_code));