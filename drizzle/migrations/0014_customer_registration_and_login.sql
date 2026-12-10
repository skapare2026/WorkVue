ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_status_chk;
ALTER TABLE public.companies ADD CONSTRAINT companies_status_chk CHECK (status IN ('active','trial','pending','expired','suspended','cancelled'));
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS gstin text;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS industry text;

INSERT INTO public.subscription_plans (code, name, price_per_employee, min_monthly, implementation_fee, employee_limit, modules, sort)
VALUES ('enterprise', 'Enterprise', 0, 0, 0, 5000, '{}', 40) ON CONFLICT (code) DO NOTHING;

CREATE TABLE public.company_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL CHECK (length(company_name) BETWEEN 2 AND 150),
  industry text NOT NULL CHECK (length(industry) BETWEEN 2 AND 80),
  employee_strength integer NOT NULL CHECK (employee_strength BETWEEN 1 AND 100000),
  contact_person text NOT NULL CHECK (length(contact_person) BETWEEN 2 AND 100),
  designation text NOT NULL CHECK (length(designation) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 255),
  mobile text NOT NULL CHECK (length(mobile) BETWEEN 6 AND 20),
  address text NOT NULL CHECK (length(address) BETWEEN 5 AND 500),
  gstin text CHECK (gstin IS NULL OR gstin ~ '^[0-9A-Z]{15}$'),
  preferred_plan text NOT NULL CHECK (preferred_plan IN ('essential','professional','field_pro','enterprise')),
  requirements text CHECK (requirements IS NULL OR length(requirements) <= 2000),
  accepted_terms boolean NOT NULL CHECK (accepted_terms),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  company_id uuid REFERENCES public.companies(id),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.company_registrations TO anon, authenticated;
GRANT SELECT, UPDATE ON public.company_registrations TO authenticated;
GRANT ALL ON public.company_registrations TO service_role;
ALTER TABLE public.company_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone submits a pending registration" ON public.company_registrations FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending' AND company_id IS NULL AND reviewed_by IS NULL);
CREATE POLICY "Staff view registrations" ON public.company_registrations FOR SELECT TO authenticated USING (public.is_platform_staff(auth.uid()));
CREATE POLICY "Staff review registrations" ON public.company_registrations FOR UPDATE TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));

-- Account status gates every module entitlement
CREATE OR REPLACE FUNCTION public.company_entitled(_company uuid, _module text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT c.status IN ('active','trial') FROM public.companies c WHERE c.id = _company), false) AND
  CASE
    WHEN s.company_id IS NULL THEN public.module_enabled(_company, _module)
    ELSE (s.status = 'active' OR (s.status = 'trial' AND (s.trial_ends_on IS NULL OR s.trial_ends_on >= current_date)))
      AND (s.renewal_date IS NULL OR s.renewal_date >= current_date - 7)
      AND (p.code IS NULL OR cardinality(p.modules) = 0 OR _module = ANY (p.modules))
      AND public.module_enabled(_company, _module)
  END
  FROM (SELECT _company AS cid) x
  LEFT JOIN public.company_subscriptions s ON s.company_id = x.cid
  LEFT JOIN public.subscription_plans p ON p.code = s.plan
$$;

-- Sign-in check: is the signed-in user a member of this company code, and is it open?
CREATE OR REPLACE FUNCTION public.check_company_login(_code text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _c public.companies;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 'not_signed_in'; END IF;
  SELECT c.* INTO _c FROM public.companies c JOIN public.user_roles r ON r.company_id = c.id
    WHERE upper(c.company_code) = upper(trim(_code)) AND r.user_id = auth.uid() LIMIT 1;
  IF NOT FOUND THEN RETURN 'not_member'; END IF;
  IF _c.status IN ('suspended','cancelled') THEN RETURN 'suspended'; END IF;
  IF _c.status = 'expired' THEN RETURN 'expired'; END IF;
  IF _c.status = 'pending' THEN RETURN 'pending'; END IF;
  RETURN 'ok';
END $$;
REVOKE EXECUTE ON FUNCTION public.check_company_login(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.check_company_login(text) TO authenticated;

-- Resend: issue a fresh single-use token and expiry; old link stops working
CREATE OR REPLACE FUNCTION public.resend_invitation(_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _inv public.company_invitations; _t text := encode(gen_random_bytes(24), 'hex');
BEGIN
  SELECT * INTO _inv FROM public.company_invitations WHERE id = _id FOR UPDATE;
  IF NOT FOUND OR _inv.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'Invitation not found or already used'; END IF;
  IF NOT (public.is_platform_staff(auth.uid()) OR (_inv.company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(), 'hr_admin'))) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  UPDATE public.company_invitations SET token = _t, expires_at = now() + interval '7 days' WHERE id = _id;
  INSERT INTO public.audit_log (company_id, actor_id, action, entity, entity_id) VALUES (_inv.company_id, auth.uid(), 'resend_invitation', 'invitation', _id::text);
  RETURN _t;
END $$;
REVOKE EXECUTE ON FUNCTION public.resend_invitation(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.resend_invitation(uuid) TO authenticated;