CREATE POLICY "Entitled read: attendance" ON public.attendance_records AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'attendance'));
CREATE POLICY "Entitled read: gps settings" ON public.gps_settings AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'field'));
CREATE POLICY "Entitled read: geofences" ON public.geofences AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'field'));
CREATE POLICY "Entitled read: cash book" ON public.cashbook_entries AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'cashbook'));
CREATE POLICY "Entitled read: cash periods" ON public.cashbook_periods AS RESTRICTIVE FOR SELECT TO authenticated USING (public.company_entitled(company_id, 'cashbook'));

CREATE OR REPLACE FUNCTION public.attendance_punch(_employee_id text, _kind text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare _co uuid := public.company_of(auth.uid());
  _now timestamp := (now() at time zone 'Asia/Kolkata');
begin
  if _co is null then raise exception 'Not a company member'; end if;
  if not public.company_entitled(_co, 'attendance') then raise exception 'Workspace is suspended or attendance is not included in the subscription'; end if;
  if not exists (select 1 from public.employees where id = _employee_id and company_id = _co and status = 'Active') then raise exception 'Employee not found or inactive'; end if;
  if not (public.is_staff(auth.uid()) or _employee_id = public.my_employee_id()) then raise exception 'You can only check in for yourself'; end if;
  if _kind = 'in' then
    insert into public.attendance_records (company_id, employee_id, work_date, check_in)
    values (_co, _employee_id, _now::date, _now::time(0))
    on conflict (employee_id, work_date) do update set check_in = coalesce(attendance_records.check_in, excluded.check_in);
  elsif _kind = 'out' then
    update public.attendance_records set check_out = _now::time(0)
    where employee_id = _employee_id and work_date = _now::date and check_in is not null;
    if not found then raise exception 'No check-in today'; end if;
  else raise exception 'Invalid punch type'; end if;
end $function$;