CREATE OR REPLACE FUNCTION public.auto_link_employee()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if new.email_confirmed_at is null then return new; end if;
  update public.employees set user_id = new.id
  where user_id is null and lower(email) = lower(new.email)
    and company_id in (select company_id from public.user_roles where user_id = new.id)
    and not exists (select 1 from public.employees where user_id = new.id);
  return new;
end $function$;

DROP TRIGGER IF EXISTS on_auth_user_confirm_link_employee ON auth.users;
CREATE TRIGGER on_auth_user_confirm_link_employee AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW WHEN (old.email_confirmed_at IS NULL AND new.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION public.auto_link_employee();

CREATE OR REPLACE FUNCTION public.company_entitled(_company uuid, _module text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (auth.uid() IS NULL OR _company = public.company_of(auth.uid()) OR public.is_platform_staff(auth.uid()))
  AND coalesce((SELECT c.status IN ('active','trial') FROM public.companies c WHERE c.id = _company), false) AND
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
$function$;