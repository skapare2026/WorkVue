ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS company_code text;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS contact_email text;
UPDATE public.companies SET company_code = 'RELUX-DEMO' WHERE id = 'a0000000-0000-4000-8000-000000000001' AND company_code IS NULL;
UPDATE public.companies SET company_code = upper(substr(replace(id::text,'-',''),1,8)) WHERE company_code IS NULL;
ALTER TABLE public.companies ALTER COLUMN company_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS companies_code_uidx ON public.companies (upper(company_code));
ALTER TABLE public.companies ADD CONSTRAINT companies_code_fmt CHECK (company_code ~ '^[A-Za-z0-9-]{3,20}$');
ALTER TABLE public.companies ADD CONSTRAINT companies_status_chk CHECK (status IN ('active','trial','suspended','cancelled'));

CREATE POLICY "Platform staff view companies" ON public.companies FOR SELECT TO authenticated USING (public.is_platform_staff(auth.uid()));
CREATE POLICY "Platform staff update companies" ON public.companies FOR UPDATE TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));
GRANT UPDATE ON public.companies TO authenticated;

CREATE TABLE public.company_subscriptions (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'Starter',
  status text NOT NULL DEFAULT 'trial',
  user_limit integer NOT NULL DEFAULT 50,
  price_per_user numeric NOT NULL DEFAULT 0,
  billing_cycle text NOT NULL DEFAULT 'monthly',
  billing_email text,
  start_date date NOT NULL DEFAULT current_date,
  renewal_date date,
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sub_plan_chk CHECK (plan IN ('Starter','Growth','Enterprise','Demo')),
  CONSTRAINT sub_status_chk CHECK (status IN ('trial','active','past_due','cancelled')),
  CONSTRAINT sub_cycle_chk CHECK (billing_cycle IN ('monthly','annual')),
  CONSTRAINT sub_limit_chk CHECK (user_limit > 0)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_subscriptions TO authenticated;
GRANT ALL ON public.company_subscriptions TO service_role;
ALTER TABLE public.company_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view own subscription" ON public.company_subscriptions FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()) OR public.is_platform_staff(auth.uid()));
CREATE POLICY "Platform staff manage subscriptions" ON public.company_subscriptions FOR ALL TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

CREATE TABLE public.company_modules (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  module text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (company_id, module)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_modules TO authenticated;
GRANT ALL ON public.company_modules TO service_role;
ALTER TABLE public.company_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view own modules" ON public.company_modules FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()) OR public.is_platform_staff(auth.uid()));
CREATE POLICY "Platform staff manage modules" ON public.company_modules FOR ALL TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.module_enabled(_company uuid, _module text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT coalesce((SELECT enabled FROM public.company_modules WHERE company_id = _company AND module = _module), true) $$;
REVOKE EXECUTE ON FUNCTION public.module_enabled(uuid, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.module_enabled(uuid, text) TO authenticated;

CREATE TABLE public.billing_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  period text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'due',
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inv_status_chk CHECK (status IN ('draft','due','paid','void'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.billing_invoices TO authenticated;
GRANT ALL ON public.billing_invoices TO service_role;
ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HR view own invoices" ON public.billing_invoices FOR SELECT TO authenticated USING ((company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin')) OR public.is_platform_staff(auth.uid()));
CREATE POLICY "Platform staff manage invoices" ON public.billing_invoices FOR ALL TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  subject text NOT NULL,
  body text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT t_len CHECK (char_length(subject) <= 200 AND char_length(body) <= 4000),
  CONSTRAINT t_pri CHECK (priority IN ('low','normal','high','urgent')),
  CONSTRAINT t_status CHECK (status IN ('open','in_progress','resolved','closed'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view own company tickets" ON public.support_tickets FOR SELECT TO authenticated USING ((company_id = public.company_of(auth.uid()) AND (created_by = auth.uid() OR public.has_role(auth.uid(),'hr_admin'))) OR public.is_platform_staff(auth.uid()));
CREATE POLICY "Members raise tickets" ON public.support_tickets FOR INSERT TO authenticated WITH CHECK (company_id = public.company_of(auth.uid()) AND created_by = auth.uid() AND status = 'open');
CREATE POLICY "Platform staff manage tickets" ON public.support_tickets FOR UPDATE TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

INSERT INTO public.company_subscriptions (company_id, plan, status, user_limit, notes)
SELECT id, 'Demo', 'active', 500, 'Synthetic demo workspace' FROM public.companies WHERE id = 'a0000000-0000-4000-8000-000000000001'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.one_company_per_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.user_id AND company_id <> NEW.company_id AND id <> NEW.id) THEN
    RAISE EXCEPTION 'This account already belongs to another company';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER one_company_per_user BEFORE INSERT OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.one_company_per_user();

CREATE OR REPLACE FUNCTION public.enforce_user_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _limit int; _count int;
BEGIN
  SELECT user_limit INTO _limit FROM public.company_subscriptions WHERE company_id = NEW.company_id;
  IF _limit IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.user_id AND company_id = NEW.company_id) THEN RETURN NEW; END IF;
  SELECT count(DISTINCT user_id) INTO _count FROM public.user_roles WHERE company_id = NEW.company_id;
  IF _count >= _limit THEN RAISE EXCEPTION 'User limit (%) reached for this company subscription', _limit; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER enforce_user_limit BEFORE INSERT ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.enforce_user_limit();
REVOKE EXECUTE ON FUNCTION public.one_company_per_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.enforce_user_limit() FROM anon, authenticated, public;