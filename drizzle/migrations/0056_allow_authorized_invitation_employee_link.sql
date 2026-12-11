CREATE OR REPLACE FUNCTION public.prevent_self_employee_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND current_setting('workvue.employee_link_authorized', true) = 'on'
     AND OLD.user_id IS NULL AND NEW.user_id = auth.uid()
     AND NEW.status IS NOT DISTINCT FROM OLD.status
     AND NEW.classification IS NOT DISTINCT FROM OLD.classification THEN
    RETURN NEW;
  END IF;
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
    PERFORM set_config('workvue.employee_link_authorized','on',true);
    UPDATE public.employees SET user_id=_uid WHERE company_id=_inv.company_id AND id=_employee AND (user_id IS NULL OR user_id=_uid) AND ess_access_disabled_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'The invited employee account is no longer available'; END IF;
  END IF;
  UPDATE public.company_invitations SET accepted_at=now(),accepted_by=_uid WHERE id=_inv.id;
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(_inv.company_id,_uid,'accept_invitation','user',_uid::text,jsonb_build_object('role',_inv.role,'employee_id',_employee));
  RETURN _inv.company_id;
END
$$;