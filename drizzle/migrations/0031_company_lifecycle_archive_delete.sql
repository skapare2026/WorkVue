ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_status_check;
ALTER TABLE public.companies ADD CONSTRAINT companies_status_check CHECK (status = ANY (ARRAY['active','trial','pending','expired','suspended','cancelled','archived']));
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS archived_at timestamptz, ADD COLUMN IF NOT EXISTS archived_by uuid,
  ADD COLUMN IF NOT EXISTS archive_reason text, ADD COLUMN IF NOT EXISTS archive_previous_status text, ADD COLUMN IF NOT EXISTS recovery_until timestamptz;

CREATE TABLE public.platform_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid,
  company_name text NOT NULL,
  company_code text,
  action text NOT NULL,
  actor_id uuid NOT NULL,
  reason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'success',
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_audit TO authenticated;
GRANT ALL ON public.platform_audit TO service_role;
ALTER TABLE public.platform_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform staff read platform audit" ON public.platform_audit FOR SELECT TO authenticated
  USING ((select public.is_platform_staff((select auth.uid()))));
CREATE INDEX platform_audit_created_idx ON public.platform_audit (created_at DESC);

-- Permanent deletion of exactly one company; only callable by the server (service role).
CREATE OR REPLACE FUNCTION public.platform_delete_company(_company uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM companies WHERE id = _company) THEN RAISE EXCEPTION 'company not found'; END IF;
  IF (SELECT is_demo FROM companies WHERE id = _company) THEN RAISE EXCEPTION 'demo companies cannot be deleted'; END IF;
  n := jsonb_build_object('employees',(SELECT count(*) FROM employees WHERE company_id=_company),'memberships',(SELECT count(*) FROM user_roles WHERE company_id=_company));
  DELETE FROM location_points WHERE company_id = _company;
  DELETE FROM tracking_sessions WHERE company_id = _company;
  DELETE FROM gps_devices WHERE company_id = _company;
  DELETE FROM cashbook_entries WHERE company_id = _company;
  DELETE FROM cashbook_periods WHERE company_id = _company;
  DELETE FROM claims WHERE company_id = _company;
  UPDATE company_registrations SET company_id = NULL WHERE company_id = _company;
  DELETE FROM tenant_fix_backup WHERE company_id = _company;
  DELETE FROM companies WHERE id = _company;  -- remaining company tables cascade; user accounts are kept
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_delete_company(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_delete_company(uuid) TO service_role;

-- Clears activity records of a demo company only; employees and configuration stay.
CREATE OR REPLACE FUNCTION public.platform_reset_demo_company(_company uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT coalesce((SELECT is_demo FROM companies WHERE id = _company), false) THEN RAISE EXCEPTION 'only demo companies can be reset'; END IF;
  DELETE FROM location_points WHERE company_id = _company;
  DELETE FROM tracking_sessions WHERE company_id = _company;
  DELETE FROM cashbook_entries WHERE company_id = _company;
  DELETE FROM cashbook_periods WHERE company_id = _company;
  DELETE FROM claims WHERE company_id = _company;
  DELETE FROM attendance_records WHERE company_id = _company;
  DELETE FROM regularization_requests WHERE company_id = _company;
  DELETE FROM lop_proposals WHERE company_id = _company;
  DELETE FROM leave_requests WHERE company_id = _company;
END $$;
REVOKE EXECUTE ON FUNCTION public.platform_reset_demo_company(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_reset_demo_company(uuid) TO service_role;