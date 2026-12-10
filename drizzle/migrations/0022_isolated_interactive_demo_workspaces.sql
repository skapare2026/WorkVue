CREATE TABLE public.demo_workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'WORKVUE Demo Company',
  code text NOT NULL UNIQUE,
  is_template boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true,
  modules text[] NOT NULL DEFAULT ARRAY['employees','attendance','leave','payroll','claims','cashbook','field','documents','handbook','reports','settings'],
  prospect_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '4 hours'
);
GRANT SELECT ON public.demo_workspaces TO authenticated;
GRANT ALL ON public.demo_workspaces TO service_role;
ALTER TABLE public.demo_workspaces ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  hr_user_id uuid NOT NULL,
  employee_user_id uuid NOT NULL,
  private_token_hash text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '4 hours',
  ended_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hr_user_id), UNIQUE (employee_user_id)
);
GRANT SELECT ON public.demo_sessions TO authenticated;
GRANT ALL ON public.demo_sessions TO service_role;
ALTER TABLE public.demo_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_employees (
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  designation text NOT NULL,
  department text NOT NULL,
  manager_id text,
  manager_name text,
  joining_date date NOT NULL,
  birth_month int,
  birth_day int,
  location text NOT NULL,
  employment_type text NOT NULL DEFAULT 'Full-time',
  status text NOT NULL DEFAULT 'Active',
  email text NOT NULL,
  phone text NOT NULL DEFAULT 'Not collected — fictional demo',
  classification text NOT NULL DEFAULT 'office',
  salary numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id),
  CONSTRAINT demo_emp_status CHECK (status IN ('Active','Inactive')),
  CONSTRAINT demo_emp_birth CHECK ((birth_month IS NULL AND birth_day IS NULL) OR (birth_month BETWEEN 1 AND 12 AND birth_day BETWEEN 1 AND 31))
);
GRANT SELECT ON public.demo_employees TO authenticated;
GRANT ALL ON public.demo_employees TO service_role;
ALTER TABLE public.demo_employees ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  work_date date NOT NULL,
  check_in time,
  check_out time,
  status text NOT NULL DEFAULT 'Present',
  source text NOT NULL DEFAULT 'Fictional sample data',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, employee_id, work_date),
  CONSTRAINT demo_att_status CHECK (status IN ('Present','Late','Absent','Leave','Half Day','Not checked in'))
);
GRANT SELECT ON public.demo_attendance TO authenticated;
GRANT ALL ON public.demo_attendance TO service_role;
ALTER TABLE public.demo_attendance ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  leave_type text NOT NULL,
  from_date date NOT NULL,
  to_date date NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'Pending',
  requested_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_leave_type CHECK (leave_type IN ('Paid','Unpaid','Maternity')),
  CONSTRAINT demo_leave_status CHECK (status IN ('Pending','Approved','Rejected')),
  CONSTRAINT demo_leave_dates CHECK (to_date >= from_date)
);
GRANT SELECT ON public.demo_leave_requests TO authenticated;
GRANT ALL ON public.demo_leave_requests TO service_role;
ALTER TABLE public.demo_leave_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  expense_date date NOT NULL,
  amount numeric NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Submitted',
  submitted_by uuid,
  verified_by text,
  approved_by text,
  settle_mode text,
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_claim_amount CHECK (amount > 0 AND amount <= 100000),
  CONSTRAINT demo_claim_status CHECK (status IN ('Submitted','Verified','Approved','Rejected','Settled')),
  CONSTRAINT demo_claim_mode CHECK (settle_mode IS NULL OR settle_mode IN ('cash_book','bank'))
);
GRANT SELECT ON public.demo_claims TO authenticated;
GRANT ALL ON public.demo_claims TO service_role;
ALTER TABLE public.demo_claims ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_claim_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  claim_id uuid NOT NULL REFERENCES public.demo_claims(id) ON DELETE CASCADE,
  actor_label text NOT NULL,
  action text NOT NULL,
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.demo_claim_events TO authenticated;
GRANT ALL ON public.demo_claim_events TO service_role;
ALTER TABLE public.demo_claim_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_cashbook_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  month text NOT NULL,
  entry_date date NOT NULL,
  kind text NOT NULL,
  amount numeric NOT NULL,
  claim_id uuid REFERENCES public.demo_claims(id) ON DELETE SET NULL,
  note text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_cash_month CHECK (month ~ '^\d{4}-\d{2}$'),
  CONSTRAINT demo_cash_kind CHECK (kind IN ('advance','top_up','expense','return','carry_forward')),
  CONSTRAINT demo_cash_amount CHECK (amount > 0 AND amount <= 100000)
);
GRANT SELECT ON public.demo_cashbook_entries TO authenticated;
GRANT ALL ON public.demo_cashbook_entries TO service_role;
ALTER TABLE public.demo_cashbook_entries ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_cashbook_periods (
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  month text NOT NULL,
  credits numeric NOT NULL,
  debits numeric NOT NULL,
  closing numeric NOT NULL,
  reconciled_by uuid,
  reconciled_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, employee_id, month)
);
GRANT SELECT ON public.demo_cashbook_periods TO authenticated;
GRANT ALL ON public.demo_cashbook_periods TO service_role;
ALTER TABLE public.demo_cashbook_periods ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_payroll (
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  month text NOT NULL,
  gross numeric NOT NULL,
  deductions numeric NOT NULL,
  net numeric NOT NULL,
  status text NOT NULL DEFAULT 'Sample',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, employee_id, month)
);
GRANT SELECT ON public.demo_payroll TO authenticated;
GRANT ALL ON public.demo_payroll TO service_role;
ALTER TABLE public.demo_payroll ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_route_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  captured_at timestamptz NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  label text NOT NULL,
  source text NOT NULL DEFAULT 'Simulated GPS — fictional route'
);
GRANT SELECT ON public.demo_route_points TO authenticated;
GRANT ALL ON public.demo_route_points TO service_role;
ALTER TABLE public.demo_route_points ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_regularization_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  work_date date NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'Pending',
  requested_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_reg_status CHECK (status IN ('Pending','Approved','Rejected'))
);
GRANT SELECT ON public.demo_regularization_requests TO authenticated;
GRANT ALL ON public.demo_regularization_requests TO service_role;
ALTER TABLE public.demo_regularization_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_advance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  amount numeric NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'Pending',
  requested_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_advance_amount CHECK (amount > 0 AND amount <= 5000),
  CONSTRAINT demo_advance_status CHECK (status IN ('Pending','Approved','Rejected'))
);
GRANT SELECT ON public.demo_advance_requests TO authenticated;
GRANT ALL ON public.demo_advance_requests TO service_role;
ALTER TABLE public.demo_advance_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  holiday_date date NOT NULL,
  region text NOT NULL DEFAULT 'All India — fictional calendar'
);
GRANT SELECT ON public.demo_holidays TO authenticated;
GRANT ALL ON public.demo_holidays TO service_role;
ALTER TABLE public.demo_holidays ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.demo_announcements TO authenticated;
GRANT ALL ON public.demo_announcements TO service_role;
ALTER TABLE public.demo_announcements ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.demo_documents TO authenticated;
GRANT ALL ON public.demo_documents TO service_role;
ALTER TABLE public.demo_documents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.demo_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.demo_workspaces(id) ON DELETE CASCADE,
  actor_id uuid,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.demo_activity TO authenticated;
GRANT ALL ON public.demo_activity TO service_role;
ALTER TABLE public.demo_activity ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.demo_role(_workspace uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN s.hr_user_id = auth.uid() THEN 'hr_admin' WHEN s.employee_user_id = auth.uid() THEN 'employee' END
  FROM public.demo_sessions s JOIN public.demo_workspaces w ON w.id = s.workspace_id
  WHERE s.workspace_id = _workspace AND auth.uid() IN (s.hr_user_id, s.employee_user_id)
    AND s.ended_at IS NULL AND s.expires_at > now() AND w.enabled AND w.expires_at > now()
$$;
REVOKE EXECUTE ON FUNCTION public.demo_role(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.demo_role(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.demo_can_read(_workspace uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.demo_role(_workspace) IS NOT NULL OR public.is_platform_staff(auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.demo_can_read(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.demo_can_read(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.demo_is_hr(_workspace uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.demo_role(_workspace) = 'hr_admin' OR public.is_platform_staff(auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.demo_is_hr(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.demo_is_hr(uuid) TO authenticated;

CREATE POLICY "Demo members view workspace" ON public.demo_workspaces FOR SELECT TO authenticated USING (public.demo_can_read(id));
CREATE POLICY "Demo users view own session" ON public.demo_sessions FOR SELECT TO authenticated USING (auth.uid() IN (hr_user_id, employee_user_id) OR public.is_platform_staff(auth.uid()));
CREATE POLICY "Demo employees scoped" ON public.demo_employees FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND id = 'EMP001'));
CREATE POLICY "Demo attendance scoped" ON public.demo_attendance FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo leave scoped" ON public.demo_leave_requests FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo claims scoped" ON public.demo_claims FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo claim events scoped" ON public.demo_claim_events FOR SELECT TO authenticated USING (public.demo_can_read(workspace_id) AND EXISTS (SELECT 1 FROM public.demo_claims c WHERE c.id = claim_id));
CREATE POLICY "Demo cashbook scoped" ON public.demo_cashbook_entries FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo cash periods scoped" ON public.demo_cashbook_periods FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo payroll scoped" ON public.demo_payroll FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo routes scoped" ON public.demo_route_points FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo regularization scoped" ON public.demo_regularization_requests FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo advances scoped" ON public.demo_advance_requests FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND employee_id = 'EMP001'));
CREATE POLICY "Demo holidays readable" ON public.demo_holidays FOR SELECT TO authenticated USING (public.demo_can_read(workspace_id));
CREATE POLICY "Demo announcements readable" ON public.demo_announcements FOR SELECT TO authenticated USING (public.demo_can_read(workspace_id));
CREATE POLICY "Demo documents readable" ON public.demo_documents FOR SELECT TO authenticated USING (public.demo_can_read(workspace_id));
CREATE POLICY "Demo activity scoped" ON public.demo_activity FOR SELECT TO authenticated USING (public.demo_is_hr(workspace_id) OR (public.demo_role(workspace_id) = 'employee' AND actor_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.demo_context()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _s public.demo_sessions; _w public.demo_workspaces; _role text;
BEGIN
  SELECT * INTO _s FROM public.demo_sessions WHERE auth.uid() IN (hr_user_id, employee_user_id) AND ended_at IS NULL AND expires_at > now() LIMIT 1;
  IF _s.id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO _w FROM public.demo_workspaces WHERE id = _s.workspace_id AND enabled AND expires_at > now();
  IF _w.id IS NULL THEN RETURN NULL; END IF;
  _role := CASE WHEN _s.hr_user_id = auth.uid() THEN 'hr_admin' ELSE 'employee' END;
  RETURN jsonb_build_object('session_id',_s.id,'workspace_id',_w.id,'workspace_name',_w.name,'workspace_code',_w.code,'role',_role,'employee_id',CASE WHEN _role='employee' THEN 'EMP001' END,'modules',_w.modules,'expires_at',_s.expires_at,'private',_s.private_token_hash IS NOT NULL);
END $$;
REVOKE EXECUTE ON FUNCTION public.demo_context() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.demo_context() TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _role public.app_role;
BEGIN
  IF COALESCE(new.raw_user_meta_data->>'demo','') IN ('true','workvue') THEN RETURN new; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'hr_admin') THEN _role := 'employee'; ELSE _role := 'hr_admin'; END IF;
  INSERT INTO public.user_roles (user_id, company_id, role) VALUES (new.id, 'a0000000-0000-4000-8000-000000000001', _role);
  RETURN new;
END $$;

CREATE OR REPLACE FUNCTION public.seed_demo_workspace(_ws uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _claim uuid := gen_random_uuid(); _month text := to_char((now() AT TIME ZONE 'Asia/Kolkata')::date,'YYYY-MM'); _previous text := to_char(((now() AT TIME ZONE 'Asia/Kolkata')::date - interval '1 month'),'YYYY-MM');
BEGIN
  IF EXISTS (SELECT 1 FROM public.demo_employees WHERE workspace_id=_ws) THEN RAISE EXCEPTION 'Demo workspace already contains records'; END IF;
  INSERT INTO public.demo_employees (workspace_id,id,name,designation,department,manager_id,manager_name,joining_date,birth_month,birth_day,location,employment_type,status,email,classification,salary) VALUES
  (_ws,'EMP001','Arjun Kumar','Field Engineer','Field Engineering','EMP018','Farhan Ali','2023-04-10',11,28,'Bengaluru Field','Full-time','Active','demo.employee@skapare.app','field_executive',72000),
  (_ws,'EMP002','Nisha Rao','HR Administrator','HR','EMP031','Priya Shah','2021-06-14',12,2,'Bengaluru HQ','Full-time','Active','nisha.rao@workvue-demo.example','manager',78000),
  (_ws,'EMP003','Vikram Sethi','Finance Manager','Finance','EMP032','Nikhil Bora','2020-02-17',1,4,'Bengaluru HQ','Full-time','Active','vikram.sethi@workvue-demo.example','manager',92000),
  (_ws,'EMP004','Rahul Menon','Technical Manager','Technical','EMP033','Tara Kapoor','2019-08-19',11,30,'Bengaluru HQ','Full-time','Active','rahul.menon@workvue-demo.example','manager',105000),
  (_ws,'EMP005','Kavya Nair','Operations Coordinator','Operations','EMP034','Dev Malhotra','2022-01-24',12,8,'Bengaluru HQ','Full-time','Active','kavya.nair@workvue-demo.example','office',58000),
  (_ws,'EMP006','Ananya Iyer','HR Executive','HR','EMP002','Nisha Rao','2024-03-11',12,18,'Bengaluru HQ','Full-time','Active','ananya.iyer@workvue-demo.example','office',46000),
  (_ws,'EMP007','Rohan Das','Payroll Specialist','Finance','EMP003','Vikram Sethi','2023-09-04',1,16,'Bengaluru HQ','Full-time','Active','rohan.das@workvue-demo.example','office',52000),
  (_ws,'EMP008','Meera Joshi','Technical Support Lead','Technical','EMP004','Rahul Menon','2021-11-22',12,22,'Pune Office','Full-time','Active','meera.joshi@workvue-demo.example','manager',76000),
  (_ws,'EMP009','Aditya Verma','Operations Executive','Operations','EMP005','Kavya Nair','2024-07-15',12,1,'Bengaluru HQ','Full-time','Active','aditya.verma@workvue-demo.example','office',44000),
  (_ws,'EMP010','Sana Khan','Field Engineer','Field Engineering','EMP018','Farhan Ali','2023-05-08',12,10,'Mumbai Field','Full-time','Active','sana.khan@workvue-demo.example','field_executive',69000),
  (_ws,'EMP011','Kabir Shah','Field Engineer','Field Engineering','EMP018','Farhan Ali','2024-02-12',12,12,'Bengaluru Field','Full-time','Active','kabir.shah@workvue-demo.example','field_executive',65000),
  (_ws,'EMP012','Ishita Bose','HR Coordinator','HR','EMP002','Nisha Rao','2025-01-06',1,20,'Bengaluru HQ','Full-time','Active','ishita.bose@workvue-demo.example','office',41000),
  (_ws,'EMP013','Manoj Yadav','Accounts Executive','Finance','EMP003','Vikram Sethi','2024-05-20',11,29,'Bengaluru HQ','Full-time','Active','manoj.yadav@workvue-demo.example','office',45000),
  (_ws,'EMP014','Divya Pillai','Systems Engineer','Technical','EMP004','Rahul Menon','2022-10-03',12,5,'Pune Office','Full-time','Active','divya.pillai@workvue-demo.example','office',70000),
  (_ws,'EMP015','Imran Sheikh','Fleet Coordinator','Operations','EMP005','Kavya Nair','2023-12-11',12,15,'Bengaluru HQ','Full-time','Active','imran.sheikh@workvue-demo.example','office',48000),
  (_ws,'EMP016','Tanvi Rao','Field Engineer','Field Engineering','EMP018','Farhan Ali','2025-04-14',12,24,'Chennai Field','Full-time','Active','tanvi.rao@workvue-demo.example','field_executive',61000),
  (_ws,'EMP017','Suresh Gaikwad','Senior Field Engineer','Field Engineering','EMP018','Farhan Ali','2021-09-27',11,27,'Mumbai Field','Full-time','Active','suresh.gaikwad@workvue-demo.example','field_executive',79000),
  (_ws,'EMP018','Farhan Ali','Field Operations Manager','Field Engineering','EMP034','Dev Malhotra','2020-07-13',12,7,'Bengaluru Field','Full-time','Active','farhan.ali@workvue-demo.example','manager',98000),
  (_ws,'EMP019','Neha Kulkarni','Recruitment Specialist','HR','EMP002','Nisha Rao','2025-08-18',1,9,'Bengaluru HQ','Full-time','Active','neha.kulkarni@workvue-demo.example','office',43000),
  (_ws,'EMP020','Arnav Sen','Finance Analyst','Finance','EMP003','Vikram Sethi','2025-06-02',12,19,'Bengaluru HQ','Full-time','Active','arnav.sen@workvue-demo.example','office',49000),
  (_ws,'EMP021','Ritika Chavan','QA Engineer','Technical','EMP004','Rahul Menon','2024-11-04',11,26,'Pune Office','Full-time','Active','ritika.chavan@workvue-demo.example','office',62000),
  (_ws,'EMP022','Ganesh Shinde','Asset Coordinator','Operations','EMP005','Kavya Nair','2024-09-16',12,14,'Bengaluru HQ','Full-time','Active','ganesh.shinde@workvue-demo.example','office',43000),
  (_ws,'EMP023','Zoya Khan','Field Engineer','Field Engineering','EMP018','Farhan Ali','2025-02-10',12,26,'Hyderabad Field','Full-time','Active','zoya.khan@workvue-demo.example','field_executive',59000),
  (_ws,'EMP024','Nitin Jadhav','Field Engineer','Field Engineering','EMP018','Farhan Ali','2023-11-06',12,3,'Pune Field','Full-time','Active','nitin.jadhav@workvue-demo.example','field_executive',67000),
  (_ws,'EMP025','Pooja Deshmukh','Field Engineer','Field Engineering','EMP018','Farhan Ali','2024-08-05',1,12,'Bengaluru Field','Full-time','Active','pooja.deshmukh@workvue-demo.example','field_executive',63000),
  (_ws,'EMP026','Karan Bhatia','Field Engineer','Field Engineering','EMP018','Farhan Ali','2025-03-17',12,21,'Mumbai Field','Full-time','Active','karan.bhatia@workvue-demo.example','field_executive',57000),
  (_ws,'EMP027','Sneha Kamat','Field Engineer','Field Engineering','EMP018','Farhan Ali','2025-07-21',11,25,'Chennai Field','Full-time','Active','sneha.kamat@workvue-demo.example','field_executive',56000),
  (_ws,'EMP028','Devika Nair','Technical Writer','Technical','EMP004','Rahul Menon','2025-10-13',12,9,'Pune Office','Full-time','Active','devika.nair@workvue-demo.example','office',47000),
  (_ws,'EMP029','Ajay Thakur','Field Engineer','Field Engineering','EMP018','Farhan Ali','2026-01-05',1,18,'Hyderabad Field','Full-time','Active','ajay.thakur@workvue-demo.example','field_executive',54000),
  (_ws,'EMP030','Lata Pawar','Office Administrator','Operations','EMP005','Kavya Nair','2026-02-09',12,17,'Bengaluru HQ','Full-time','Active','lata.pawar@workvue-demo.example','office',39000),
  (_ws,'EMP031','Priya Shah','Director of People','Management',null,null,'2018-04-02',12,11,'Bengaluru HQ','Full-time','Active','priya.shah@workvue-demo.example','manager',165000),
  (_ws,'EMP032','Nikhil Bora','Finance Director','Management',null,null,'2017-06-19',1,22,'Bengaluru HQ','Full-time','Active','nikhil.bora@workvue-demo.example','manager',175000),
  (_ws,'EMP033','Tara Kapoor','Engineering Director','Management',null,null,'2018-01-08',11,24,'Bengaluru HQ','Full-time','Active','tara.kapoor@workvue-demo.example','manager',180000),
  (_ws,'EMP034','Dev Malhotra','Operations Director','Management',null,null,'2019-05-28',12,28,'Bengaluru HQ','Full-time','Active','dev.malhotra@workvue-demo.example','manager',170000),
  (_ws,'EMP035','Anil Khanna','Chief Executive — Fictional','Management',null,null,'2016-03-14',1,2,'Bengaluru HQ','Full-time','Active','anil.khanna@workvue-demo.example','manager',240000);

  INSERT INTO public.demo_attendance (workspace_id,employee_id,work_date,check_in,check_out,status,source,notes)
  SELECT _ws,e.id,d::date,
    CASE WHEN x.h % 13 = 0 THEN NULL ELSE time '09:48' + ((x.h % 55) * interval '1 minute') END,
    CASE WHEN x.h % 13 = 0 THEN NULL WHEN d::date = (now() AT TIME ZONE 'Asia/Kolkata')::date AND e.id='EMP001' THEN NULL ELSE time '18:45' + ((x.h % 30) * interval '1 minute') END,
    CASE WHEN x.h % 13 = 0 THEN 'Absent' WHEN x.h % 7 = 0 THEN 'Late' ELSE 'Present' END,
    'Fictional sample data', CASE WHEN x.h % 7 = 0 AND x.h % 13 <> 0 THEN 'Sample grace or regularization example' ELSE '' END
  FROM public.demo_employees e CROSS JOIN generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date-13,(now() AT TIME ZONE 'Asia/Kolkata')::date,interval '1 day') d
  CROSS JOIN LATERAL (SELECT abs(hashtext(e.id||d::date::text)) % 100 h) x WHERE e.workspace_id=_ws AND extract(dow from d)<>0;
  INSERT INTO public.demo_attendance (workspace_id,employee_id,work_date,status,source,notes)
  SELECT _ws,id,(now() AT TIME ZONE 'Asia/Kolkata')::date,'Leave','Fictional sample data','Approved sample leave' FROM public.demo_employees WHERE workspace_id=_ws AND id IN ('EMP010','EMP016')
  ON CONFLICT (workspace_id,employee_id,work_date) DO UPDATE SET status='Leave',check_in=NULL,check_out=NULL,notes=excluded.notes;

  INSERT INTO public.demo_leave_requests (workspace_id,employee_id,leave_type,from_date,to_date,reason,status,requested_by) VALUES
  (_ws,'EMP001','Paid',(now() AT TIME ZONE 'Asia/Kolkata')::date+7,(now() AT TIME ZONE 'Asia/Kolkata')::date+7,'Family function — fictional request','Pending',NULL),
  (_ws,'EMP010','Paid',(now() AT TIME ZONE 'Asia/Kolkata')::date,(now() AT TIME ZONE 'Asia/Kolkata')::date,'Personal appointment — fictional','Approved',NULL),
  (_ws,'EMP016','Unpaid',(now() AT TIME ZONE 'Asia/Kolkata')::date,(now() AT TIME ZONE 'Asia/Kolkata')::date,'Personal emergency — fictional','Approved',NULL),
  (_ws,'EMP014','Paid',(now() AT TIME ZONE 'Asia/Kolkata')::date+3,(now() AT TIME ZONE 'Asia/Kolkata')::date+4,'Short trip — fictional','Pending',NULL),
  (_ws,'EMP001','Paid',(now() AT TIME ZONE 'Asia/Kolkata')::date-20,(now() AT TIME ZONE 'Asia/Kolkata')::date-19,'Personal work — fictional','Approved',NULL);

  INSERT INTO public.demo_claims (id,workspace_id,employee_id,title,category,expense_date,amount,description,status,submitted_by,verified_by) VALUES
  (_claim,_ws,'EMP001','Site visit cab and parking','Travel',(now() AT TIME ZONE 'Asia/Kolkata')::date-2,1250,'Fictional client-site travel expense. No real bill.','Settled',NULL,'Technical Manager (simulated)'),
  (gen_random_uuid(),_ws,'EMP001','Charger testing supplies','Tools & materials',(now() AT TIME ZONE 'Asia/Kolkata')::date-1,850,'Fictional consumables for a demonstration installation.','Submitted',NULL,NULL),
  (gen_random_uuid(),_ws,'EMP010','Rail ticket to client site','Travel',(now() AT TIME ZONE 'Asia/Kolkata')::date-4,2100,'Fictional travel claim.','Verified',NULL,'Technical Manager (simulated)'),
  (gen_random_uuid(),_ws,'EMP014','Replacement safety gloves','Tools & materials',(now() AT TIME ZONE 'Asia/Kolkata')::date-5,640,'Fictional safety purchase.','Approved',NULL,'Technical Manager (simulated)');
  UPDATE public.demo_claims SET approved_by='Finance Manager (simulated)' WHERE id=_claim;
  UPDATE public.demo_claims SET settle_mode='cash_book',settled_at=now() WHERE id=_claim;
  INSERT INTO public.demo_claim_events (workspace_id,claim_id,actor_label,action,comment) VALUES
  (_ws,_claim,'Arjun Kumar','submitted','Fictional sample expense'),
  (_ws,_claim,'Technical Manager (simulated)','verify','Sample verification'),
  (_ws,_claim,'Finance Manager (simulated)','approve','Sample approval'),
  (_ws,_claim,'Finance Manager (simulated)','settle','Deducted from fictional cash advance');

  INSERT INTO public.demo_cashbook_entries (workspace_id,employee_id,month,entry_date,kind,amount,claim_id,note,created_by)
  SELECT _ws,id,_month,((now() AT TIME ZONE 'Asia/Kolkata')::date),'advance',5000,NULL,'Fictional monthly employee advance',NULL FROM public.demo_employees WHERE workspace_id=_ws AND classification='field_executive';
  INSERT INTO public.demo_cashbook_entries (workspace_id,employee_id,month,entry_date,kind,amount,claim_id,note,created_by) VALUES
  (_ws,'EMP001',_month,(now() AT TIME ZONE 'Asia/Kolkata')::date-1,'expense',1250,_claim,'Settled fictional site travel claim',NULL),
  (_ws,'EMP001',_previous,((_previous||'-01')::date+3),'carry_forward',750,NULL,'Fictional prior-month carry-forward',NULL);

  INSERT INTO public.demo_payroll (workspace_id,employee_id,month,gross,deductions,net,status,details)
  SELECT _ws,id,_previous,salary,round(salary*0.12),salary-round(salary*0.12),'Sample',jsonb_build_object('basic',round(salary*0.5),'hra',round(salary*0.2),'illustrative_deductions',round(salary*0.12),'fictional',true) FROM public.demo_employees WHERE workspace_id=_ws AND status='Active';

  INSERT INTO public.demo_route_points (workspace_id,employee_id,captured_at,lat,lng,label,source) VALUES
  (_ws,'EMP001',now()-interval '7 hours',12.97160,77.59460,'Bengaluru HQ — fictional','Simulated GPS — fictional route'),
  (_ws,'EMP001',now()-interval '6 hours 30 minutes',12.97420,77.60120,'Commute point 1 — fictional','Simulated GPS — fictional route'),
  (_ws,'EMP001',now()-interval '6 hours',12.97840,77.60980,'Commute point 2 — fictional','Simulated GPS — fictional route'),
  (_ws,'EMP001',now()-interval '5 hours 30 minutes',12.98210,77.61740,'Client site arrival — fictional','Simulated GPS — fictional route'),
  (_ws,'EMP001',now()-interval '4 hours 30 minutes',12.98640,77.62310,'Installation checkpoint — fictional','Simulated GPS — fictional route'),
  (_ws,'EMP001',now()-interval '3 hours 30 minutes',12.97950,77.61220,'Return journey — fictional','Simulated GPS — fictional route'),
  (_ws,'EMP010',now()-interval '5 hours',19.07600,72.87770,'Mumbai client site — fictional','Simulated GPS — fictional route'),
  (_ws,'EMP017',now()-interval '4 hours',19.21830,72.97810,'Thane service visit — fictional','Simulated GPS — fictional route');

  INSERT INTO public.demo_regularization_requests (workspace_id,employee_id,work_date,reason,status) VALUES
  (_ws,'EMP014',(now() AT TIME ZONE 'Asia/Kolkata')::date-1,'Reached client site before office — fictional','Pending'),
  (_ws,'EMP001',(now() AT TIME ZONE 'Asia/Kolkata')::date-8,'Field assignment delayed arrival — fictional','Approved');
  INSERT INTO public.demo_advance_requests (workspace_id,employee_id,amount,reason,status) VALUES
  (_ws,'EMP010',2000,'Upcoming fictional site visit','Pending');

  INSERT INTO public.demo_holidays (workspace_id,name,holiday_date,region) VALUES
  (_ws,'Christmas — fictional holiday calendar','2026-12-25','All locations — sample'),
  (_ws,'New Year','2027-01-01','All locations — sample'),
  (_ws,'Republic Day','2027-01-26','India — sample');
  INSERT INTO public.demo_announcements (workspace_id,title,body,published_at) VALUES
  (_ws,'Welcome to your private WORKVUE demo','Every record here is fictional. Switch roles to follow approvals end to end. No messages or payments are sent.',now()-interval '1 day'),
  (_ws,'Field safety refresher','Review the fictional field safety handbook before your next sample site assignment.',now()-interval '3 days');
  INSERT INTO public.demo_documents (workspace_id,title,category,body) VALUES
  (_ws,'WORKVUE Employee Handbook — Sample','Employee Handbook','Fictional demonstration handbook. Work hours are 10:00–19:00 with a 15-minute grace window. Respect colleagues, protect company information, and contact HR for policy clarification. No real employee documents are collected in this demo.'),
  (_ws,'Leave & Attendance Policy — Sample','Policy','Two paid leave days are credited each month and expire at month end. Overlapping leave is blocked. Attendance exceptions require HR review. This is illustrative and not legal advice.'),
  (_ws,'Field Safety Guide — Sample','Field Operations','Fictional field safety guide: complete the site survey, use appropriate protective equipment, isolate electrical supply before work, and escalate hazards to your manager.'),
  (_ws,'Arjun Kumar — Sample Document Checklist','Employee Documents','Fictional checklist: offer letter accepted; induction complete; safety training complete; identity documents verified but not stored. No PAN, Aadhaar, bank or confidential documents are collected.');
  INSERT INTO public.demo_activity (workspace_id,actor_role,action,entity,detail) VALUES
  (_ws,'system','seeded','workspace',jsonb_build_object('employees',35,'fictional',true)),
  (_ws,'employee','submitted','leave',jsonb_build_object('employee','Arjun Kumar','sample',true)),
  (_ws,'employee','submitted','claim',jsonb_build_object('employee','Arjun Kumar','sample',true));
END $$;
REVOKE EXECUTE ON FUNCTION public.seed_demo_workspace(uuid) FROM anon, authenticated, public;
GRANT EXECUTE ON FUNCTION public.seed_demo_workspace(uuid) TO service_role;

INSERT INTO public.demo_workspaces (id,name,code,is_template,enabled,expires_at) VALUES ('d0000000-0000-4000-8000-000000000001','WORKVUE Demo Company','WVDEMO',true,true,'2099-12-31'::timestamptz);
SELECT public.seed_demo_workspace('d0000000-0000-4000-8000-000000000001');

CREATE OR REPLACE FUNCTION public.reset_demo_workspace(_ws uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_staff(auth.uid()) THEN RAISE EXCEPTION 'Skapare staff only'; END IF;
  DELETE FROM public.demo_activity WHERE workspace_id=_ws;
  DELETE FROM public.demo_documents WHERE workspace_id=_ws;
  DELETE FROM public.demo_announcements WHERE workspace_id=_ws;
  DELETE FROM public.demo_holidays WHERE workspace_id=_ws;
  DELETE FROM public.demo_advance_requests WHERE workspace_id=_ws;
  DELETE FROM public.demo_regularization_requests WHERE workspace_id=_ws;
  DELETE FROM public.demo_route_points WHERE workspace_id=_ws;
  DELETE FROM public.demo_payroll WHERE workspace_id=_ws;
  DELETE FROM public.demo_cashbook_periods WHERE workspace_id=_ws;
  DELETE FROM public.demo_cashbook_entries WHERE workspace_id=_ws;
  DELETE FROM public.demo_claim_events WHERE workspace_id=_ws;
  DELETE FROM public.demo_claims WHERE workspace_id=_ws;
  DELETE FROM public.demo_leave_requests WHERE workspace_id=_ws;
  DELETE FROM public.demo_attendance WHERE workspace_id=_ws;
  DELETE FROM public.demo_employees WHERE workspace_id=_ws;
  PERFORM public.seed_demo_workspace(_ws);
END $$;
REVOKE EXECUTE ON FUNCTION public.reset_demo_workspace(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.reset_demo_workspace(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.cleanup_demo_workspaces()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n integer;
BEGIN
  DELETE FROM public.demo_workspaces WHERE is_template=false AND expires_at < now()-interval '24 hours';
  GET DIAGNOSTICS _n=ROW_COUNT; RETURN _n;
END $$;
REVOKE EXECUTE ON FUNCTION public.cleanup_demo_workspaces() FROM anon, authenticated, public;
GRANT EXECUTE ON FUNCTION public.cleanup_demo_workspaces() TO service_role;

CREATE OR REPLACE FUNCTION public.demo_perform_action(_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ctx jsonb:=public.demo_context(); _ws uuid; _role text; _action text:=_payload->>'action'; _id uuid; _emp text; _status text; _reason text; _amount numeric; _month text; _claim public.demo_claims; _request public.demo_advance_requests; _days integer; _closing numeric; _credits numeric; _debits numeric; _next text; _result jsonb:='{}'::jsonb; _actor text;
BEGIN
  IF _ctx IS NULL THEN RAISE EXCEPTION 'Demo session expired or unavailable'; END IF;
  _ws:=(_ctx->>'workspace_id')::uuid; _role:=_ctx->>'role'; _actor:=CASE WHEN _role='hr_admin' THEN 'HR Administrator' ELSE 'Arjun Kumar' END;
  UPDATE public.demo_sessions SET last_activity_at=now() WHERE id=(_ctx->>'session_id')::uuid;

  IF _action='check_in' THEN
    IF _role<>'employee' THEN RAISE EXCEPTION 'Switch to the Employee demo to check in'; END IF;
    INSERT INTO public.demo_attendance (workspace_id,employee_id,work_date,check_in,status,source,notes)
    VALUES (_ws,'EMP001',(now() AT TIME ZONE 'Asia/Kolkata')::date,(now() AT TIME ZONE 'Asia/Kolkata')::time(0),CASE WHEN (now() AT TIME ZONE 'Asia/Kolkata')::time>'10:15' THEN 'Late' ELSE 'Present' END,'Simulated browser punch','Server timestamp; no real GPS collected')
    ON CONFLICT (workspace_id,employee_id,work_date) DO UPDATE SET check_in=COALESCE(public.demo_attendance.check_in,excluded.check_in),status=excluded.status,source=excluded.source,notes=excluded.notes;
  ELSIF _action='check_out' THEN
    IF _role<>'employee' THEN RAISE EXCEPTION 'Switch to the Employee demo to check out'; END IF;
    UPDATE public.demo_attendance SET check_out=(now() AT TIME ZONE 'Asia/Kolkata')::time(0),source='Simulated browser punch',notes='Server timestamp; no real GPS collected' WHERE workspace_id=_ws AND employee_id='EMP001' AND work_date=(now() AT TIME ZONE 'Asia/Kolkata')::date AND check_in IS NOT NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Check in first'; END IF;
  ELSIF _action='apply_leave' THEN
    IF _role<>'employee' THEN RAISE EXCEPTION 'Switch to the Employee demo to apply for leave'; END IF;
    IF (_payload->>'leave_type') NOT IN ('Paid','Unpaid','Maternity') THEN RAISE EXCEPTION 'Invalid leave type'; END IF;
    IF (_payload->>'from_date')::date<(now() AT TIME ZONE 'Asia/Kolkata')::date OR (_payload->>'to_date')::date<(_payload->>'from_date')::date THEN RAISE EXCEPTION 'Choose valid future dates'; END IF;
    IF length(trim(_payload->>'reason'))<3 OR length(_payload->>'reason')>300 THEN RAISE EXCEPTION 'Enter a reason between 3 and 300 characters'; END IF;
    IF EXISTS (SELECT 1 FROM public.demo_leave_requests WHERE workspace_id=_ws AND employee_id='EMP001' AND status IN ('Pending','Approved') AND from_date<=(_payload->>'to_date')::date AND to_date>=(_payload->>'from_date')::date) THEN RAISE EXCEPTION 'This overlaps another leave request'; END IF;
    IF _payload->>'leave_type'='Paid' THEN
      SELECT count(*) INTO _days FROM generate_series((_payload->>'from_date')::date,(_payload->>'to_date')::date,interval '1 day') d WHERE extract(dow from d)<>0;
      IF _days>2 THEN RAISE EXCEPTION 'A sample paid request can use at most 2 monthly leave credits'; END IF;
      SELECT COALESCE(sum(n),0) INTO _days FROM (SELECT count(*) n FROM public.demo_leave_requests l,generate_series(l.from_date,l.to_date,interval '1 day') d WHERE workspace_id=_ws AND employee_id='EMP001' AND leave_type='Paid' AND status IN ('Pending','Approved') AND to_char(d,'YYYY-MM')=to_char((_payload->>'from_date')::date,'YYYY-MM') AND extract(dow from d)<>0) q;
      IF _days+(SELECT count(*) FROM generate_series((_payload->>'from_date')::date,(_payload->>'to_date')::date,interval '1 day') d WHERE extract(dow from d)<>0)>2 THEN RAISE EXCEPTION 'Insufficient paid leave credit for this month'; END IF;
    END IF;
    INSERT INTO public.demo_leave_requests (workspace_id,employee_id,leave_type,from_date,to_date,reason,requested_by) VALUES (_ws,'EMP001',_payload->>'leave_type',(_payload->>'from_date')::date,(_payload->>'to_date')::date,trim(_payload->>'reason'),auth.uid()) RETURNING id INTO _id;
    _result:=jsonb_build_object('id',_id);
  ELSIF _action='review_leave' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    _status:=_payload->>'status'; IF _status NOT IN ('Approved','Rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
    _id:=(_payload->>'id')::uuid;
    IF _status='Approved' AND EXISTS (SELECT 1 FROM public.demo_leave_requests a JOIN public.demo_leave_requests b ON a.workspace_id=b.workspace_id AND a.employee_id=b.employee_id AND a.id<>b.id AND b.id=_id AND a.status='Approved' AND a.from_date<=b.to_date AND a.to_date>=b.from_date WHERE b.workspace_id=_ws) THEN RAISE EXCEPTION 'Overlaps another approved leave'; END IF;
    UPDATE public.demo_leave_requests SET status=_status,reviewed_by=auth.uid(),reviewed_at=now() WHERE id=_id AND workspace_id=_ws AND status='Pending';
    IF NOT FOUND THEN RAISE EXCEPTION 'Leave request not found or already reviewed'; END IF;
  ELSIF _action='submit_claim' THEN
    IF _role<>'employee' THEN RAISE EXCEPTION 'Switch to the Employee demo to submit a claim'; END IF;
    _amount:=(_payload->>'amount')::numeric;
    IF _amount<=0 OR _amount>50000 OR length(trim(_payload->>'title'))<3 OR (_payload->>'expense_date')::date>(now() AT TIME ZONE 'Asia/Kolkata')::date THEN RAISE EXCEPTION 'Enter a valid sample claim'; END IF;
    INSERT INTO public.demo_claims (workspace_id,employee_id,title,category,expense_date,amount,description,submitted_by) VALUES (_ws,'EMP001',left(trim(_payload->>'title'),150),left(COALESCE(_payload->>'category','Other'),60),(_payload->>'expense_date')::date,_amount,left(COALESCE(_payload->>'description',''),1000),auth.uid()) RETURNING id INTO _id;
    INSERT INTO public.demo_claim_events (workspace_id,claim_id,actor_label,action,comment) VALUES (_ws,_id,'Arjun Kumar','submitted','Fictional sample claim; no bill or personal document collected');
    _result:=jsonb_build_object('id',_id);
  ELSIF _action='review_claim' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    _id:=(_payload->>'id')::uuid; _status:=_payload->>'status'; _reason:=left(COALESCE(_payload->>'comment',''),500);
    SELECT * INTO _claim FROM public.demo_claims WHERE id=_id AND workspace_id=_ws FOR UPDATE;
    IF _claim.id IS NULL THEN RAISE EXCEPTION 'Claim not found'; END IF;
    IF _status='verify' AND _claim.status='Submitted' THEN
      UPDATE public.demo_claims SET status='Verified',verified_by='Technical Manager (simulated)',updated_at=now() WHERE id=_id; _actor:='Technical Manager (simulated)';
    ELSIF _status='approve' AND _claim.status='Verified' THEN
      UPDATE public.demo_claims SET status='Approved',approved_by='Finance Manager (simulated)',updated_at=now() WHERE id=_id; _actor:='Finance Manager (simulated)';
    ELSIF _status='reject' AND _claim.status IN ('Submitted','Verified') AND length(trim(_reason))>=3 THEN
      UPDATE public.demo_claims SET status='Rejected',updated_at=now() WHERE id=_id; _actor:=CASE WHEN _claim.status='Submitted' THEN 'Technical Manager (simulated)' ELSE 'Finance Manager (simulated)' END;
    ELSIF _status='settle' AND _claim.status='Approved' AND (_payload->>'mode') IN ('cash_book','bank') THEN
      UPDATE public.demo_claims SET status='Settled',settle_mode=_payload->>'mode',settled_at=now(),updated_at=now() WHERE id=_id; _actor:='Finance Manager (simulated)';
      IF _payload->>'mode'='cash_book' THEN INSERT INTO public.demo_cashbook_entries (workspace_id,employee_id,month,entry_date,kind,amount,claim_id,note,created_by) VALUES (_ws,_claim.employee_id,to_char((now() AT TIME ZONE 'Asia/Kolkata')::date,'YYYY-MM'),(now() AT TIME ZONE 'Asia/Kolkata')::date,'expense',_claim.amount,_claim.id,_claim.title,auth.uid()); END IF;
    ELSE RAISE EXCEPTION 'Claim cannot move to that stage'; END IF;
    INSERT INTO public.demo_claim_events (workspace_id,claim_id,actor_label,action,comment) VALUES (_ws,_id,_actor,_status,_reason);
  ELSIF _action='request_advance' THEN
    IF _role<>'employee' THEN RAISE EXCEPTION 'Switch to the Employee demo to request an advance'; END IF;
    _amount:=(_payload->>'amount')::numeric; IF _amount<=0 OR _amount>5000 OR length(trim(_payload->>'reason'))<3 THEN RAISE EXCEPTION 'Request ₹1–₹5,000 with a reason'; END IF;
    INSERT INTO public.demo_advance_requests (workspace_id,employee_id,amount,reason,requested_by) VALUES (_ws,'EMP001',_amount,left(trim(_payload->>'reason'),300),auth.uid()) RETURNING id INTO _id; _result:=jsonb_build_object('id',_id);
  ELSIF _action='review_advance' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    _id:=(_payload->>'id')::uuid; _status:=_payload->>'status'; IF _status NOT IN ('Approved','Rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
    SELECT * INTO _request FROM public.demo_advance_requests WHERE id=_id AND workspace_id=_ws AND status='Pending' FOR UPDATE;
    IF _request.id IS NULL THEN RAISE EXCEPTION 'Advance request not found or reviewed'; END IF;
    UPDATE public.demo_advance_requests SET status=_status,reviewed_by=auth.uid(),reviewed_at=now() WHERE id=_id;
    IF _status='Approved' THEN INSERT INTO public.demo_cashbook_entries (workspace_id,employee_id,month,entry_date,kind,amount,note,created_by) VALUES (_ws,_request.employee_id,to_char((now() AT TIME ZONE 'Asia/Kolkata')::date,'YYYY-MM'),(now() AT TIME ZONE 'Asia/Kolkata')::date,'top_up',_request.amount,'Approved fictional advance request',auth.uid()); END IF;
  ELSIF _action='cash_entry' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    _emp:=_payload->>'employee_id'; _month:=_payload->>'month'; _amount:=(_payload->>'amount')::numeric; _status:=_payload->>'kind';
    IF NOT EXISTS(SELECT 1 FROM public.demo_employees WHERE workspace_id=_ws AND id=_emp) OR _month!~'^\d{4}-\d{2}$' OR _amount<=0 OR _amount>100000 OR _status NOT IN ('advance','top_up','return') THEN RAISE EXCEPTION 'Invalid sample cash entry'; END IF;
    INSERT INTO public.demo_cashbook_entries (workspace_id,employee_id,month,entry_date,kind,amount,note,created_by) VALUES (_ws,_emp,_month,(_month||'-01')::date,_status,_amount,left(COALESCE(_payload->>'note','Fictional cash movement'),300),auth.uid());
  ELSIF _action='reconcile_cashbook' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    _emp:=_payload->>'employee_id'; _month:=_payload->>'month';
    IF EXISTS(SELECT 1 FROM public.demo_cashbook_periods WHERE workspace_id=_ws AND employee_id=_emp AND month=_month) THEN RAISE EXCEPTION 'Month already reconciled'; END IF;
    SELECT COALESCE(sum(amount) FILTER(WHERE kind IN ('advance','top_up','carry_forward')),0),COALESCE(sum(amount) FILTER(WHERE kind IN ('expense','return')),0) INTO _credits,_debits FROM public.demo_cashbook_entries WHERE workspace_id=_ws AND employee_id=_emp AND month=_month;
    _closing:=_credits-_debits; INSERT INTO public.demo_cashbook_periods (workspace_id,employee_id,month,credits,debits,closing,reconciled_by) VALUES (_ws,_emp,_month,_credits,_debits,_closing,auth.uid());
    _next:=to_char((_month||'-01')::date+interval '1 month','YYYY-MM');
    IF _closing>0 THEN INSERT INTO public.demo_cashbook_entries (workspace_id,employee_id,month,entry_date,kind,amount,note,created_by) VALUES (_ws,_emp,_next,(_next||'-01')::date,'carry_forward',_closing,'Fictional closing balance carried forward',auth.uid()); END IF;
    IF 5000-GREATEST(_closing,0)>0 THEN INSERT INTO public.demo_cashbook_entries (workspace_id,employee_id,month,entry_date,kind,amount,note,created_by) VALUES (_ws,_emp,_next,(_next||'-01')::date,'advance',5000-GREATEST(_closing,0),'Fictional top-up to ₹5,000 monthly advance',auth.uid()); END IF;
  ELSIF _action='add_employee' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    IF length(trim(_payload->>'name'))<2 OR length(trim(_payload->>'designation'))<2 THEN RAISE EXCEPTION 'Enter a fictional name and designation'; END IF;
    SELECT 'EMP'||lpad((COALESCE(max(substr(id,4)::integer),0)+1)::text,3,'0') INTO _emp FROM public.demo_employees WHERE workspace_id=_ws;
    INSERT INTO public.demo_employees (workspace_id,id,name,designation,department,manager_name,joining_date,location,email,classification,salary) VALUES (_ws,_emp,left(trim(_payload->>'name'),100),left(trim(_payload->>'designation'),100),left(COALESCE(_payload->>'department','Operations'),60),'Nisha Rao',(now() AT TIME ZONE 'Asia/Kolkata')::date,'Bengaluru HQ','fictional.'||lower(_emp)||'@workvue-demo.example',COALESCE(_payload->>'classification','office'),COALESCE(NULLIF(_payload->>'salary','')::numeric,45000));
    _result:=jsonb_build_object('employee_id',_emp);
  ELSIF _action='toggle_employee' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    UPDATE public.demo_employees SET status=CASE WHEN status='Active' THEN 'Inactive' ELSE 'Active' END WHERE workspace_id=_ws AND id=_payload->>'employee_id' AND id<>'EMP001';
    IF NOT FOUND THEN RAISE EXCEPTION 'Employee not found or protected demo persona'; END IF;
  ELSIF _action='process_payroll' THEN
    IF _role<>'hr_admin' THEN RAISE EXCEPTION 'HR Administrator demo required'; END IF;
    _month:=to_char((now() AT TIME ZONE 'Asia/Kolkata')::date,'YYYY-MM');
    INSERT INTO public.demo_payroll (workspace_id,employee_id,month,gross,deductions,net,status,details)
    SELECT _ws,id,_month,salary,round(salary*0.12),salary-round(salary*0.12),'Sample run',jsonb_build_object('basic',round(salary*0.5),'hra',round(salary*0.2),'illustrative_deductions',round(salary*0.12),'fictional',true) FROM public.demo_employees WHERE workspace_id=_ws AND status='Active'
    ON CONFLICT (workspace_id,employee_id,month) DO UPDATE SET gross=excluded.gross,deductions=excluded.deductions,net=excluded.net,status='Sample run',processed_at=now(),details=excluded.details;
  ELSIF _action='correct_attendance' THEN
    IF _role<>'hr_admin' OR length(trim(_payload->>'reason'))<5 OR (_payload->>'status') NOT IN ('Present','Late','Absent','Leave','Half Day') THEN RAISE EXCEPTION 'Valid status and correction reason required'; END IF;
    UPDATE public.demo_attendance SET status=_payload->>'status',notes='HR correction: '||left(trim(_payload->>'reason'),300),source='Fictional HR correction' WHERE workspace_id=_ws AND employee_id=_payload->>'employee_id' AND work_date=(_payload->>'work_date')::date;
    IF NOT FOUND THEN RAISE EXCEPTION 'Attendance record not found'; END IF;
  ELSIF _action='request_regularization' THEN
    IF _role<>'employee' OR length(trim(_payload->>'reason'))<5 THEN RAISE EXCEPTION 'Enter a regularization reason'; END IF;
    INSERT INTO public.demo_regularization_requests (workspace_id,employee_id,work_date,reason,requested_by) VALUES (_ws,'EMP001',(_payload->>'work_date')::date,left(trim(_payload->>'reason'),300),auth.uid()) RETURNING id INTO _id; _result:=jsonb_build_object('id',_id);
  ELSIF _action='review_regularization' THEN
    IF _role<>'hr_admin' OR (_payload->>'status') NOT IN ('Approved','Rejected') THEN RAISE EXCEPTION 'Invalid regularization review'; END IF;
    UPDATE public.demo_regularization_requests SET status=_payload->>'status',reviewed_by=auth.uid(),reviewed_at=now() WHERE workspace_id=_ws AND id=(_payload->>'id')::uuid AND status='Pending';
    IF NOT FOUND THEN RAISE EXCEPTION 'Request not found or already reviewed'; END IF;
    IF _payload->>'status'='Approved' THEN UPDATE public.demo_attendance a SET status='Present',notes='Approved fictional regularization' FROM public.demo_regularization_requests r WHERE r.id=(_payload->>'id')::uuid AND a.workspace_id=_ws AND a.employee_id=r.employee_id AND a.work_date=r.work_date; END IF;
  ELSIF _action='contact_hr' THEN
    IF _role<>'employee' OR length(trim(_payload->>'message'))<3 THEN RAISE EXCEPTION 'Enter a sample message'; END IF;
    _result:=jsonb_build_object('delivery','not_sent');
  ELSE RAISE EXCEPTION 'Unknown demo action'; END IF;

  INSERT INTO public.demo_activity (workspace_id,actor_id,actor_role,action,entity,entity_id,detail) VALUES (_ws,auth.uid(),_role,_action,split_part(_action,'_',1),COALESCE(_id::text,_emp),jsonb_build_object('sample',true,'result',_result));
  RETURN _result||jsonb_build_object('ok',true,'action',_action);
END $$;
REVOKE EXECUTE ON FUNCTION public.demo_perform_action(jsonb) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.demo_perform_action(jsonb) TO authenticated;
