CREATE POLICY "No self attendance edits" ON public.attendance_records AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (employee_id IS DISTINCT FROM public.my_employee_id());
CREATE POLICY "No self attendance updates" ON public.attendance_records AS RESTRICTIVE FOR UPDATE TO authenticated USING (employee_id IS DISTINCT FROM public.my_employee_id()) WITH CHECK (employee_id IS DISTINCT FROM public.my_employee_id());
CREATE POLICY "No self LOP review" ON public.lop_proposals AS RESTRICTIVE FOR UPDATE TO authenticated USING (employee_id IS DISTINCT FROM public.my_employee_id()) WITH CHECK (employee_id IS DISTINCT FROM public.my_employee_id());
CREATE POLICY "No self LOP delete" ON public.lop_proposals AS RESTRICTIVE FOR DELETE TO authenticated USING (employee_id IS DISTINCT FROM public.my_employee_id());
CREATE POLICY "No self cash entries" ON public.cashbook_entries AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (employee_id IS DISTINCT FROM public.my_employee_id());

CREATE OR REPLACE FUNCTION public.cashbook_reconcile(_employee text, _month text, _fresh_advance boolean DEFAULT true)
 RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE co uuid := public.company_of(auth.uid()); cr numeric; dr numeric; cl numeric; nxt text; adv numeric;
BEGIN
  IF NOT public.is_finance_or_hr(auth.uid()) THEN RAISE EXCEPTION 'Only Finance or HR can reconcile'; END IF;
  IF _employee IS NOT DISTINCT FROM public.my_employee_id() THEN RAISE EXCEPTION 'You cannot reconcile your own cash book'; END IF;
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
END $function$;

CREATE OR REPLACE FUNCTION public.accept_invitation(_token text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _inv public.company_invitations; _email text; _confirmed timestamptz; _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO _inv FROM public.company_invitations WHERE token = _token FOR UPDATE;
  IF NOT FOUND OR _inv.accepted_at IS NOT NULL OR _inv.expires_at < now() THEN RAISE EXCEPTION 'This invitation is invalid, used or expired'; END IF;
  SELECT email, email_confirmed_at INTO _email, _confirmed FROM auth.users WHERE id = _uid;
  IF lower(_email) <> lower(_inv.email) THEN RAISE EXCEPTION 'Sign in with the invited email address (%)', _inv.email; END IF;
  IF _confirmed IS NULL THEN RAISE EXCEPTION 'Confirm your email address first, then open the invitation link again'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles r JOIN public.companies c ON c.id = r.company_id WHERE r.user_id = _uid AND r.company_id <> _inv.company_id AND NOT c.is_demo) THEN
    RAISE EXCEPTION 'This account already belongs to another customer company';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _uid AND company_id <> _inv.company_id;
  UPDATE public.employees SET user_id = NULL WHERE user_id = _uid AND company_id <> _inv.company_id;
  INSERT INTO public.user_roles (user_id, company_id, role) VALUES (_uid, _inv.company_id, _inv.role) ON CONFLICT DO NOTHING;
  IF _inv.employee_id IS NOT NULL THEN
    UPDATE public.employees SET user_id = _uid WHERE company_id = _inv.company_id AND id = _inv.employee_id AND user_id IS NULL;
  END IF;
  UPDATE public.company_invitations SET accepted_at = now(), accepted_by = _uid WHERE id = _inv.id;
  INSERT INTO public.audit_log (company_id, actor_id, action, entity, entity_id, detail) VALUES (_inv.company_id, _uid, 'accept_invitation', 'user', _uid::text, jsonb_build_object('role', _inv.role));
  RETURN _inv.company_id;
END $function$;