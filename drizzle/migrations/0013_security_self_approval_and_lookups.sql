CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
    and (auth.uid() is null or _user_id = auth.uid() or public.is_platform_staff(auth.uid()))
$$;
CREATE OR REPLACE FUNCTION public.company_of(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select company_id from public.user_roles
  where user_id = _user_id
    and (auth.uid() is null or _user_id = auth.uid() or public.is_platform_staff(auth.uid()))
  limit 1
$$;
CREATE OR REPLACE FUNCTION public.module_enabled(_company uuid, _module text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT enabled FROM public.company_modules WHERE company_id = _company AND module = _module), true)
  WHERE auth.uid() IS NULL OR _company = public.company_of(auth.uid()) OR public.is_platform_staff(auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.company_of(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.company_of(uuid) TO authenticated;

DROP POLICY IF EXISTS "Staff review leave" ON public.leave_requests;
CREATE POLICY "Staff review leave" ON public.leave_requests FOR UPDATE TO authenticated
USING (company_id = public.company_of(auth.uid()) AND public.is_staff(auth.uid()) AND employee_id IS DISTINCT FROM public.my_employee_id() AND requested_by IS DISTINCT FROM auth.uid())
WITH CHECK (company_id = public.company_of(auth.uid()) AND public.is_staff(auth.uid()) AND employee_id IS DISTINCT FROM public.my_employee_id() AND requested_by IS DISTINCT FROM auth.uid());

DROP POLICY IF EXISTS "HR admins review regularizations" ON public.regularization_requests;
CREATE POLICY "HR admins review regularizations" ON public.regularization_requests FOR UPDATE TO authenticated
USING (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(), 'hr_admin') AND employee_id IS DISTINCT FROM public.my_employee_id() AND requested_by IS DISTINCT FROM auth.uid())
WITH CHECK (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(), 'hr_admin') AND employee_id IS DISTINCT FROM public.my_employee_id() AND requested_by IS DISTINCT FROM auth.uid());

DROP POLICY IF EXISTS "Signed-in users view plans" ON public.subscription_plans;
CREATE POLICY "Members view own plan" ON public.subscription_plans FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.company_subscriptions s WHERE s.plan = subscription_plans.code AND s.company_id = public.company_of(auth.uid())));