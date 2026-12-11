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
    AND public.verified_admin_aal()
    AND public.company_entitled(e.company_id,'self_service')
  LIMIT 1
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
    IF (SELECT count(*) FROM public.employees e WHERE e.company_id=_inv.company_id AND lower(e.email)=lower(_inv.email) AND e.user_id IS NULL) > 1 THEN
      RAISE EXCEPTION 'Multiple unlinked employees match this email. Ask HR to link the correct record';
    END IF;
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
    PERFORM set_config('workvue.employee_link_authorized','on',true);
    UPDATE public.employees SET user_id=_uid WHERE company_id=_inv.company_id AND id=_employee AND (user_id IS NULL OR user_id=_uid) AND ess_access_disabled_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'The invited employee account is no longer available'; END IF;
  END IF;
  UPDATE public.company_invitations SET accepted_at=now(),accepted_by=_uid WHERE id=_inv.id;
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(_inv.company_id,_uid,'accept_invitation','user',_uid::text,jsonb_build_object('role',_inv.role,'employee_id',_employee));
  RETURN _inv.company_id;
END
$$;