ALTER TABLE public.employees
  ADD COLUMN ess_access_disabled_at timestamptz,
  ADD COLUMN ess_access_updated_at timestamptz,
  ADD COLUMN ess_access_updated_by uuid;

COMMENT ON COLUMN public.employees.ess_access_disabled_at IS 'When set, this account cannot use ESS or organization data until HR reactivates access; employee and payroll records are preserved.';

CREATE OR REPLACE FUNCTION public.company_of(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ur.company_id
  FROM public.user_roles ur
  WHERE ur.user_id = _user_id
    AND (auth.uid() IS NULL OR _user_id = auth.uid() OR public.is_platform_staff(auth.uid()))
    AND (auth.uid() IS NULL OR public.verified_admin_aal())
    AND NOT EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.company_id = ur.company_id AND e.user_id = _user_id AND e.ess_access_disabled_at IS NOT NULL
    )
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.member_company_active(_company uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.companies c
    WHERE c.id = _company AND c.status IN ('active','trial') AND c.archived_at IS NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.company_id = _company AND e.user_id = auth.uid() AND e.ess_access_disabled_at IS NOT NULL
  )
$$;

CREATE OR REPLACE FUNCTION public.my_ess_access()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'state', CASE WHEN e.ess_access_disabled_at IS NOT NULL THEN 'deactivated' ELSE 'active' END,
    'employee_id', e.id,
    'company_id', e.company_id,
    'disabled_at', e.ess_access_disabled_at
  )
  FROM public.employees e
  WHERE e.user_id = auth.uid()
  LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION public.my_ess_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_ess_access() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_employee_profile()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_jsonb(e)
  FROM public.employees e
  JOIN public.companies c ON c.id = e.company_id
  WHERE e.user_id = auth.uid()
    AND e.ess_access_disabled_at IS NULL
    AND c.status IN ('active','trial') AND c.archived_at IS NULL
  LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION public.my_employee_profile() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_employee_profile() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_employee_ess_access(_employee_id text, _enabled boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _co uuid := public.company_of(auth.uid());
BEGIN
  IF _uid IS NULL OR _co IS NULL OR NOT public.has_role(_uid, 'hr_admin') THEN
    RAISE EXCEPTION 'Only HR Admin can change ESS access';
  END IF;
  IF NOT _enabled AND _employee_id = public.my_employee_id() THEN
    RAISE EXCEPTION 'You cannot deactivate your own ESS access';
  END IF;
  UPDATE public.employees
  SET ess_access_disabled_at = CASE WHEN _enabled THEN NULL ELSE coalesce(ess_access_disabled_at, now()) END,
      ess_access_updated_at = now(),
      ess_access_updated_by = _uid
  WHERE id = _employee_id AND company_id = _co;
  IF NOT FOUND THEN RAISE EXCEPTION 'Employee not found in your company'; END IF;
  IF NOT _enabled THEN
    UPDATE public.company_invitations
    SET revoked_at = coalesce(revoked_at, now())
    WHERE company_id = _co AND employee_id = _employee_id AND accepted_at IS NULL;
  END IF;
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail)
  VALUES (_co,_uid,CASE WHEN _enabled THEN 'employee.ess_activated' ELSE 'employee.ess_deactivated' END,'employee',_employee_id,jsonb_build_object('enabled',_enabled));
END
$$;

REVOKE EXECUTE ON FUNCTION public.set_employee_ess_access(text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_employee_ess_access(text,boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_company_invitation(_company uuid, _email text, _role app_role, _employee text DEFAULT NULL::text, _actor uuid DEFAULT NULL::uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _uid uuid := coalesce(_actor,auth.uid()); _token text; _inv public.company_invitations;
BEGIN
  IF _uid IS NULL OR (coalesce(auth.role(),'')<>'service_role' AND _uid IS DISTINCT FROM auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF NOT (public.is_platform_staff(_uid) OR (_company=public.company_of(_uid) AND public.has_role(_uid,'hr_admin'))) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.companies WHERE id=_company AND status IN ('active','trial','pending') AND archived_at IS NULL) THEN RAISE EXCEPTION 'This workspace is not available for invitations'; END IF;
  IF _email IS NULL OR length(_email)>255 OR trim(_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Enter a valid email address'; END IF;
  IF _employee IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee AND company_id=_company AND user_id IS NULL AND ess_access_disabled_at IS NULL) THEN RAISE EXCEPTION 'Employee must be an unlinked, ESS-active member of this company'; END IF;
  _token := encode(extensions.gen_random_bytes(24),'hex');
  INSERT INTO public.company_invitations(company_id,email,role,employee_id,created_by,token) VALUES(_company,_email,_role,_employee,_uid,_token) RETURNING * INTO _inv;
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(_company,_uid,'create_invitation','invitation',_inv.id::text,jsonb_build_object('email',_inv.email,'role',_role));
  RETURN jsonb_build_object('id',_inv.id,'token',_token,'expires_at',_inv.expires_at);
END
$$;

CREATE OR REPLACE FUNCTION public.resend_invitation(_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _inv public.company_invitations; _t text;
BEGIN
  SELECT * INTO _inv FROM public.company_invitations WHERE id=_id FOR UPDATE;
  IF NOT FOUND OR _inv.accepted_at IS NOT NULL OR _inv.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'Invitation not found, revoked or already accepted'; END IF;
  IF auth.uid() IS NULL OR NOT(public.is_platform_staff(auth.uid()) OR (_inv.company_id=public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'))) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.companies WHERE id=_inv.company_id AND status IN ('active','trial','pending') AND archived_at IS NULL) THEN RAISE EXCEPTION 'This workspace is not available for invitations'; END IF;
  IF _inv.employee_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.employees WHERE id=_inv.employee_id AND company_id=_inv.company_id AND ess_access_disabled_at IS NOT NULL) THEN RAISE EXCEPTION 'Reactivate ESS access before resending this invitation'; END IF;
  _t := encode(extensions.gen_random_bytes(24),'hex');
  UPDATE public.company_invitations SET token=encode(extensions.digest(_t,'sha256'),'hex'), token_hash=encode(extensions.digest(_t,'sha256'),'hex'), expires_at=now()+interval '48 hours' WHERE id=_id;
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id) VALUES(_inv.company_id,auth.uid(),'regenerate_invitation','invitation',_id::text);
  RETURN _t;
END
$$;

CREATE OR REPLACE FUNCTION public.accept_invitation(_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _inv public.company_invitations;
  _email text;
  _confirmed timestamptz;
  _uid uuid := auth.uid();
  _employee text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO _inv FROM public.company_invitations WHERE token_hash=encode(extensions.digest(_token,'sha256'),'hex') FOR UPDATE;
  IF NOT FOUND OR _inv.accepted_at IS NOT NULL OR _inv.revoked_at IS NOT NULL OR _inv.expires_at<=now() THEN RAISE EXCEPTION 'This invitation is invalid, used, revoked or expired'; END IF;
  SELECT email,email_confirmed_at INTO _email,_confirmed FROM auth.users WHERE id=_uid;
  IF lower(_email) IS DISTINCT FROM lower(_inv.email) THEN RAISE EXCEPTION 'Sign in with the invited email address'; END IF;
  IF _confirmed IS NULL THEN RAISE EXCEPTION 'Confirm your email address first, then open the invitation link again'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.companies WHERE id=_inv.company_id AND status IN ('active','trial') AND archived_at IS NULL) THEN RAISE EXCEPTION 'This workspace is not active. Contact your administrator'; END IF;
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_uid AND company_id<>_inv.company_id) THEN RAISE EXCEPTION 'This account already belongs to another company. Contact your administrator'; END IF;

  _employee := _inv.employee_id;
  IF _employee IS NULL AND _inv.role = 'employee' THEN
    SELECT e.id INTO _employee
    FROM public.employees e
    WHERE e.company_id=_inv.company_id AND lower(e.email)=lower(_inv.email) AND e.user_id IS NULL
    LIMIT 1;
  END IF;
  IF _employee IS NOT NULL AND EXISTS(SELECT 1 FROM public.employees e WHERE e.company_id=_inv.company_id AND id=_employee AND e.ess_access_disabled_at IS NOT NULL) THEN
    RAISE EXCEPTION 'ESS access is deactivated. Contact your HR administrator';
  END IF;

  INSERT INTO public.user_roles(user_id,company_id,role) VALUES(_uid,_inv.company_id,_inv.role) ON CONFLICT DO NOTHING;
  IF _employee IS NOT NULL THEN
    UPDATE public.employees SET user_id=_uid WHERE company_id=_inv.company_id AND id=_employee AND (user_id IS NULL OR user_id=_uid) AND ess_access_disabled_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'The invited employee account is no longer available'; END IF;
  END IF;
  UPDATE public.company_invitations SET accepted_at=now(),accepted_by=_uid WHERE id=_inv.id;
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(_inv.company_id,_uid,'accept_invitation','user',_uid::text,jsonb_build_object('role',_inv.role,'employee_id',_employee));
  RETURN _inv.company_id;
END
$$;