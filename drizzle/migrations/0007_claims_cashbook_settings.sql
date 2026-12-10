CREATE TABLE public.company_settings (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  monthly_advance numeric NOT NULL DEFAULT 5000,
  shift_hours numeric NOT NULL DEFAULT 9,
  screenshot_protection boolean NOT NULL DEFAULT false,
  watermark_sensitive boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cs_adv CHECK (monthly_advance >= 0 AND monthly_advance <= 10000000),
  CONSTRAINT cs_hours CHECK (shift_hours > 0 AND shift_hours <= 24)
);
GRANT SELECT, INSERT, UPDATE ON public.company_settings TO authenticated;
GRANT ALL ON public.company_settings TO service_role;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view settings" ON public.company_settings FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()) OR public.is_platform_staff(auth.uid()));
CREATE POLICY "HR manage settings" ON public.company_settings FOR ALL TO authenticated USING (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin')) WITH CHECK (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'));
INSERT INTO public.company_settings (company_id) SELECT id FROM public.companies ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_finance_or_hr(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT exists (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('finance_manager','hr_admin')) $$;
CREATE OR REPLACE FUNCTION public.is_reviewer(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT exists (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('finance_manager','hr_admin','technical_manager','manager')) $$;
REVOKE EXECUTE ON FUNCTION public.is_finance_or_hr(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.is_reviewer(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_finance_or_hr(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_reviewer(uuid) TO authenticated;

CREATE TABLE public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  expense_date date NOT NULL,
  amount numeric NOT NULL,
  description text NOT NULL DEFAULT '',
  bill_hash text,
  status text NOT NULL DEFAULT 'Submitted',
  settle_mode text,
  submitted_by uuid NOT NULL DEFAULT auth.uid(),
  verified_by uuid, verified_at timestamptz,
  approved_by uuid, approved_at timestamptz,
  settled_by uuid, settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cl_amt CHECK (amount > 0 AND amount <= 10000000),
  CONSTRAINT cl_status CHECK (status IN ('Submitted','Verified','Approved','Rejected','Settled')),
  CONSTRAINT cl_len CHECK (char_length(title) <= 150 AND char_length(category) <= 60 AND char_length(description) <= 2000),
  CONSTRAINT cl_mode CHECK (settle_mode IS NULL OR settle_mode IN ('cash_book','bank'))
);
CREATE INDEX claims_company_idx ON public.claims (company_id, status);
GRANT SELECT, INSERT ON public.claims TO authenticated;
GRANT ALL ON public.claims TO service_role;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View claims" ON public.claims FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()) AND (employee_id = public.my_employee_id() OR public.is_reviewer(auth.uid())));
CREATE POLICY "Submit claims" ON public.claims FOR INSERT TO authenticated WITH CHECK (company_id = public.company_of(auth.uid()) AND submitted_by = auth.uid() AND status = 'Submitted' AND verified_by IS NULL AND approved_by IS NULL AND settled_by IS NULL AND (employee_id = public.my_employee_id() OR public.has_role(auth.uid(),'hr_admin')));

CREATE TABLE public.claim_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL REFERENCES public.claims(id) ON DELETE CASCADE,
  company_id uuid NOT NULL,
  actor_id uuid NOT NULL DEFAULT auth.uid(),
  action text NOT NULL,
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ce_len CHECK (char_length(comment) <= 2000)
);
GRANT SELECT, INSERT ON public.claim_events TO authenticated;
GRANT ALL ON public.claim_events TO service_role;
ALTER TABLE public.claim_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View claim events" ON public.claim_events FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.claims c WHERE c.id = claim_id));
CREATE POLICY "Comment on visible claims" ON public.claim_events FOR INSERT TO authenticated WITH CHECK (action = 'comment' AND actor_id = auth.uid() AND company_id = public.company_of(auth.uid()) AND EXISTS (SELECT 1 FROM public.claims c WHERE c.id = claim_id AND c.company_id = public.company_of(auth.uid())));

CREATE TABLE public.claim_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL REFERENCES public.claims(id) ON DELETE CASCADE,
  company_id uuid NOT NULL,
  path text NOT NULL,
  file_name text NOT NULL,
  sha256 text NOT NULL,
  uploaded_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.claim_files TO authenticated;
GRANT ALL ON public.claim_files TO service_role;
ALTER TABLE public.claim_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View claim files" ON public.claim_files FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.claims c WHERE c.id = claim_id));
CREATE POLICY "Attach to own claim" ON public.claim_files FOR INSERT TO authenticated WITH CHECK (uploaded_by = auth.uid() AND company_id = public.company_of(auth.uid()) AND path LIKE company_id::text || '/%' AND EXISTS (SELECT 1 FROM public.claims c WHERE c.id = claim_id AND c.company_id = public.company_of(auth.uid()) AND c.submitted_by = auth.uid() AND c.status IN ('Submitted','Rejected')));

CREATE OR REPLACE FUNCTION public.claims_no_duplicate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.claims c WHERE c.company_id = NEW.company_id AND c.id <> NEW.id AND c.status <> 'Rejected'
     AND ((NEW.bill_hash IS NOT NULL AND c.bill_hash = NEW.bill_hash)
       OR (c.employee_id = NEW.employee_id AND c.expense_date = NEW.expense_date AND c.amount = NEW.amount AND lower(c.category) = lower(NEW.category)))) THEN
    RAISE EXCEPTION 'Duplicate claim: this expense or bill has already been claimed';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER claims_no_duplicate BEFORE INSERT OR UPDATE ON public.claims FOR EACH ROW EXECUTE FUNCTION public.claims_no_duplicate();
CREATE OR REPLACE FUNCTION public.claim_files_no_duplicate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.claim_files f JOIN public.claims c ON c.id = f.claim_id WHERE f.company_id = NEW.company_id AND f.sha256 = NEW.sha256 AND f.claim_id <> NEW.claim_id AND c.status <> 'Rejected') THEN
    RAISE EXCEPTION 'Duplicate bill: this file is already attached to another claim';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER claim_files_no_duplicate BEFORE INSERT ON public.claim_files FOR EACH ROW EXECUTE FUNCTION public.claim_files_no_duplicate();
CREATE OR REPLACE FUNCTION public.claim_submitted_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.claim_events (claim_id, company_id, actor_id, action, comment) VALUES (NEW.id, NEW.company_id, NEW.submitted_by, 'submitted', '');
  RETURN NEW;
END $$;
CREATE TRIGGER claim_submitted_event AFTER INSERT ON public.claims FOR EACH ROW EXECUTE FUNCTION public.claim_submitted_event();

CREATE TABLE public.cashbook_periods (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  month text NOT NULL,
  opening numeric NOT NULL,
  credits numeric NOT NULL,
  debits numeric NOT NULL,
  closing numeric NOT NULL,
  reconciled_by uuid NOT NULL,
  reconciled_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, employee_id, month)
);
GRANT SELECT ON public.cashbook_periods TO authenticated;
GRANT ALL ON public.cashbook_periods TO service_role;
ALTER TABLE public.cashbook_periods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View periods" ON public.cashbook_periods FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()) AND (employee_id = public.my_employee_id() OR public.is_reviewer(auth.uid())));

CREATE TABLE public.cashbook_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  month text NOT NULL,
  entry_date date NOT NULL DEFAULT current_date,
  kind text NOT NULL,
  amount numeric NOT NULL,
  claim_id uuid UNIQUE REFERENCES public.claims(id),
  note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cb_kind CHECK (kind IN ('advance','top_up','expense','return','carry_forward')),
  CONSTRAINT cb_amt CHECK (amount > 0 AND amount <= 10000000),
  CONSTRAINT cb_month CHECK (month ~ '^\d{4}-\d{2}$'),
  CONSTRAINT cb_claim CHECK ((kind = 'expense') = (claim_id IS NOT NULL))
);
CREATE INDEX cashbook_emp_idx ON public.cashbook_entries (company_id, employee_id, month);
GRANT SELECT, INSERT ON public.cashbook_entries TO authenticated;
GRANT ALL ON public.cashbook_entries TO service_role;
ALTER TABLE public.cashbook_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View cash book" ON public.cashbook_entries FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()) AND (employee_id = public.my_employee_id() OR public.is_reviewer(auth.uid())));
CREATE POLICY "Finance record cash" ON public.cashbook_entries FOR INSERT TO authenticated WITH CHECK (company_id = public.company_of(auth.uid()) AND public.is_finance_or_hr(auth.uid()) AND created_by = auth.uid() AND kind IN ('advance','top_up','return') AND NOT EXISTS (SELECT 1 FROM public.cashbook_periods p WHERE p.company_id = cashbook_entries.company_id AND p.employee_id = cashbook_entries.employee_id AND p.month = cashbook_entries.month));

CREATE OR REPLACE FUNCTION public.claim_action(_claim uuid, _action text, _comment text DEFAULT '', _mode text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.claims; me uuid := auth.uid(); co uuid := public.company_of(auth.uid());
  tech boolean := public.has_role(auth.uid(),'technical_manager') OR public.has_role(auth.uid(),'hr_admin');
  fin boolean := public.has_role(auth.uid(),'finance_manager') OR public.has_role(auth.uid(),'hr_admin');
BEGIN
  SELECT * INTO c FROM public.claims WHERE id = _claim AND company_id = co FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Claim not found'; END IF;
  IF char_length(coalesce(_comment,'')) > 2000 THEN RAISE EXCEPTION 'Comment too long'; END IF;
  IF _action = 'verify' THEN
    IF NOT tech OR c.status <> 'Submitted' THEN RAISE EXCEPTION 'Only a Technical Manager can verify a submitted claim'; END IF;
    IF c.submitted_by = me THEN RAISE EXCEPTION 'You cannot verify your own claim'; END IF;
    UPDATE public.claims SET status='Verified', verified_by=me, verified_at=now(), updated_at=now() WHERE id=_claim;
  ELSIF _action = 'approve' THEN
    IF NOT fin OR c.status <> 'Verified' THEN RAISE EXCEPTION 'Only a Finance Manager can approve a verified claim'; END IF;
    IF c.submitted_by = me OR c.verified_by = me THEN RAISE EXCEPTION 'Approval needs a different person from the submitter and verifier'; END IF;
    UPDATE public.claims SET status='Approved', approved_by=me, approved_at=now(), updated_at=now() WHERE id=_claim;
  ELSIF _action = 'reject' THEN
    IF coalesce(trim(_comment),'') = '' THEN RAISE EXCEPTION 'A rejection reason is required'; END IF;
    IF NOT ((c.status='Submitted' AND tech) OR (c.status='Verified' AND fin)) THEN RAISE EXCEPTION 'You cannot reject this claim at its current stage'; END IF;
    UPDATE public.claims SET status='Rejected', updated_at=now() WHERE id=_claim;
  ELSIF _action = 'resubmit' THEN
    IF c.status <> 'Rejected' OR c.submitted_by <> me THEN RAISE EXCEPTION 'Only the submitter can resubmit a rejected claim'; END IF;
    UPDATE public.claims SET status='Submitted', verified_by=NULL, verified_at=NULL, approved_by=NULL, approved_at=NULL, updated_at=now() WHERE id=_claim;
  ELSIF _action = 'settle' THEN
    IF NOT fin OR c.status <> 'Approved' THEN RAISE EXCEPTION 'Only Finance can settle an approved claim'; END IF;
    IF _mode IS NULL OR _mode NOT IN ('cash_book','bank') THEN RAISE EXCEPTION 'Choose cash book or bank settlement'; END IF;
    UPDATE public.claims SET status='Settled', settled_by=me, settled_at=now(), settle_mode=_mode, updated_at=now() WHERE id=_claim;
    IF _mode = 'cash_book' THEN
      IF EXISTS (SELECT 1 FROM public.cashbook_periods p WHERE p.company_id=co AND p.employee_id=c.employee_id AND p.month=to_char(now() AT TIME ZONE 'Asia/Kolkata','YYYY-MM')) THEN
        RAISE EXCEPTION 'This month is already reconciled for the employee';
      END IF;
      INSERT INTO public.cashbook_entries (company_id, employee_id, month, kind, amount, claim_id, note, created_by)
      VALUES (co, c.employee_id, to_char(now() AT TIME ZONE 'Asia/Kolkata','YYYY-MM'), 'expense', c.amount, c.id, c.title, me);
    END IF;
  ELSE RAISE EXCEPTION 'Unknown action';
  END IF;
  INSERT INTO public.claim_events (claim_id, company_id, actor_id, action, comment) VALUES (_claim, co, me, _action, coalesce(_comment,''));
  INSERT INTO public.audit_log (company_id, actor_id, action, entity, entity_id, detail) VALUES (co, me, 'claim_'||_action, 'claim', _claim::text, jsonb_build_object('comment', _comment, 'mode', _mode));
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_action(uuid, text, text, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.claim_action(uuid, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cashbook_reconcile(_employee text, _month text, _fresh_advance boolean DEFAULT true)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE co uuid := public.company_of(auth.uid()); cr numeric; dr numeric; cl numeric; nxt text; adv numeric;
BEGIN
  IF NOT public.is_finance_or_hr(auth.uid()) THEN RAISE EXCEPTION 'Only Finance or HR can reconcile'; END IF;
  IF _month !~ '^\d{4}-\d{2}$' THEN RAISE EXCEPTION 'Bad month'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.employees WHERE id=_employee AND company_id=co) THEN RAISE EXCEPTION 'Employee not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.cashbook_periods WHERE company_id=co AND employee_id=_employee AND month=_month) THEN RAISE EXCEPTION 'Month already reconciled'; END IF;
  SELECT coalesce(sum(amount) FILTER (WHERE kind IN ('advance','top_up','carry_forward')),0), coalesce(sum(amount) FILTER (WHERE kind IN ('expense','return')),0)
    INTO cr, dr FROM public.cashbook_entries WHERE company_id=co AND employee_id=_employee AND month=_month;
  cl := cr - dr;
  INSERT INTO public.cashbook_periods VALUES (co, _employee, _month, 0, cr, dr, cl, auth.uid(), now());
  nxt := to_char((_month||'-01')::date + interval '1 month','YYYY-MM');
  IF cl > 0 THEN
    INSERT INTO public.cashbook_entries (company_id, employee_id, month, entry_date, kind, amount, note, created_by) VALUES (co, _employee, nxt, (nxt||'-01')::date, 'carry_forward', cl, 'Closing balance of '||_month, auth.uid());
  END IF;
  IF _fresh_advance THEN
    SELECT monthly_advance INTO adv FROM public.company_settings WHERE company_id=co;
    adv := coalesce(adv, 5000) - greatest(cl, 0);
    IF adv > 0 THEN
      INSERT INTO public.cashbook_entries (company_id, employee_id, month, entry_date, kind, amount, note, created_by) VALUES (co, _employee, nxt, (nxt||'-01')::date, 'advance', adv, 'Fresh advance (top-up to monthly limit)', auth.uid());
    END IF;
  END IF;
  INSERT INTO public.audit_log (company_id, actor_id, action, entity, entity_id, detail) VALUES (co, auth.uid(), 'cashbook_reconcile', 'cashbook', _employee, jsonb_build_object('month', _month, 'closing', cl));
  RETURN cl;
END $$;
REVOKE EXECUTE ON FUNCTION public.cashbook_reconcile(text, text, boolean) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.cashbook_reconcile(text, text, boolean) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.claims_no_duplicate() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.claim_files_no_duplicate() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.claim_submitted_event() FROM anon, authenticated, public;