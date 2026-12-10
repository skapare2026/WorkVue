ALTER TABLE public.company_invitations ADD COLUMN IF NOT EXISTS token_hash text, ADD COLUMN IF NOT EXISTS revoked_at timestamptz;
UPDATE public.company_invitations SET token_hash = encode(extensions.digest(token, 'sha256'), 'hex'), token = encode(extensions.digest(token, 'sha256'), 'hex') WHERE token_hash IS NULL;
ALTER TABLE public.company_invitations ALTER COLUMN expires_at SET DEFAULT (now() + interval '48 hours'), ALTER COLUMN token SET DEFAULT encode(extensions.gen_random_bytes(24), 'hex');
COMMENT ON COLUMN public.company_invitations.token IS 'DEPRECATED: compatibility hash only; token_hash is used for acceptance. Raw invitation tokens are never persisted.';
CREATE UNIQUE INDEX IF NOT EXISTS company_invitations_token_hash_idx ON public.company_invitations(token_hash);
UPDATE public.company_invitations i SET revoked_at = now() WHERE i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now() AND EXISTS (SELECT 1 FROM public.company_invitations newer WHERE newer.company_id=i.company_id AND lower(trim(newer.email))=lower(trim(i.email)) AND newer.role=i.role AND newer.accepted_at IS NULL AND newer.expires_at>now() AND (newer.created_at,newer.id)>(i.created_at,i.id));
CREATE INDEX IF NOT EXISTS company_invitations_active_lookup_idx ON public.company_invitations(company_id, lower(email), role) WHERE accepted_at IS NULL AND revoked_at IS NULL;
CREATE OR REPLACE FUNCTION public.guard_company_invitation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 NEW.email := lower(trim(NEW.email));
 IF TG_OP='INSERT' THEN
  NEW.token_hash := encode(extensions.digest(NEW.token,'sha256'),'hex'); NEW.token := NEW.token_hash;
  NEW.expires_at := now()+interval '48 hours';
 ELSIF NEW.token IS DISTINCT FROM OLD.token THEN
  NEW.token_hash := encode(extensions.digest(NEW.token,'sha256'),'hex'); NEW.token := NEW.token_hash;
 END IF;
 IF NEW.accepted_at IS NULL AND NEW.revoked_at IS NULL AND NEW.expires_at>now() THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.company_id::text||NEW.email||NEW.role::text,0));
  IF EXISTS(SELECT 1 FROM public.company_invitations i WHERE i.company_id=NEW.company_id AND lower(i.email)=NEW.email AND i.role=NEW.role AND i.id<>NEW.id AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now()) THEN RAISE EXCEPTION 'An active invitation already exists for this email and role'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_company_invitation() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER secure_company_invitation BEFORE INSERT OR UPDATE ON public.company_invitations FOR EACH ROW EXECUTE FUNCTION public.guard_company_invitation();
CREATE OR REPLACE FUNCTION public.create_company_invitation(_company uuid,_email text,_role public.app_role,_employee text DEFAULT NULL,_actor uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid := coalesce(_actor,auth.uid()); _token text; _inv public.company_invitations;
BEGIN
 IF _uid IS NULL OR (coalesce(auth.role(),'')<>'service_role' AND _uid IS DISTINCT FROM auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 IF NOT (public.is_platform_staff(_uid) OR (_company=public.company_of(_uid) AND public.has_role(_uid,'hr_admin'))) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.companies WHERE id=_company AND status IN ('active','trial','pending') AND archived_at IS NULL) THEN RAISE EXCEPTION 'This workspace is not available for invitations'; END IF;
 IF _email IS NULL OR length(_email)>255 OR trim(_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Enter a valid email address'; END IF;
 IF _employee IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.employees WHERE id=_employee AND company_id=_company AND user_id IS NULL) THEN RAISE EXCEPTION 'Employee must be an unlinked member of this company'; END IF;
 _token := encode(extensions.gen_random_bytes(24),'hex');
 INSERT INTO public.company_invitations(company_id,email,role,employee_id,created_by,token) VALUES(_company,_email,_role,_employee,_uid,_token) RETURNING * INTO _inv;
 INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(_company,_uid,'create_invitation','invitation',_inv.id::text,jsonb_build_object('email',_inv.email,'role',_role));
 RETURN jsonb_build_object('id',_inv.id,'token',_token,'expires_at',_inv.expires_at);
END $$;
REVOKE ALL ON FUNCTION public.create_company_invitation(uuid,text,public.app_role,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_company_invitation(uuid,text,public.app_role,text,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.resend_invitation(_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _inv public.company_invitations; _t text;
BEGIN
 SELECT * INTO _inv FROM public.company_invitations WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR _inv.accepted_at IS NOT NULL OR _inv.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'Invitation not found, revoked or already accepted'; END IF;
 IF auth.uid() IS NULL OR NOT(public.is_platform_staff(auth.uid()) OR (_inv.company_id=public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'))) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.companies WHERE id=_inv.company_id AND status IN ('active','trial','pending') AND archived_at IS NULL) THEN RAISE EXCEPTION 'This workspace is not available for invitations'; END IF;
 _t := encode(extensions.gen_random_bytes(24),'hex');
 UPDATE public.company_invitations SET token=_t,expires_at=now()+interval '48 hours' WHERE id=_id;
 INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id) VALUES(_inv.company_id,auth.uid(),'regenerate_invitation','invitation',_id::text);
 RETURN _t;
END $$;
CREATE OR REPLACE FUNCTION public.revoke_company_invitation(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _inv public.company_invitations;
BEGIN
 SELECT * INTO _inv FROM public.company_invitations WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR _inv.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'Invitation not found or already accepted'; END IF;
 IF auth.uid() IS NULL OR NOT(public.is_platform_staff(auth.uid()) OR (_inv.company_id=public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'))) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 UPDATE public.company_invitations SET revoked_at=coalesce(revoked_at,now()) WHERE id=_id;
 INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id) VALUES(_inv.company_id,auth.uid(),'revoke_invitation','invitation',_id::text);
END $$;
REVOKE ALL ON FUNCTION public.revoke_company_invitation(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.revoke_company_invitation(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.accept_invitation(_token text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _inv public.company_invitations; _email text; _confirmed timestamptz; _uid uuid := auth.uid();
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT * INTO _inv FROM public.company_invitations WHERE token_hash=encode(extensions.digest(_token,'sha256'),'hex') FOR UPDATE;
 IF NOT FOUND OR _inv.accepted_at IS NOT NULL OR _inv.revoked_at IS NOT NULL OR _inv.expires_at<=now() THEN RAISE EXCEPTION 'This invitation is invalid, used, revoked or expired'; END IF;
 SELECT email,email_confirmed_at INTO _email,_confirmed FROM auth.users WHERE id=_uid;
 IF lower(_email) IS DISTINCT FROM lower(_inv.email) THEN RAISE EXCEPTION 'Sign in with the invited email address'; END IF;
 IF _confirmed IS NULL THEN RAISE EXCEPTION 'Confirm your email address first, then open the invitation link again'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.companies WHERE id=_inv.company_id AND status IN ('active','trial') AND archived_at IS NULL) THEN RAISE EXCEPTION 'This workspace is not active. Contact your administrator'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_uid AND company_id<>_inv.company_id) THEN RAISE EXCEPTION 'This account already belongs to another company. Contact your administrator'; END IF;
 INSERT INTO public.user_roles(user_id,company_id,role) VALUES(_uid,_inv.company_id,_inv.role) ON CONFLICT DO NOTHING;
 IF _inv.employee_id IS NOT NULL THEN
  UPDATE public.employees SET user_id=_uid WHERE company_id=_inv.company_id AND id=_inv.employee_id AND (user_id IS NULL OR user_id=_uid);
  IF NOT FOUND THEN RAISE EXCEPTION 'The invited employee account is no longer available'; END IF;
 END IF;
 UPDATE public.company_invitations SET accepted_at=now(),accepted_by=_uid WHERE id=_inv.id;
 INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(_inv.company_id,_uid,'accept_invitation','user',_uid::text,jsonb_build_object('role',_inv.role));
 RETURN _inv.company_id;
END $$;