DROP POLICY legal_identity_read ON public.legal_settings;
REVOKE SELECT ON public.legal_settings FROM anon, authenticated;
CREATE FUNCTION public.public_legal_identity() RETURNS TABLE(entity_name text, entity_confirmed boolean, registered_address text, cin text, gstin text, privacy_email text, support_email text, grievance_contact text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT s.entity_name,s.entity_confirmed,s.registered_address,s.cin,s.gstin,s.privacy_email,s.support_email,s.grievance_contact FROM public.legal_settings s WHERE s.id=true LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.public_legal_identity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_legal_identity() TO anon,authenticated,service_role;
COMMENT ON FUNCTION public.public_legal_identity() IS 'Public provider identity and explicitly designated public contacts only; deliberately excludes internal fields and future columns. No customer or employee contacts belong here.';