CREATE TABLE public.workspace_mapping_backup_20261208 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_table text NOT NULL,
  row_data jsonb NOT NULL,
  backed_up_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.workspace_mapping_backup_20261208 TO service_role;
ALTER TABLE public.workspace_mapping_backup_20261208 ENABLE ROW LEVEL SECURITY;

INSERT INTO public.workspace_mapping_backup_20261208(source_table,row_data)
SELECT 'companies',to_jsonb(c) FROM public.companies c WHERE c.id IN ('cadd9271-d51a-4d36-a371-9907bb55a98f','ead784b0-077f-49d3-ab75-cc7a6fe08e33');
INSERT INTO public.workspace_mapping_backup_20261208(source_table,row_data)
SELECT 'company_domains',to_jsonb(d) FROM public.company_domains d WHERE d.hostname IN ('hr.skapare.app','skapare.skapare.app');
INSERT INTO public.workspace_mapping_backup_20261208(source_table,row_data)
SELECT 'company_registrations',to_jsonb(r) FROM public.company_registrations r WHERE r.id IN ('f4edf59f-f990-4799-972f-d3b693116c9f','072882a1-8051-414c-8f77-d03fc722820d');

UPDATE public.company_domains d
SET company_id='ead784b0-077f-49d3-ab75-cc7a6fe08e33', notes='Mapped to the active Skapare workspace on 2026-12-08; existing DNS and HTTPS verification retained.'
WHERE d.hostname='hr.skapare.app'
  AND d.company_id='cadd9271-d51a-4d36-a371-9907bb55a98f'
  AND EXISTS(SELECT 1 FROM public.companies c WHERE c.id='ead784b0-077f-49d3-ab75-cc7a6fe08e33' AND c.status='active' AND c.archived_at IS NULL);
UPDATE public.companies SET slug='skapare-in' WHERE id='ead784b0-077f-49d3-ab75-cc7a6fe08e33' AND slug IS NULL;
UPDATE public.company_registrations SET company_id='ead784b0-077f-49d3-ab75-cc7a6fe08e33' WHERE id='f4edf59f-f990-4799-972f-d3b693116c9f' AND status='approved' AND company_id IS NULL;
UPDATE public.company_registrations SET company_id='cadd9271-d51a-4d36-a371-9907bb55a98f' WHERE id='072882a1-8051-414c-8f77-d03fc722820d' AND status='approved' AND company_id IS NULL AND EXISTS(SELECT 1 FROM public.companies c WHERE c.id='cadd9271-d51a-4d36-a371-9907bb55a98f');

CREATE TABLE public.workspace_resolution_failures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hostname text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('invalid_subdomain','reserved_subdomain','pending_approval','pending_configuration','pending_verification','verification_failed','suspended_workspace','inactive_organization','inactive_subscription','unavailable','lookup_error')),
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  occurrences integer NOT NULL DEFAULT 1 CHECK (occurrences > 0),
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  last_error text NOT NULL DEFAULT '',
  UNIQUE(hostname,reason)
);
CREATE INDEX workspace_resolution_failures_company_idx ON public.workspace_resolution_failures(company_id);
CREATE INDEX workspace_resolution_failures_seen_idx ON public.workspace_resolution_failures(last_seen_at DESC);
GRANT SELECT ON public.workspace_resolution_failures TO authenticated;
GRANT ALL ON public.workspace_resolution_failures TO service_role;
ALTER TABLE public.workspace_resolution_failures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform staff read workspace resolution failures" ON public.workspace_resolution_failures FOR SELECT TO authenticated USING ((SELECT public.is_platform_staff((SELECT auth.uid()))));
CREATE POLICY platform_second_factor ON public.workspace_resolution_failures FOR ALL TO authenticated USING ((NOT (SELECT public.is_platform_staff((SELECT auth.uid())))) OR (SELECT public.verified_admin_aal())) WITH CHECK ((NOT (SELECT public.is_platform_staff((SELECT auth.uid())))) OR (SELECT public.verified_admin_aal()));

CREATE OR REPLACE FUNCTION public.record_workspace_resolution_failure(_host text,_reason text,_company uuid DEFAULT NULL,_error text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _hostname text := lower(trim(trailing '.' from coalesce(_host,'')));
BEGIN
  IF length(_hostname)>253 OR _hostname !~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*\.skapare\.app$' THEN RETURN; END IF;
  IF _reason NOT IN ('invalid_subdomain','reserved_subdomain','pending_approval','pending_configuration','pending_verification','verification_failed','suspended_workspace','inactive_organization','inactive_subscription','unavailable','lookup_error') THEN RETURN; END IF;
  INSERT INTO public.workspace_resolution_failures(hostname,reason,company_id,last_error)
  VALUES(_hostname,_reason,_company,left(coalesce(_error,''),200))
  ON CONFLICT(hostname,reason) DO UPDATE SET occurrences=public.workspace_resolution_failures.occurrences+1,last_seen_at=now(),company_id=excluded.company_id,last_error=excluded.last_error;
END $$;
REVOKE ALL ON FUNCTION public.record_workspace_resolution_failure(text,text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_workspace_resolution_failure(text,text,uuid,text) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.resolve_tenant_host(_host text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public AS $$
DECLARE
  _hostname text := lower(trim(trailing '.' from coalesce(_host,'')));
  _r record;
  _ok boolean;
  _reason text;
  _warning text := NULL;
BEGIN
  SELECT d.id AS domain_id,d.company_id,d.status AS domain_status,c.name,c.logo_url,c.company_code,c.is_demo,c.status AS company_status,c.archived_at,s.status AS subscription_status,s.trial_ends_on,s.renewal_date
  INTO _r FROM public.company_domains d JOIN public.companies c ON c.id=d.company_id LEFT JOIN public.company_subscriptions s ON s.company_id=c.id
  WHERE d.hostname=_hostname LIMIT 1;
  IF NOT FOUND THEN
    PERFORM public.record_workspace_resolution_failure(_hostname,'invalid_subdomain');
    RETURN jsonb_build_object('status','unknown','reason','invalid_subdomain');
  END IF;
  _ok := _r.domain_status='active' AND _r.company_status IN ('active','trial') AND _r.archived_at IS NULL;
  _reason := CASE
    WHEN _r.company_status='pending' THEN 'pending_approval'
    WHEN _r.company_status='expired' THEN 'inactive_subscription'
    WHEN _r.company_status IN ('suspended','cancelled') OR _r.domain_status='suspended' THEN 'suspended_workspace'
    WHEN _r.company_status='archived' OR _r.archived_at IS NOT NULL THEN 'inactive_organization'
    WHEN _r.domain_status='pending_configuration' THEN 'pending_configuration'
    WHEN _r.domain_status='pending_verification' THEN 'pending_verification'
    WHEN _r.domain_status='failed' THEN 'verification_failed'
    WHEN NOT _ok THEN 'unavailable'
    ELSE 'ok'
  END;
  IF NOT _ok THEN PERFORM public.record_workspace_resolution_failure(_hostname,_reason,_r.company_id); END IF;
  IF _ok AND (_r.subscription_status IN ('past_due','cancelled') OR (_r.subscription_status='trial' AND _r.trial_ends_on<current_date) OR (_r.subscription_status='active' AND _r.renewal_date<current_date-7)) THEN _warning := 'inactive_subscription'; END IF;
  RETURN jsonb_build_object(
    'status',_r.domain_status,
    'reason',_reason,
    'warning',_warning,
    'company_id',CASE WHEN _ok THEN _r.company_id END,
    'company_code',CASE WHEN _ok THEN _r.company_code END,
    'name',CASE WHEN _ok THEN _r.name END,
    'logo_url',CASE WHEN _ok THEN _r.logo_url END,
    'is_demo',CASE WHEN _ok THEN _r.is_demo END
  );
END $$;
REVOKE ALL ON FUNCTION public.resolve_tenant_host(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_tenant_host(text) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.provision_company_workspace(_company uuid,_subdomain text,_actor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  _base text := lower(trim(coalesce(_subdomain,'')));
  _candidate text;
  _n integer := 1;
  _domain public.company_domains;
  _reserved constant text[] := ARRAY['admin','www','demo','api','support','app','mail','auth','login','status','help','docs','staff','static','cdn','billing'];
BEGIN
  IF _actor IS NULL OR (coalesce(auth.role(),'')<>'service_role' AND (_actor IS DISTINCT FROM auth.uid() OR NOT public.verified_admin_aal())) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF NOT public.is_platform_staff(_actor) THEN RAISE EXCEPTION 'Skapare staff only'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.companies c WHERE c.id=_company AND c.status IN ('active','trial') AND c.archived_at IS NULL AND NOT c.is_demo) THEN RAISE EXCEPTION 'An active, non-demo company is required'; END IF;
  SELECT * INTO _domain FROM public.company_domains WHERE company_id=_company ORDER BY is_primary DESC,created_at LIMIT 1;
  IF FOUND THEN RETURN jsonb_build_object('hostname',_domain.hostname,'subdomain',_domain.subdomain,'status',_domain.status); END IF;
  _base := regexp_replace(_base,'[^a-z0-9-]+','-','g');
  _base := trim(both '-' from _base);
  IF _base='' OR _base=ANY(_reserved) THEN _base := 'workspace'; END IF;
  _base := left(_base,40);
  _base := trim(both '-' from _base);
  PERFORM pg_advisory_xact_lock(hashtextextended(_base,0));
  LOOP
    _candidate := CASE WHEN _n=1 THEN _base ELSE left(_base,38)||'-'||_n::text END;
    BEGIN
      INSERT INTO public.company_domains(company_id,subdomain,hostname,status,notes) VALUES(_company,_candidate,'pending','pending_configuration','Created automatically during customer approval; DNS and HTTPS verification required.') RETURNING * INTO _domain;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      _n := _n+1;
      IF _n>100 THEN RAISE EXCEPTION 'No unique workspace subdomain is available'; END IF;
    END;
  END LOOP;
  UPDATE public.companies SET slug=coalesce(slug,_domain.subdomain) WHERE id=_company;
  INSERT INTO public.audit_log(company_id,actor_id,action,entity,entity_id,detail) VALUES(_company,_actor,'provision_workspace','company_domain',_domain.id::text,jsonb_build_object('hostname',_domain.hostname,'status',_domain.status));
  RETURN jsonb_build_object('hostname',_domain.hostname,'subdomain',_domain.subdomain,'status',_domain.status);
END $$;
REVOKE ALL ON FUNCTION public.provision_company_workspace(uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.provision_company_workspace(uuid,text,uuid) TO authenticated,service_role;
COMMENT ON TABLE public.workspace_resolution_failures IS 'Aggregated public-host resolution failures for staff troubleshooting; no credentials, tokens or customer records.';
COMMENT ON TABLE public.workspace_mapping_backup_20261208 IS 'Pre-repair backup of the affected Skapare organization, registration and domain mappings; service role only.';