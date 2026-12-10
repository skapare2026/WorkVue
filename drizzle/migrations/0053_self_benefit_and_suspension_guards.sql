ALTER TABLE public.geofences ADD COLUMN IF NOT EXISTS updated_by uuid;
ALTER TABLE public.gps_settings ADD COLUMN IF NOT EXISTS updated_by uuid;

CREATE OR REPLACE FUNCTION public.stamp_updated_by() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN IF auth.uid() IS NOT NULL THEN NEW.updated_by := auth.uid(); END IF; RETURN NEW; END $$;
CREATE TRIGGER stamp_geofence_updated_by BEFORE INSERT OR UPDATE ON public.geofences FOR EACH ROW EXECUTE FUNCTION public.stamp_updated_by();
CREATE TRIGGER stamp_gps_settings_updated_by BEFORE INSERT OR UPDATE ON public.gps_settings FOR EACH ROW EXECUTE FUNCTION public.stamp_updated_by();

CREATE OR REPLACE FUNCTION public.prevent_self_classification_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND OLD.id = public.my_employee_id()
     AND (NEW.classification IS DISTINCT FROM OLD.classification OR NEW.attendance_location_mode IS DISTINCT FROM OLD.attendance_location_mode) THEN
    RAISE EXCEPTION 'You cannot change your own attendance category; ask another HR admin';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER prevent_self_classification_change BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.prevent_self_classification_change();

CREATE OR REPLACE FUNCTION public.prevent_self_geofence_assignment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE me text := public.my_employee_id();
BEGIN
  IF auth.uid() IS NOT NULL AND me IS NOT NULL AND (
     (TG_OP <> 'INSERT' AND OLD.employee_id = me) OR (TG_OP <> 'DELETE' AND NEW.employee_id = me)) THEN
    RAISE EXCEPTION 'You cannot change your own work-location assignment; ask another HR admin';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER prevent_self_geofence_assignment BEFORE INSERT OR UPDATE OR DELETE ON public.geofence_assignments FOR EACH ROW EXECUTE FUNCTION public.prevent_self_geofence_assignment();

DO $$ DECLARE d text; BEGIN
  SELECT pg_get_functiondef('public.attendance_punch_geo(text,text,double precision,double precision,double precision,timestamp with time zone,text,text)'::regprocedure) INTO d;
  IF position($n$IF reason IS NOT NULL AND policy='review' THEN$n$ IN d) = 0 THEN RAISE EXCEPTION 'punch function anchor not found'; END IF;
  d := replace(d, $n$IF reason IS NOT NULL AND policy='review' THEN$n$,
    $r$IF reason IS NULL AND public.has_role(auth.uid(),'hr_admin') AND (s.updated_by = auth.uid() OR g.updated_by = auth.uid()) THEN reason:='Location rules last changed by this HR admin; independent review required'; policy:='review'; END IF; IF reason IS NOT NULL AND policy='review' THEN$r$);
  EXECUTE d;
END $$;

CREATE POLICY active_leave_policy_write ON public.leave_policies AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.member_company_active(company_id) AND public.company_entitled(company_id,'leave'))
  WITH CHECK (public.member_company_active(company_id) AND public.company_entitled(company_id,'leave'));
DROP POLICY IF EXISTS active_leave_policy_write ON public.leave_policies;
CREATE POLICY active_leave_policy_insert ON public.leave_policies AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.member_company_active(company_id) AND public.company_entitled(company_id,'leave'));
CREATE POLICY active_leave_policy_update ON public.leave_policies AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.member_company_active(company_id) AND public.company_entitled(company_id,'leave'))
  WITH CHECK (public.member_company_active(company_id) AND public.company_entitled(company_id,'leave'));
CREATE POLICY active_leave_policy_delete ON public.leave_policies AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.member_company_active(company_id));

CREATE POLICY active_shift_policy_insert ON public.shift_policies AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.member_company_active(company_id) AND public.company_entitled(company_id,'attendance'));
CREATE POLICY active_shift_policy_update ON public.shift_policies AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.member_company_active(company_id) AND public.company_entitled(company_id,'attendance'))
  WITH CHECK (public.member_company_active(company_id) AND public.company_entitled(company_id,'attendance'));
CREATE POLICY active_shift_policy_delete ON public.shift_policies AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.member_company_active(company_id));

CREATE OR REPLACE FUNCTION public.audit_leave_policy_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail)
  VALUES (NEW.company_id, auth.uid(), 'leave_policy_changed', 'leave_policy', NEW.company_id::text,
    jsonb_build_object('before', CASE WHEN TG_OP='UPDATE' THEN jsonb_build_object('monthly_credit',OLD.monthly_credit,'expiry',OLD.expiry,'maternity_days',OLD.maternity_days) END,
                       'after', jsonb_build_object('monthly_credit',NEW.monthly_credit,'expiry',NEW.expiry,'maternity_days',NEW.maternity_days)));
  RETURN NEW;
END $$;
CREATE TRIGGER audit_leave_policy_change AFTER INSERT OR UPDATE ON public.leave_policies FOR EACH ROW EXECUTE FUNCTION public.audit_leave_policy_change();

CREATE POLICY no_self_report_review ON public.confidential_reports AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (submitted_by IS DISTINCT FROM auth.uid()) WITH CHECK (submitted_by IS DISTINCT FROM auth.uid());