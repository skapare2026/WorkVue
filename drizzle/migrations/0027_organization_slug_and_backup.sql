CREATE TABLE public.org_backup_20261127 AS
  SELECT 'company'::text AS kind, to_jsonb(c) AS row_data, now() AS backed_up_at FROM public.companies c
  UNION ALL SELECT 'user_role', to_jsonb(r), now() FROM public.user_roles r
  UNION ALL SELECT 'subscription', to_jsonb(s), now() FROM public.company_subscriptions s;
GRANT SELECT ON public.org_backup_20261127 TO authenticated;
GRANT ALL ON public.org_backup_20261127 TO service_role;
ALTER TABLE public.org_backup_20261127 ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform staff read org backup" ON public.org_backup_20261127 FOR SELECT TO authenticated
  USING ((select public.is_platform_staff((select auth.uid()))));

ALTER TABLE public.companies ADD COLUMN slug text;
UPDATE public.companies c SET slug = d.subdomain FROM public.company_domains d
  WHERE d.company_id = c.id AND c.slug IS NULL;
UPDATE public.companies SET slug = lower(regexp_replace(company_code,'[^a-zA-Z0-9]+','-','g')) WHERE slug IS NULL;
CREATE UNIQUE INDEX companies_slug_key ON public.companies (slug);
ALTER TABLE public.companies ADD CONSTRAINT companies_slug_format CHECK (slug IS NULL OR slug ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$');