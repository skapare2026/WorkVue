CREATE UNIQUE INDEX IF NOT EXISTS employees_company_email_uniq ON public.employees (company_id, lower(email));

CREATE OR REPLACE FUNCTION public.next_employee_id()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _co uuid := public.company_of(auth.uid()); _p text; _n int;
BEGIN
  IF _co IS NULL OR NOT public.has_role(auth.uid(), 'hr_admin') THEN RAISE EXCEPTION 'not authorized'; END IF;
  SELECT upper(regexp_replace(coalesce(nullif(slug,''), company_code), '[^A-Za-z0-9]', '', 'g')) INTO _p FROM companies WHERE id = _co;
  SELECT coalesce(max((substring(id from length(_p) + 2))::int), 0) + 1 INTO _n
    FROM employees WHERE id ~ ('^' || _p || '-[0-9]+$');
  RETURN _p || '-' || lpad(_n::text, 3, '0');
END $$;
REVOKE EXECUTE ON FUNCTION public.next_employee_id() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.next_employee_id() TO authenticated;