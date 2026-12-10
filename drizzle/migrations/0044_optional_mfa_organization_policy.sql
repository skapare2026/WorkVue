ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS organization_mfa_required boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.my_mfa_requirement() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); label text; required boolean:=false;
BEGIN
 IF u IS NULL THEN RETURN jsonb_build_object('required',false,'account','Account'); END IF;
 IF public.is_platform_staff(u) THEN RETURN jsonb_build_object('required',false,'account','Super Admin'); END IF;
 SELECT CASE r.role WHEN 'hr_admin' THEN 'HR Admin' WHEN 'finance_manager' THEN 'Finance Manager' WHEN 'manager' THEN 'Reporting Manager' WHEN 'technical_manager' THEN 'Technical Manager' ELSE 'Employee' END,
 (NOT c.is_demo AND (c.organization_mfa_required OR (c.employee_mfa_required AND r.role='employee')))
 INTO label,required FROM public.user_roles r JOIN public.companies c ON c.id=r.company_id WHERE r.user_id=u ORDER BY (c.organization_mfa_required OR (c.employee_mfa_required AND r.role='employee')) DESC LIMIT 1;
 RETURN jsonb_build_object('required',coalesce(required,false),'account',coalesce(label,'Account'));
END $$;
REVOKE ALL ON FUNCTION public.my_mfa_requirement() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.my_mfa_requirement() TO authenticated,service_role;
-- Compatibility helper: checks authenticated organization policy, not globally mandatory assurance.
CREATE OR REPLACE FUNCTION public.verified_admin_aal() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND (NOT coalesce((public.my_mfa_requirement()->>'required')::boolean,false) OR coalesce(auth.jwt()->>'aal','')='aal2') $$;
REVOKE ALL ON FUNCTION public.verified_admin_aal() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.verified_admin_aal() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.role_needs_mfa(_uid uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles r JOIN public.companies c ON c.id=r.company_id WHERE r.user_id=_uid AND r.role=_role AND NOT c.is_demo AND (c.organization_mfa_required OR (c.employee_mfa_required AND r.role='employee'))) $$;
CREATE OR REPLACE FUNCTION public.set_organization_mfa_required(_on boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE co uuid; BEGIN
 IF auth.uid() IS NULL OR NOT public.verified_admin_aal() THEN RAISE EXCEPTION 'Complete your organization security requirement first'; END IF;
 SELECT r.company_id INTO co FROM public.user_roles r JOIN public.companies c ON c.id=r.company_id WHERE r.user_id=auth.uid() AND r.role='hr_admin' AND NOT c.is_demo AND c.status IN ('active','trial') AND c.archived_at IS NULL LIMIT 1;
 IF co IS NULL THEN RAISE EXCEPTION 'Active organization HR Administrator required'; END IF;
 UPDATE public.companies SET organization_mfa_required=_on WHERE id=co;
 INSERT INTO public.mfa_events(user_id,event,success,detail) VALUES(auth.uid(),'organization_policy',true,CASE WHEN _on THEN 'required' ELSE 'optional' END);
 INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(co,auth.uid(),'organization_mfa_policy','company',co::text,jsonb_build_object('required',_on)); RETURN _on;
END $$;
REVOKE ALL ON FUNCTION public.set_organization_mfa_required(boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.set_organization_mfa_required(boolean) TO authenticated;
-- Existing employee-only policy remains an explicitly configured setting, never a role default.
CREATE OR REPLACE FUNCTION public.set_employee_mfa_required(_on boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE co uuid; BEGIN
 IF auth.uid() IS NULL OR NOT public.verified_admin_aal() THEN RAISE EXCEPTION 'Complete your organization security requirement first'; END IF;
 SELECT r.company_id INTO co FROM public.user_roles r JOIN public.companies c ON c.id=r.company_id WHERE r.user_id=auth.uid() AND r.role='hr_admin' AND NOT c.is_demo AND c.status IN ('active','trial') AND c.archived_at IS NULL LIMIT 1;
 IF co IS NULL THEN RAISE EXCEPTION 'Active organization HR Administrator required'; END IF;
 UPDATE public.companies SET employee_mfa_required=_on WHERE id=co;
 INSERT INTO public.mfa_events(user_id,event,success,detail) VALUES(auth.uid(),'employee_policy',true,CASE WHEN _on THEN 'required' ELSE 'optional' END); RETURN _on;
END $$;
-- Replace only hardcoded assurance clauses; preserve the rest of each authorization function byte-for-byte.
DO $$ DECLARE f record; definition text; BEGIN FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('appoint_compliance_officer','authorize_company_export','guard_export_authorization') LOOP
 definition:=pg_get_functiondef(f.oid); definition:=replace(definition, 'COALESCE(auth.jwt()->>''aal'','''')<>''aal2''', 'NOT public.verified_admin_aal()'); EXECUTE definition;
 END LOOP; END $$;
-- Apply explicit organization MFA to direct tenant-table access as well as server functions.
DO $$ DECLARE t record; BEGIN FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN pg_tables p ON p.schemaname=c.table_schema AND p.tablename=c.table_name WHERE c.table_schema='public' AND c.column_name='company_id' AND p.rowsecurity AND c.table_name NOT IN ('user_roles','workspace_mapping_backup_20261208') LOOP
 EXECUTE format('CREATE POLICY organization_mfa_access ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.verified_admin_aal())) WITH CHECK ((SELECT public.verified_admin_aal()))',t.table_name);
 END LOOP; END $$;
COMMENT ON COLUMN public.companies.organization_mfa_required IS 'Explicit organization HR policy; false by default. Does not impose MFA on platform staff.';
COMMENT ON FUNCTION public.verified_admin_aal() IS 'Compatibility name: authenticated session satisfies explicitly configured organization MFA policy. Does not grant roles or bypass RLS.';