CREATE TABLE public.company_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  subdomain text NOT NULL UNIQUE,
  hostname text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending_configuration' CHECK (status IN ('pending_configuration','pending_verification','active','failed','suspended')),
  is_primary boolean NOT NULL DEFAULT true,
  dns_verified_at timestamptz,
  https_verified_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (subdomain ~ '^[a-z0-9]([a-z0-9-]{0,40}[a-z0-9])?$')
);
CREATE INDEX company_domains_company_idx ON public.company_domains(company_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_domains TO authenticated;
GRANT ALL ON public.company_domains TO service_role;
ALTER TABLE public.company_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read domains" ON public.company_domains FOR SELECT TO authenticated USING ((select public.is_platform_staff((select auth.uid()))));
CREATE POLICY "Staff insert domains" ON public.company_domains FOR INSERT TO authenticated WITH CHECK ((select public.is_platform_staff((select auth.uid()))));
CREATE POLICY "Staff update domains" ON public.company_domains FOR UPDATE TO authenticated USING ((select public.is_platform_staff((select auth.uid())))) WITH CHECK ((select public.is_platform_staff((select auth.uid()))));
CREATE POLICY "Staff delete domains" ON public.company_domains FOR DELETE TO authenticated USING ((select public.is_platform_staff((select auth.uid()))));

CREATE OR REPLACE FUNCTION public.validate_company_domain() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.subdomain := lower(trim(NEW.subdomain));
  IF NEW.subdomain = ANY (ARRAY['admin','www','demo','api','support','app','mail','auth','login','status','help','docs','staff','static','cdn','billing']) THEN
    RAISE EXCEPTION 'The subdomain "%" is reserved', NEW.subdomain;
  END IF;
  NEW.hostname := NEW.subdomain || '.skapare.app';
  IF NEW.status = 'active' AND (NEW.dns_verified_at IS NULL OR NEW.https_verified_at IS NULL) THEN
    RAISE EXCEPTION 'A domain can be Active only after DNS and HTTPS are verified';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER company_domains_validate BEFORE INSERT OR UPDATE ON public.company_domains FOR EACH ROW EXECUTE FUNCTION public.validate_company_domain();

CREATE OR REPLACE FUNCTION public.resolve_tenant_host(_host text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((
    SELECT jsonb_build_object('status', d.status, 'company_id', CASE WHEN d.status = 'active' AND c.status IN ('active','trial') THEN c.id END,
      'name', CASE WHEN d.status = 'active' AND c.status IN ('active','trial') THEN c.name END,
      'logo_url', CASE WHEN d.status = 'active' AND c.status IN ('active','trial') THEN c.logo_url END,
      'is_demo', c.is_demo)
    FROM public.company_domains d JOIN public.companies c ON c.id = d.company_id
    WHERE d.hostname = lower(trim(_host)) LIMIT 1), jsonb_build_object('status','unknown'))
$$;
REVOKE EXECUTE ON FUNCTION public.resolve_tenant_host(text) FROM public;
GRANT EXECUTE ON FUNCTION public.resolve_tenant_host(text) TO anon, authenticated, service_role;