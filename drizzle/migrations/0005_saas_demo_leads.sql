ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
UPDATE public.companies SET is_demo = true WHERE name ILIKE '%relux%';

CREATE TABLE public.platform_staff (
  user_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_staff TO authenticated;
GRANT ALL ON public.platform_staff TO service_role;
ALTER TABLE public.platform_staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff see own staff row" ON public.platform_staff FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_platform_staff(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT exists (SELECT 1 FROM public.platform_staff WHERE user_id = _uid) $$;
REVOKE EXECUTE ON FUNCTION public.is_platform_staff(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_platform_staff(uuid) TO authenticated;

CREATE TABLE public.demo_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'demo',
  full_name text NOT NULL,
  company_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  industry text NOT NULL,
  employee_count text NOT NULL,
  demo_role text,
  message text,
  status text NOT NULL DEFAULT 'New',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_leads_kind_chk CHECK (kind IN ('demo','sales','book_demo')),
  CONSTRAINT demo_leads_status_chk CHECK (status IN ('New','Contacted','Qualified','Won','Lost')),
  CONSTRAINT demo_leads_len_chk CHECK (char_length(full_name) <= 100 AND char_length(company_name) <= 150 AND char_length(email) <= 255 AND char_length(phone) <= 30 AND char_length(coalesce(message,'')) <= 2000 AND char_length(coalesce(notes,'')) <= 2000)
);
GRANT SELECT, UPDATE ON public.demo_leads TO authenticated;
GRANT ALL ON public.demo_leads TO service_role;
ALTER TABLE public.demo_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Skapare staff read leads" ON public.demo_leads FOR SELECT TO authenticated USING (public.is_platform_staff(auth.uid()));
CREATE POLICY "Skapare staff update leads" ON public.demo_leads FOR UPDATE TO authenticated USING (public.is_platform_staff(auth.uid())) WITH CHECK (public.is_platform_staff(auth.uid()));
CREATE INDEX demo_leads_created_idx ON public.demo_leads (created_at DESC);

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.auto_link_employee() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.company_of(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.my_employee_id() FROM anon;