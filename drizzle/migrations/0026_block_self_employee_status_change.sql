CREATE OR REPLACE FUNCTION public.prevent_self_employee_status_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND OLD.user_id = auth.uid()
     AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
    RAISE EXCEPTION 'You cannot change the status or account link of your own employee record';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.prevent_self_employee_status_change() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS trg_prevent_self_employee_status_change ON public.employees;
CREATE TRIGGER trg_prevent_self_employee_status_change BEFORE UPDATE ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.prevent_self_employee_status_change();