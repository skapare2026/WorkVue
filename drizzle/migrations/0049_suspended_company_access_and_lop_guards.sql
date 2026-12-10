DO $$ DECLARE t text; BEGIN
FOREACH t IN ARRAY ARRAY['company_invitations','gps_devices','audit_log','company_settings','gps_tests','billing_invoices','support_tickets'] LOOP
 EXECUTE format('DROP POLICY IF EXISTS active_company_required ON public.%I', t);
 EXECUTE format('CREATE POLICY active_company_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_platform_staff(auth.uid()) OR public.member_company_active(company_id)) WITH CHECK (public.is_platform_staff(auth.uid()) OR public.member_company_active(company_id))', t);
END LOOP; END $$;

ALTER TABLE public.lop_proposals ADD CONSTRAINT lop_days_non_negative CHECK (days >= 0);
CREATE POLICY lop_no_self_insert ON public.lop_proposals AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (employee_id IS DISTINCT FROM public.my_employee_id());

CREATE OR REPLACE FUNCTION public.appoint_compliance_officer(_user uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE co uuid; BEGIN co:=public.company_of(auth.uid()); IF co IS NULL OR NOT public.has_role(auth.uid(),'hr_admin') OR NOT public.verified_admin_aal() OR NOT EXISTS(SELECT 1 FROM public.companies WHERE id=co AND status IN ('active','trial') AND NOT is_demo) THEN RAISE EXCEPTION 'Verified HR Administrator required'; END IF; IF _user = auth.uid() THEN RAISE EXCEPTION 'You cannot appoint yourself as a case officer'; END IF; IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user AND company_id=co) THEN RAISE EXCEPTION 'Officer must belong to your company'; END IF; INSERT INTO public.compliance_case_officers(company_id,user_id,appointed_by) VALUES(co,_user,auth.uid()) ON CONFLICT DO NOTHING; INSERT INTO public.compliance_audit(company_id,actor_id,action,entity,entity_id) VALUES(co,auth.uid(),'appoint_officer','case_officers',_user); END $function$;