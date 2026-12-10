create or replace function public.is_staff(_uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _uid and role in ('hr_admin','manager','technical_manager'))
$$;
create or replace function public.my_employee_id() returns text language sql stable security definer set search_path = public as $$
  select id from public.employees where user_id = auth.uid() limit 1
$$;

create table public.shift_policies (
  company_id uuid primary key references public.companies(id) on delete cascade,
  start_time time not null default '10:00',
  end_time time not null default '19:00',
  grace_minutes int not null default 15,
  max_grace_per_cycle int not null default 3,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.shift_policies to authenticated;
grant all on public.shift_policies to service_role;
alter table public.shift_policies enable row level security;
create policy "Members view shift policy" on public.shift_policies for select to authenticated using (company_id = public.company_of(auth.uid()));
create policy "HR admins manage shift policy" on public.shift_policies for all to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'))
  with check (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'));
insert into public.shift_policies (company_id) values ('a0000000-0000-4000-8000-000000000001');

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id text not null,
  work_date date not null,
  check_in time,
  check_out time,
  auto_closed boolean not null default false,
  corrected_status text,
  correction_reason text,
  created_at timestamptz not null default now(),
  unique (employee_id, work_date)
);
grant select, insert, update, delete on public.attendance_records to authenticated;
grant all on public.attendance_records to service_role;
alter table public.attendance_records enable row level security;
create policy "Members view attendance" on public.attendance_records for select to authenticated using (company_id = public.company_of(auth.uid()));
create policy "HR admins manage attendance" on public.attendance_records for all to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'))
  with check (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'));

create table public.regularization_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id text not null,
  work_date date not null,
  reason text not null,
  status text not null default 'Pending',
  requested_by uuid not null default auth.uid(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.regularization_requests to authenticated;
grant all on public.regularization_requests to service_role;
alter table public.regularization_requests enable row level security;
create policy "View regularizations" on public.regularization_requests for select to authenticated
  using (company_id = public.company_of(auth.uid()) and (public.is_staff(auth.uid()) or employee_id = public.my_employee_id()));
create policy "Raise regularizations" on public.regularization_requests for insert to authenticated
  with check (company_id = public.company_of(auth.uid()) and requested_by = auth.uid() and status = 'Pending'
    and (public.is_staff(auth.uid()) or employee_id = public.my_employee_id()));
create policy "HR admins review regularizations" on public.regularization_requests for update to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'))
  with check (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'));

create table public.lop_proposals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id text not null,
  work_date date not null,
  days numeric(3,1) not null default 1,
  reason text not null,
  status text not null default 'Proposed',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (employee_id, work_date)
);
grant select, insert, update on public.lop_proposals to authenticated;
grant all on public.lop_proposals to service_role;
alter table public.lop_proposals enable row level security;
create policy "View LOP" on public.lop_proposals for select to authenticated
  using (company_id = public.company_of(auth.uid()) and (public.is_staff(auth.uid()) or employee_id = public.my_employee_id()));
create policy "HR admins manage LOP" on public.lop_proposals for all to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'))
  with check (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'));

-- Check-in/out with server time (IST). Staff may punch for anyone in company; employees only for themselves.
create or replace function public.attendance_punch(_employee_id text, _kind text) returns void
language plpgsql security definer set search_path = public as $$
declare _co uuid := public.company_of(auth.uid());
  _now timestamp := (now() at time zone 'Asia/Kolkata');
begin
  if _co is null then raise exception 'Not a company member'; end if;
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
end $$;

-- Close open records from earlier days at the shift end time.
create or replace function public.auto_close_attendance() returns int
language plpgsql security definer set search_path = public as $$
declare _co uuid := public.company_of(auth.uid()); _n int;
begin
  update public.attendance_records r set check_out = p.end_time, auto_closed = true
  from public.shift_policies p
  where p.company_id = r.company_id and r.company_id = _co and r.check_in is not null and r.check_out is null
    and r.work_date < (now() at time zone 'Asia/Kolkata')::date;
  get diagnostics _n = row_count; return _n;
end $$;
revoke execute on function public.attendance_punch(text,text) from anon, public;
revoke execute on function public.auto_close_attendance() from anon, public;
grant execute on function public.attendance_punch(text,text) to authenticated;
grant execute on function public.auto_close_attendance() to authenticated;

-- Fictional seed: last 14 days, Sundays off, ~6% absent, some late/grace, some missing check-out.
insert into public.attendance_records (company_id, employee_id, work_date, check_in, check_out)
select e.company_id, e.id, d::date,
  case when h < 12 then time '10:00' + ((5 + h % 10) * interval '1 minute')
       when h < 17 then time '10:20' + ((h % 25) * interval '1 minute')
       else time '09:40' + ((h % 20) * interval '1 minute') end,
  case when h between 17 and 19 then null else time '19:00' + ((h % 30) * interval '1 minute') end
from public.employees e
cross join generate_series((now() at time zone 'Asia/Kolkata')::date - 14, (now() at time zone 'Asia/Kolkata')::date - 1, interval '1 day') d
cross join lateral (select abs(hashtext(e.id || d::date::text)) % 100 as h) x
where extract(dow from d) <> 0 and e.status = 'Active' and x.h < 94;