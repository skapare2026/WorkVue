CREATE TABLE public.subscription_plans (
  code text PRIMARY KEY,
  name text NOT NULL,
  price_per_employee numeric NOT NULL DEFAULT 0,
  min_monthly numeric NOT NULL DEFAULT 0,
  implementation_fee numeric NOT NULL DEFAULT 0,
  employee_limit integer NOT NULL DEFAULT 50,
  modules text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sp_nums CHECK (price_per_employee >= 0 AND min_monthly >= 0 AND implementation_fee >= 0 AND employee_limit > 0)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscription_plans TO authenticated;
GRANT ALL ON public.subscription_plans TO service_role;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users view plans" ON public.subscription_plans FOR SELECT TO authenticated USING (true);
CREATE POLICY "Platform staff manage plans" ON public.subscription_plans FOR ALL TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

ALTER TABLE public.company_subscriptions DROP CONSTRAINT IF EXISTS sub_plan_chk;
ALTER TABLE public.company_subscriptions ADD COLUMN IF NOT EXISTS custom_price_per_employee numeric;
ALTER TABLE public.company_subscriptions ADD COLUMN IF NOT EXISTS min_monthly numeric;
ALTER TABLE public.company_subscriptions ADD COLUMN IF NOT EXISTS implementation_fee numeric;
ALTER TABLE public.company_subscriptions ADD COLUMN IF NOT EXISTS implementation_paid boolean NOT NULL DEFAULT false;
ALTER TABLE public.company_subscriptions ADD COLUMN IF NOT EXISTS discount_pct numeric NOT NULL DEFAULT 0;
ALTER TABLE public.company_subscriptions ADD COLUMN IF NOT EXISTS employee_limit integer;
ALTER TABLE public.company_subscriptions ADD COLUMN IF NOT EXISTS trial_ends_on date;
ALTER TABLE public.company_subscriptions ADD CONSTRAINT sub_discount_chk CHECK (discount_pct >= 0 AND discount_pct <= 100);
COMMENT ON COLUMN public.company_subscriptions.price_per_user IS 'DEPRECATED: replaced by custom_price_per_employee / subscription_plans.price_per_employee';

ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS onboarding_status text NOT NULL DEFAULT 'complete';

-- Entitlement: subscription live (active, or trial not yet ended, renewal not lapsed) and module allowed by plan + company switch.
CREATE OR REPLACE FUNCTION public.company_entitled(_company uuid, _module text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN s.company_id IS NULL THEN public.module_enabled(_company, _module)
    ELSE (s.status = 'active' OR (s.status = 'trial' AND (s.trial_ends_on IS NULL OR s.trial_ends_on >= current_date)))
      AND (s.renewal_date IS NULL OR s.renewal_date >= current_date - 7)
      AND (p.code IS NULL OR cardinality(p.modules) = 0 OR _module = ANY (p.modules))
      AND public.module_enabled(_company, _module)
  END
  FROM (SELECT _company AS cid) x
  LEFT JOIN public.company_subscriptions s ON s.company_id = x.cid
  LEFT JOIN public.subscription_plans p ON p.code = s.plan
$$;
REVOKE EXECUTE ON FUNCTION public.company_entitled(uuid, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.company_entitled(uuid, text) TO authenticated;

CREATE POLICY "Entitled: claims" ON public.claims AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.company_entitled(company_id, 'claims'));
CREATE POLICY "Entitled: cash book" ON public.cashbook_entries AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.company_entitled(company_id, 'cashbook'));
CREATE POLICY "Entitled: leave" ON public.leave_requests AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.company_entitled(company_id, 'leave'));
CREATE POLICY "Entitled: regularization" ON public.regularization_requests AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.company_entitled(company_id, 'attendance'));
CREATE POLICY "Entitled: employees" ON public.employees AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.company_entitled(company_id, 'employees'));

CREATE OR REPLACE FUNCTION public.enforce_employee_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _limit int; _n int;
BEGIN
  IF NEW.status <> 'Active' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'Active' THEN RETURN NEW; END IF;
  SELECT coalesce(s.employee_limit, p.employee_limit) INTO _limit
    FROM public.company_subscriptions s LEFT JOIN public.subscription_plans p ON p.code = s.plan WHERE s.company_id = NEW.company_id;
  IF _limit IS NULL THEN RETURN NEW; END IF;
  SELECT count(*) INTO _n FROM public.employees WHERE company_id = NEW.company_id AND status = 'Active' AND id <> NEW.id;
  IF _n >= _limit THEN RAISE EXCEPTION 'Active employee limit (%) reached for this subscription', _limit; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER enforce_employee_limit BEFORE INSERT OR UPDATE OF status ON public.employees FOR EACH ROW EXECUTE FUNCTION public.enforce_employee_limit();
REVOKE EXECUTE ON FUNCTION public.enforce_employee_limit() FROM anon, authenticated, public;

-- attendance punches go through a definer function; block them too when not entitled.
CREATE OR REPLACE FUNCTION public.attendance_entitlement_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.company_entitled(NEW.company_id, 'attendance') THEN
    RAISE EXCEPTION 'Attendance is not included in this company''s active subscription';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER attendance_entitlement_guard BEFORE INSERT ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.attendance_entitlement_guard();
REVOKE EXECUTE ON FUNCTION public.attendance_entitlement_guard() FROM anon, authenticated, public;