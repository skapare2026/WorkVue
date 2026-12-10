create type public.app_role as enum ('hr_admin','finance_manager','technical_manager','manager','employee');
create type public.employee_classification as enum ('field_executive','wfh','office','manager');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
grant select on public.companies to authenticated;
grant all on public.companies to service_role;
alter table public.companies enable row level security;

insert into public.companies (id, name) values ('a0000000-0000-4000-8000-000000000001', 'Relux Electric (Demo)');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  company_id uuid references public.companies(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, company_id, role)
);
grant select, insert, update, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.company_of(_user_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select company_id from public.user_roles where user_id = _user_id limit 1
$$;

create policy "Members can view their company" on public.companies for select to authenticated
  using (id = public.company_of(auth.uid()));

create policy "Users can view own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(), 'hr_admin')));
create policy "HR admins manage roles in their company" on public.user_roles for all to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(), 'hr_admin'))
  with check (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(), 'hr_admin'));

create table public.employees (
  id text primary key,
  company_id uuid references public.companies(id) on delete cascade not null,
  user_id uuid,
  name text not null,
  designation text not null,
  department text not null,
  manager_id text,
  joining_date date not null,
  location text not null,
  employment_type text not null default 'Full-time',
  status text not null default 'Active',
  email text not null,
  phone text not null,
  classification public.employee_classification not null default 'office',
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.employees to authenticated;
grant all on public.employees to service_role;
alter table public.employees enable row level security;

create policy "Members can view employees of their company" on public.employees for select to authenticated
  using (company_id = public.company_of(auth.uid()));
create policy "HR admins manage employees" on public.employees for all to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(), 'hr_admin'))
  with check (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(), 'hr_admin'));

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete cascade not null,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
grant select, insert on public.audit_log to authenticated;
grant all on public.audit_log to service_role;
alter table public.audit_log enable row level security;

create policy "HR admins read audit log" on public.audit_log for select to authenticated
  using (company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(), 'hr_admin'));
create policy "Members write audit entries" on public.audit_log for insert to authenticated
  with check (company_id = public.company_of(auth.uid()) and actor_id = auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare _role public.app_role;
begin
  if exists (select 1 from public.user_roles where role = 'hr_admin') then
    _role := 'employee';
  else
    _role := 'hr_admin';
  end if;
  insert into public.user_roles (user_id, company_id, role)
  values (new.id, 'a0000000-0000-4000-8000-000000000001', _role);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.employees (id, company_id, name, designation, department, manager_id, joining_date, location, employment_type, status, email, phone, classification) values
('EMP001','a0000000-0000-4000-8000-000000000001','Anika Nair','HR Director','HR',null,'2016-04-11','Pune HQ','Full-time','Active','anika.nair@relux-demo.example','+91 90000 10001','manager'),
('EMP002','a0000000-0000-4000-8000-000000000001','Rohan Mehta','HR Executive','HR','EMP001','2021-07-01','Mumbai Office','Full-time','Active','rohan.mehta@relux-demo.example','+91 90000 10038','office'),
('EMP003','a0000000-0000-4000-8000-000000000001','Sara D''Souza','Talent Acquisition Lead','HR','EMP001','2019-02-18','Chakan Plant','Full-time','Active','sara.dsouza@relux-demo.example','+91 90000 10075','manager'),
('EMP004','a0000000-0000-4000-8000-000000000001','Vikram Iyer','Finance Manager','Finance','EMP001','2017-09-04','Bengaluru Hub','Full-time','Active','vikram.iyer@relux-demo.example','+91 90000 10112','manager'),
('EMP005','a0000000-0000-4000-8000-000000000001','Neha Kulkarni','Accounts Executive','Finance','EMP004','2022-03-14','Pune HQ','Full-time','Active','neha.kulkarni@relux-demo.example','+91 90000 10149','office'),
('EMP006','a0000000-0000-4000-8000-000000000001','Arjun Patil','Payroll Analyst','Finance','EMP004','2023-01-09','Mumbai Office','Contract','Active','arjun.patil@relux-demo.example','+91 90000 10186','office'),
('EMP007','a0000000-0000-4000-8000-000000000001','Meera Joshi','Head of Sales','Sales','EMP001','2018-06-25','Chakan Plant','Full-time','Active','meera.joshi@relux-demo.example','+91 90000 10223','manager'),
('EMP008','a0000000-0000-4000-8000-000000000001','Kabir Shah','Sales Manager — West','Sales','EMP007','2020-08-17','Bengaluru Hub','Full-time','Active','kabir.shah@relux-demo.example','+91 90000 10260','manager'),
('EMP009','a0000000-0000-4000-8000-000000000001','Tanvi Rao','Inside Sales Executive','Sales','EMP008','2024-02-05','Pune HQ','Full-time','Active','tanvi.rao@relux-demo.example','+91 90000 10297','office'),
('EMP010','a0000000-0000-4000-8000-000000000001','Dev Malhotra','Key Account Executive','Sales','EMP008','2026-10-19','Mumbai Office','Full-time','Active','dev.malhotra@relux-demo.example','+91 90000 10334','office'),
('EMP011','a0000000-0000-4000-8000-000000000001','Pooja Deshmukh','Operations Head','Operations','EMP001','2017-11-20','Chakan Plant','Full-time','Active','pooja.deshmukh@relux-demo.example','+91 90000 10371','manager'),
('EMP012','a0000000-0000-4000-8000-000000000001','Imran Sheikh','Logistics Coordinator','Operations','EMP011','2021-05-10','Bengaluru Hub','Full-time','Active','imran.sheikh@relux-demo.example','+91 90000 10408','office'),
('EMP013','a0000000-0000-4000-8000-000000000001','Lata Pawar','Store Supervisor','Operations','EMP011','2019-10-01','Pune HQ','Full-time','Inactive','lata.pawar@relux-demo.example','+91 90000 10445','office'),
('EMP014','a0000000-0000-4000-8000-000000000001','Siddharth Menon','Engineering Manager','Engineering','EMP001','2016-12-12','Mumbai Office','Full-time','Active','siddharth.menon@relux-demo.example','+91 90000 10482','manager'),
('EMP015','a0000000-0000-4000-8000-000000000001','Ananya Gupta','Electrical Design Engineer','Engineering','EMP014','2020-01-27','Chakan Plant','Contract','Active','ananya.gupta@relux-demo.example','+91 90000 10519','office'),
('EMP016','a0000000-0000-4000-8000-000000000001','Rahul Verma','Firmware Engineer','Engineering','EMP014','2022-09-19','Bengaluru Hub','Full-time','Active','rahul.verma@relux-demo.example','+91 90000 10556','office'),
('EMP017','a0000000-0000-4000-8000-000000000001','Ishita Bose','QA Engineer','Engineering','EMP014','2026-10-26','Pune HQ','Full-time','Active','ishita.bose@relux-demo.example','+91 90000 10593','office'),
('EMP018','a0000000-0000-4000-8000-000000000001','Manoj Yadav','EV Installation Lead','EV Charger Installation','EMP011','2019-03-11','Field — West Zone','Full-time','Active','manoj.yadav@relux-demo.example','+91 90000 10630','field_executive'),
('EMP019','a0000000-0000-4000-8000-000000000001','Suresh Gaikwad','EV Charger Technician','EV Charger Installation','EMP018','2021-11-08','Field — West Zone','Full-time','Active','suresh.gaikwad@relux-demo.example','+91 90000 10667','field_executive'),
('EMP020','a0000000-0000-4000-8000-000000000001','Farhan Qureshi','EV Charger Technician','EV Charger Installation','EMP018','2023-06-12','Field — West Zone','Full-time','Active','farhan.qureshi@relux-demo.example','+91 90000 10704','field_executive'),
('EMP021','a0000000-0000-4000-8000-000000000001','Ritika Chavan','Site Survey Engineer','EV Charger Installation','EMP018','2026-11-02','Field — West Zone','Full-time','Active','ritika.chavan@relux-demo.example','+91 90000 10741','field_executive'),
('EMP022','a0000000-0000-4000-8000-000000000001','Ganesh Shinde','Field Maintenance Lead','Field Maintenance','EMP011','2018-08-06','Field — West Zone','Full-time','Active','ganesh.shinde@relux-demo.example','+91 90000 10778','field_executive'),
('EMP023','a0000000-0000-4000-8000-000000000001','Ajay Thakur','Field Service Engineer','Field Maintenance','EMP022','2020-04-20','Field — West Zone','Full-time','Active','ajay.thakur@relux-demo.example','+91 90000 10815','field_executive'),
('EMP024','a0000000-0000-4000-8000-000000000001','Nitin Jadhav','Field Service Engineer','Field Maintenance','EMP022','2022-07-25','Field — West Zone','Contract','Active','nitin.jadhav@relux-demo.example','+91 90000 10852','field_executive'),
('EMP025','a0000000-0000-4000-8000-000000000001','Prakash More','Maintenance Technician','Field Maintenance','EMP022','2024-05-13','Field — West Zone','Full-time','Inactive','prakash.more@relux-demo.example','+91 90000 10889','field_executive'),
('EMP026','a0000000-0000-4000-8000-000000000001','Divya Pillai','Customer Support Manager','Customer Support','EMP007','2019-12-02','Mumbai Office','Full-time','Active','divya.pillai@relux-demo.example','+91 90000 10926','wfh'),
('EMP027','a0000000-0000-4000-8000-000000000001','Karan Bhatia','Support Executive','Customer Support','EMP026','2022-02-21','Chakan Plant','Full-time','Active','karan.bhatia@relux-demo.example','+91 90000 10963','wfh'),
('EMP028','a0000000-0000-4000-8000-000000000001','Sneha Kamat','Support Executive','Customer Support','EMP026','2023-09-04','Bengaluru Hub','Full-time','Active','sneha.kamat@relux-demo.example','+91 90000 11000','wfh'),
('EMP029','a0000000-0000-4000-8000-000000000001','Aditya Kale','Service Desk Analyst','Customer Support','EMP026','2025-01-15','Pune HQ','Full-time','Active','aditya.kale@relux-demo.example','+91 90000 11037','wfh'),
('EMP030','a0000000-0000-4000-8000-000000000001','Zoya Khan','HR Intern','HR','EMP002','2026-10-21','Mumbai Office','Intern','Active','zoya.khan@relux-demo.example','+91 90000 11074','office');