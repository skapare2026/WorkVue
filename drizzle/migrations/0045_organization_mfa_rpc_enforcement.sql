CREATE OR REPLACE FUNCTION public.company_of(_user_id uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT company_id FROM public.user_roles WHERE user_id=_user_id AND (auth.uid() IS NULL OR _user_id=auth.uid() OR public.is_platform_staff(auth.uid())) AND (auth.uid() IS NULL OR public.verified_admin_aal()) LIMIT 1
$$;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)
 AND (auth.uid() IS NULL OR _user_id=auth.uid() OR public.is_platform_staff(auth.uid()))
 AND (auth.uid() IS NULL OR public.verified_admin_aal())
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_uid AND role IN ('manager','technical_manager','hr_admin')) AND (auth.uid() IS NULL OR public.verified_admin_aal())
$$;
CREATE OR REPLACE FUNCTION public.is_finance_or_hr(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT (auth.uid() IS NULL OR _uid=auth.uid()) AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_uid AND role IN ('finance_manager','hr_admin')) AND (auth.uid() IS NULL OR public.verified_admin_aal())
$$;