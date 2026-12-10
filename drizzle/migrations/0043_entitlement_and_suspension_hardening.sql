CREATE OR REPLACE FUNCTION public.member_company_active(_company uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM public.companies c WHERE c.id=_company AND c.status IN ('active','trial') AND c.archived_at IS NULL)
$$;
REVOKE ALL ON FUNCTION public.member_company_active(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_company_active(uuid) TO authenticated, service_role;

ALTER POLICY "Members can view their company" ON public.companies
  USING (id = public.company_of(auth.uid()) AND public.member_company_active(id));
ALTER POLICY "Members view own modules" ON public.company_modules
  USING ((company_id = public.company_of(auth.uid()) AND public.member_company_active(company_id)) OR public.is_platform_staff(auth.uid()));
ALTER POLICY "Members view own subscription" ON public.company_subscriptions
  USING ((company_id = public.company_of(auth.uid()) AND public.member_company_active(company_id)) OR public.is_platform_staff(auth.uid()));

-- Minimal status so blocked members see why, without company details.
CREATE OR REPLACE FUNCTION public.my_company_status() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT jsonb_build_object('id', c.id, 'status', c.status, 'archived_at', c.archived_at, 'is_demo', c.is_demo)
  FROM public.companies c WHERE c.id = public.company_of(auth.uid())
$$;
REVOKE ALL ON FUNCTION public.my_company_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_company_status() TO authenticated;

ALTER TABLE public.leave_policies ADD CONSTRAINT leave_policies_monthly_credit_range CHECK (monthly_credit >= 0 AND monthly_credit <= 5);
ALTER TABLE public.leave_policies ADD CONSTRAINT leave_policies_maternity_range CHECK (maternity_days >= 0 AND maternity_days <= 365);

REVOKE EXECUTE ON FUNCTION public.end_stale_tracking() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.end_stale_tracking() TO service_role;

DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.gps_tracking_employees()'::regprocedure);
  d := replace(d, 'WHERE e.company_id=public.company_of(auth.uid())', 'WHERE e.company_id=public.company_of(auth.uid()) AND public.company_entitled(e.company_id,''field'')');
  IF position('company_entitled' in d)=0 THEN RAISE EXCEPTION 'gps roster patch failed'; END IF;
  EXECUTE d;
  d := pg_get_functiondef('public.claim_action(uuid,text,text,text)'::regprocedure);
  d := replace(d, E'BEGIN\n  SELECT * INTO c FROM public.claims', E'BEGIN\n  IF co IS NULL OR NOT public.company_entitled(co,''claims'') THEN RAISE EXCEPTION ''Claims are not available for this workspace''; END IF;\n  SELECT * INTO c FROM public.claims');
  IF position('company_entitled' in d)=0 THEN RAISE EXCEPTION 'claim patch failed'; END IF;
  EXECUTE d;
  d := pg_get_functiondef('public.cashbook_reconcile(text,text,boolean)'::regprocedure);
  d := replace(d, E'BEGIN\n  IF NOT public.is_finance_or_hr', E'BEGIN\n  IF co IS NULL OR NOT public.company_entitled(co,''cashbook'') THEN RAISE EXCEPTION ''Cash book is not available for this workspace''; END IF;\n  IF NOT public.is_finance_or_hr');
  IF position('company_entitled' in d)=0 THEN RAISE EXCEPTION 'cashbook patch failed'; END IF;
  EXECUTE d;
END $$;