CREATE POLICY "Entitled read: regularization" ON public.regularization_requests AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'attendance'));
CREATE POLICY "Entitled read: claims" ON public.claims AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'claims'));
CREATE POLICY "Entitled read: leave" ON public.leave_requests AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'leave'));
CREATE POLICY "Entitled read: employees" ON public.employees AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'employees'));
CREATE POLICY "Entitled read: points" ON public.location_points AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'field'));
CREATE POLICY "Entitled read: sessions" ON public.tracking_sessions AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'field'));

CREATE OR REPLACE FUNCTION public.is_platform_staff(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (auth.uid() IS NULL OR _uid = auth.uid()) AND exists (SELECT 1 FROM public.platform_staff WHERE user_id = _uid) $$;

CREATE OR REPLACE FUNCTION public.is_finance_or_hr(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (auth.uid() IS NULL OR _uid = auth.uid()) AND exists (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('finance_manager','hr_admin')) $$;

CREATE OR REPLACE FUNCTION public.is_reviewer(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (auth.uid() IS NULL OR _uid = auth.uid()) AND exists (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('finance_manager','hr_admin','technical_manager','manager')) $$;

CREATE OR REPLACE FUNCTION public.prevent_self_employee_status_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id = auth.uid() THEN
      RAISE EXCEPTION 'You cannot create an employee record linked to your own account';
    END IF;
  ELSIF (OLD.user_id = auth.uid() OR NEW.user_id = auth.uid())
     AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.user_id IS DISTINCT FROM OLD.user_id
          OR NEW.classification IS DISTINCT FROM OLD.classification) THEN
    RAISE EXCEPTION 'You cannot change the status, classification or account link of your own employee record';
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  SELECT tgname INTO t FROM pg_trigger WHERE tgrelid='public.employees'::regclass AND tgfoid='public.prevent_self_employee_status_change'::regproc LIMIT 1;
  IF t IS NOT NULL THEN EXECUTE format('DROP TRIGGER %I ON public.employees', t); END IF;
END $$;
CREATE TRIGGER prevent_self_employee_status_change BEFORE INSERT OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.prevent_self_employee_status_change();