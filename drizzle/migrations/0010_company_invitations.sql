CREATE TABLE public.company_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.app_role NOT NULL DEFAULT 'employee',
  employee_id text,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  created_by uuid NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.company_invitations (company_id);
GRANT SELECT, INSERT, DELETE ON public.company_invitations TO authenticated;
GRANT ALL ON public.company_invitations TO service_role;
ALTER TABLE public.company_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff or HR view invitations" ON public.company_invitations FOR SELECT TO authenticated USING (public.is_platform_staff(auth.uid()) OR (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(), 'hr_admin')));
CREATE POLICY "Staff or HR create invitations" ON public.company_invitations FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid() AND (public.is_platform_staff(auth.uid()) OR (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(), 'hr_admin'))));
CREATE POLICY "Staff or HR revoke invitations" ON public.company_invitations FOR DELETE TO authenticated USING (accepted_at IS NULL AND (public.is_platform_staff(auth.uid()) OR (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(), 'hr_admin'))));

CREATE OR REPLACE FUNCTION public.accept_invitation(_token text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _inv public.company_invitations; _email text; _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO _inv FROM public.company_invitations WHERE token = _token FOR UPDATE;
  IF NOT FOUND OR _inv.accepted_at IS NOT NULL OR _inv.expires_at < now() THEN RAISE EXCEPTION 'This invitation is invalid, used or expired'; END IF;
  SELECT email INTO _email FROM auth.users WHERE id = _uid;
  IF lower(_email) <> lower(_inv.email) THEN RAISE EXCEPTION 'Sign in with the invited email address (%)', _inv.email; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles r JOIN public.companies c ON c.id = r.company_id WHERE r.user_id = _uid AND r.company_id <> _inv.company_id AND NOT c.is_demo) THEN
    RAISE EXCEPTION 'This account already belongs to another customer company';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _uid AND company_id <> _inv.company_id;
  UPDATE public.employees SET user_id = NULL WHERE user_id = _uid AND company_id <> _inv.company_id;
  INSERT INTO public.user_roles (user_id, company_id, role) VALUES (_uid, _inv.company_id, _inv.role) ON CONFLICT DO NOTHING;
  IF _inv.employee_id IS NOT NULL THEN
    UPDATE public.employees SET user_id = _uid WHERE company_id = _inv.company_id AND id = _inv.employee_id AND user_id IS NULL;
  END IF;
  UPDATE public.company_invitations SET accepted_at = now(), accepted_by = _uid WHERE id = _inv.id;
  INSERT INTO public.audit_log (company_id, actor_id, action, entity, entity_id, detail) VALUES (_inv.company_id, _uid, 'accept_invitation', 'user', _uid::text, jsonb_build_object('role', _inv.role));
  RETURN _inv.company_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.accept_invitation(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.accept_invitation(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.auto_link_employee()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  update public.employees set user_id = new.id
  where user_id is null and lower(email) = lower(new.email)
    and company_id in (select company_id from public.user_roles where user_id = new.id)
    and not exists (select 1 from public.employees where user_id = new.id);
  return new;
end $$;