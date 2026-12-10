CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Membership is granted only via approved registration or token invitation (accept_invitation).
  RETURN new;
END $$;

CREATE TABLE IF NOT EXISTS public.tenant_fix_backup (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  company_id uuid NOT NULL,
  role public.app_role NOT NULL,
  employee_id text,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_fix_backup TO authenticated;
GRANT ALL ON public.tenant_fix_backup TO service_role;
ALTER TABLE public.tenant_fix_backup ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform staff read tenant fix backup" ON public.tenant_fix_backup FOR SELECT TO authenticated USING ((select public.is_platform_staff((select auth.uid()))));