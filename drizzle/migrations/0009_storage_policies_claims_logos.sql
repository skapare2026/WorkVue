CREATE POLICY "Claim bills upload by submitter" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'claim-bills'
  AND (storage.foldername(name))[1] = public.company_of(auth.uid())::text
  AND EXISTS (SELECT 1 FROM public.claims c WHERE c.id::text = (storage.foldername(name))[2] AND c.submitted_by = auth.uid() AND c.company_id = public.company_of(auth.uid()))
);
CREATE POLICY "Claim bills read when claim visible" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'claim-bills'
  AND (storage.foldername(name))[1] = public.company_of(auth.uid())::text
  AND EXISTS (SELECT 1 FROM public.claims c WHERE c.id::text = (storage.foldername(name))[2])
);
CREATE POLICY "Logos read by company" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'company-logos' AND ((storage.foldername(name))[1] = public.company_of(auth.uid())::text OR public.is_platform_staff(auth.uid()))
);
CREATE POLICY "Logos upload by HR or staff" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'company-logos' AND (((storage.foldername(name))[1] = public.company_of(auth.uid())::text AND public.has_role(auth.uid(),'hr_admin')) OR public.is_platform_staff(auth.uid()))
);
CREATE POLICY "Logos replace by HR or staff" ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'company-logos' AND (((storage.foldername(name))[1] = public.company_of(auth.uid())::text AND public.has_role(auth.uid(),'hr_admin')) OR public.is_platform_staff(auth.uid()))
);