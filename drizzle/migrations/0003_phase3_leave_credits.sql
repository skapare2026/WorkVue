create table public.leave_policies (
  company_id uuid primary key references public.companies(id) on delete cascade,
  monthly_credit numeric(3,1) not null default 2,
  expiry text not null default 'year',
  maternity_days int not null default 182,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.leave_policies to authenticated;
grant all on public.leave_policies to service_role;
alter table public.leave_policies enable row level security;
create policy "Members view leave policy" on public.leave_policies for select to authenticated using (company_id = public.company_of(auth.uid()));
create policy "HR admins manage leave policy" on public.leave_policies for all to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin'))
  with check (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(),'hr_admin') and expiry in ('year','month'));
insert into public.leave_policies (company_id) values ('a0000000-0000-4000-8000-000000000001');

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id text not null,
  leave_type text not null check (leave_type in ('Paid','Unpaid','Maternity')),
  from_date date not null,
  to_date date not null,
  reason text not null,
  status text not null default 'Pending' check (status in ('Pending','Approved','Rejected')),
  requested_by uuid default auth.uid(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (to_date >= from_date)
);
grant select, insert, update on public.leave_requests to authenticated;
grant all on public.leave_requests to service_role;
alter table public.leave_requests enable row level security;
create policy "Members view leave" on public.leave_requests for select to authenticated using (company_id = public.company_of(auth.uid()));
create policy "Apply for leave" on public.leave_requests for insert to authenticated
  with check (company_id = public.company_of(auth.uid()) and status = 'Pending' and requested_by = auth.uid()
    and (public.is_staff(auth.uid()) or employee_id = public.my_employee_id()));
create policy "Staff review leave" on public.leave_requests for update to authenticated
  using (company_id = public.company_of(auth.uid()) and public.is_staff(auth.uid()))
  with check (company_id = public.company_of(auth.uid()) and public.is_staff(auth.uid()));

create or replace function public.leave_no_overlap() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'Approved' and exists (
    select 1 from public.leave_requests x where x.id <> new.id and x.employee_id = new.employee_id and x.status = 'Approved'
      and x.from_date <= new.to_date and new.from_date <= x.to_date) then
    raise exception 'Overlaps another approved leave for this employee';
  end if;
  return new;
end $$;
create trigger leave_no_overlap before insert or update on public.leave_requests for each row execute function public.leave_no_overlap();

insert into public.leave_requests (company_id, employee_id, leave_type, from_date, to_date, reason, status) values
 ('a0000000-0000-4000-8000-000000000001','EMP019','Paid',current_date,current_date+1,'Family function','Approved'),
 ('a0000000-0000-4000-8000-000000000001','EMP009','Unpaid',current_date,current_date,'Personal emergency','Approved'),
 ('a0000000-0000-4000-8000-000000000001','EMP024','Paid',current_date+3,current_date+4,'Short trip','Approved'),
 ('a0000000-0000-4000-8000-000000000001','EMP016','Paid',current_date+2,current_date+2,'Personal work','Pending'),
 ('a0000000-0000-4000-8000-000000000001','EMP027','Paid',current_date+1,current_date+2,'Medical appointment','Pending'),
 ('a0000000-0000-4000-8000-000000000001','EMP005','Unpaid',current_date+10,current_date+14,'Travel','Pending'),
 ('a0000000-0000-4000-8000-000000000001','EMP023','Paid',current_date-5,current_date-4,'Personal','Approved'),
 ('a0000000-0000-4000-8000-000000000001','EMP012','Maternity',current_date-30,current_date+151,'Maternity leave (fictional)','Approved');