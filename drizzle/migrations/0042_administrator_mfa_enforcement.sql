CREATE TABLE public.mfa_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);
CREATE INDEX mfa_recovery_codes_user_idx ON public.mfa_recovery_codes(user_id);
GRANT ALL ON public.mfa_recovery_codes TO service_role;
ALTER TABLE public.mfa_recovery_codes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.mfa_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event text NOT NULL,
  success boolean NOT NULL DEFAULT false,
  ip text,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mfa_events_user_time_idx ON public.mfa_events(user_id, created_at DESC);
GRANT SELECT ON public.mfa_events TO authenticated;
GRANT ALL ON public.mfa_events TO service_role;
ALTER TABLE public.mfa_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Verified platform staff read MFA events" ON public.mfa_events FOR SELECT TO authenticated
  USING ((SELECT public.is_platform_staff((SELECT auth.uid()))) AND (SELECT public.verified_admin_aal()));

ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS employee_mfa_required boolean NOT NULL DEFAULT false;

-- True when the role is held in a real (non-demo) company and therefore needs the second factor.
CREATE OR REPLACE FUNCTION public.role_needs_mfa(_uid uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles ur LEFT JOIN public.companies c ON c.id=ur.company_id
                 WHERE ur.user_id=_uid AND ur.role=_role AND NOT coalesce(c.is_demo,false))
$$;
REVOKE ALL ON FUNCTION public.role_needs_mfa(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.role_needs_mfa(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
    and (auth.uid() is null or _user_id = auth.uid() or public.is_platform_staff(auth.uid()))
    and (_role not in ('hr_admin','finance_manager') or auth.uid() is null or _user_id <> auth.uid()
         or public.verified_admin_aal() or not public.role_needs_mfa(_user_id, _role))
$function$;

CREATE OR REPLACE FUNCTION public.is_finance_or_hr(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT (auth.uid() IS NULL OR _uid = auth.uid())
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('finance_manager','hr_admin'))
    AND (auth.uid() IS NULL OR public.verified_admin_aal()
         OR NOT (public.role_needs_mfa(_uid,'hr_admin') OR public.role_needs_mfa(_uid,'finance_manager')))
$function$;

CREATE OR REPLACE FUNCTION public.is_staff(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  select exists (select 1 from public.user_roles where user_id = _uid and role in ('manager','technical_manager'))
      or (exists (select 1 from public.user_roles where user_id = _uid and role = 'hr_admin')
          and (auth.uid() is null or _uid <> auth.uid() or public.verified_admin_aal() or not public.role_needs_mfa(_uid,'hr_admin')))
$function$;

-- Whether the signed-in user must complete the second factor before using the app.
CREATE OR REPLACE FUNCTION public.my_mfa_requirement() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid := auth.uid(); _label text;
BEGIN
  IF _uid IS NULL THEN RETURN jsonb_build_object('required',false); END IF;
  IF public.is_platform_staff(_uid) THEN _label := 'Super Admin';
  ELSIF public.role_needs_mfa(_uid,'hr_admin') THEN _label := 'HR Admin';
  ELSIF public.role_needs_mfa(_uid,'finance_manager') THEN _label := 'Finance Manager';
  ELSIF EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.companies c ON c.id=ur.company_id
                WHERE ur.user_id=_uid AND NOT c.is_demo AND c.employee_mfa_required) THEN _label := 'Employee';
  END IF;
  RETURN jsonb_build_object('required', _label IS NOT NULL, 'account', coalesce(_label,'Account'));
END $$;
REVOKE ALL ON FUNCTION public.my_mfa_requirement() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_mfa_requirement() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_employee_mfa_required(_on boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _company uuid;
BEGIN
  IF NOT public.verified_admin_aal() THEN RAISE EXCEPTION 'Verify your second factor first'; END IF;
  SELECT ur.company_id INTO _company FROM public.user_roles ur JOIN public.companies c ON c.id=ur.company_id
   WHERE ur.user_id=auth.uid() AND ur.role='hr_admin' AND NOT c.is_demo LIMIT 1;
  IF _company IS NULL THEN RAISE EXCEPTION 'HR Admin only'; END IF;
  UPDATE public.companies SET employee_mfa_required=_on WHERE id=_company;
  INSERT INTO public.mfa_events(user_id,event,success,detail) VALUES (auth.uid(),'employee_policy',true,CASE WHEN _on THEN 'required' ELSE 'optional' END);
  RETURN _on;
END $$;
REVOKE ALL ON FUNCTION public.set_employee_mfa_required(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_employee_mfa_required(boolean) TO authenticated;