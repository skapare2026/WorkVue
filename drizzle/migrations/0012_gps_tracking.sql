CREATE TABLE public.gps_settings (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  interval_minutes int NOT NULL DEFAULT 5 CHECK (interval_minutes BETWEEN 1 AND 60),
  accuracy_threshold_m int NOT NULL DEFAULT 100 CHECK (accuracy_threshold_m BETWEEN 5 AND 5000),
  retention_days int NOT NULL DEFAULT 90 CHECK (retention_days BETWEEN 7 AND 730),
  tracked_categories text[] NOT NULL DEFAULT '{field_executive}',
  checkin_categories text[] NOT NULL DEFAULT '{field_executive}',
  geofence_enforced boolean NOT NULL DEFAULT false,
  notice text NOT NULL DEFAULT 'Your location is recorded at check-in, check-out and, for field roles, every few minutes while you are checked in during shift hours and this page is open. It is never recorded outside working hours.',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.gps_settings TO authenticated;
GRANT ALL ON public.gps_settings TO service_role;
ALTER TABLE public.gps_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view gps settings" ON public.gps_settings FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()));
CREATE POLICY "HR manage gps settings" ON public.gps_settings FOR ALL TO authenticated
  USING (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'))
  WITH CHECK (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'));
INSERT INTO public.gps_settings (company_id) SELECT id FROM public.companies ON CONFLICT DO NOTHING;

CREATE TABLE public.geofences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'office' CHECK (kind IN ('office','site')),
  lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  radius_m int NOT NULL DEFAULT 200 CHECK (radius_m BETWEEN 20 AND 20000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.geofences TO authenticated;
GRANT ALL ON public.geofences TO service_role;
ALTER TABLE public.geofences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view geofences" ON public.geofences FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()));
CREATE POLICY "HR manage geofences" ON public.geofences FOR ALL TO authenticated
  USING (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'))
  WITH CHECK (company_id = public.company_of(auth.uid()) AND public.has_role(auth.uid(),'hr_admin'));

CREATE OR REPLACE FUNCTION public.can_view_location(_company uuid, _employee text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _company = public.company_of(auth.uid()) AND (
    public.has_role(auth.uid(),'hr_admin')
    OR _employee = public.my_employee_id()
    OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = _employee AND e.company_id = _company AND e.manager_id IS NOT NULL AND e.manager_id = public.my_employee_id()))
$$;

CREATE TABLE public.tracking_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  user_id uuid NOT NULL,
  work_date date NOT NULL,
  source text NOT NULL DEFAULT 'web',
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  end_reason text,
  last_point_at timestamptz,
  last_error text,
  UNIQUE (employee_id, work_date)
);
GRANT SELECT ON public.tracking_sessions TO authenticated;
GRANT ALL ON public.tracking_sessions TO service_role;
ALTER TABLE public.tracking_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authorized view sessions" ON public.tracking_sessions FOR SELECT TO authenticated USING (public.can_view_location(company_id, employee_id));

CREATE TABLE public.location_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  session_id uuid REFERENCES public.tracking_sessions(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('check_in','check_out','track')),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  accuracy_m double precision NOT NULL,
  captured_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  geofence_id uuid REFERENCES public.geofences(id) ON DELETE SET NULL,
  low_accuracy boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'web'
);
CREATE INDEX location_points_emp_time ON public.location_points (employee_id, recorded_at);
GRANT SELECT ON public.location_points TO authenticated;
GRANT ALL ON public.location_points TO service_role;
ALTER TABLE public.location_points ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authorized view points" ON public.location_points FOR SELECT TO authenticated USING (public.can_view_location(company_id, employee_id));

CREATE TABLE public.gps_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  ok boolean NOT NULL,
  error_code text,
  accuracy_m double precision,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.gps_tests TO authenticated;
GRANT ALL ON public.gps_tests TO service_role;
ALTER TABLE public.gps_tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View gps tests" ON public.gps_tests FOR SELECT TO authenticated USING (company_id = public.company_of(auth.uid()) AND (user_id = auth.uid() OR public.has_role(auth.uid(),'hr_admin')));
CREATE POLICY "Log own gps tests" ON public.gps_tests FOR INSERT TO authenticated WITH CHECK (company_id = public.company_of(auth.uid()) AND user_id = auth.uid());

-- Internal: store one point for the caller's own employee record.
CREATE OR REPLACE FUNCTION public._store_point(_co uuid, _emp text, _sess uuid, _kind text, _lat double precision, _lng double precision, _acc double precision, _captured timestamptz, _source text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _s public.gps_settings; _fence uuid; _id uuid;
BEGIN
  IF _lat IS NULL OR _lng IS NULL OR _lat NOT BETWEEN -90 AND 90 OR _lng NOT BETWEEN -180 AND 180 THEN RAISE EXCEPTION 'Invalid coordinates'; END IF;
  IF _acc IS NULL OR _acc < 0 OR _acc > 100000 THEN RAISE EXCEPTION 'Invalid accuracy'; END IF;
  SELECT * INTO _s FROM public.gps_settings WHERE company_id = _co;
  SELECT g.id INTO _fence FROM public.geofences g WHERE g.company_id = _co
    AND 2 * 6371000 * asin(sqrt(power(sin(radians(_lat - g.lat)/2),2) + cos(radians(g.lat))*cos(radians(_lat))*power(sin(radians(_lng - g.lng)/2),2))) <= g.radius_m
    ORDER BY g.radius_m LIMIT 1;
  INSERT INTO public.location_points (company_id, employee_id, session_id, kind, lat, lng, accuracy_m, captured_at, geofence_id, low_accuracy, source)
  VALUES (_co, _emp, _sess, _kind, _lat, _lng, _acc, LEAST(COALESCE(_captured, now()), now()), _fence, _acc > COALESCE(_s.accuracy_threshold_m, 100), _source)
  RETURNING id INTO _id;
  IF _sess IS NOT NULL THEN UPDATE public.tracking_sessions SET last_point_at = now(), last_error = NULL WHERE id = _sess; END IF;
  RETURN jsonb_build_object('id', _id, 'geofence_id', _fence, 'low_accuracy', _acc > COALESCE(_s.accuracy_threshold_m, 100));
END $$;
REVOKE EXECUTE ON FUNCTION public._store_point(uuid,text,uuid,text,double precision,double precision,double precision,timestamptz,text) FROM anon, authenticated, public;

-- Check-in / check-out with optional location. Server time stays authoritative.
CREATE OR REPLACE FUNCTION public.attendance_punch_geo(_employee_id text, _kind text, _lat double precision DEFAULT NULL, _lng double precision DEFAULT NULL, _accuracy double precision DEFAULT NULL, _captured_at timestamptz DEFAULT NULL, _error text DEFAULT NULL, _source text DEFAULT 'web')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _co uuid := public.company_of(auth.uid()); _s public.gps_settings; _cls text; _self boolean;
  _today date := (now() at time zone 'Asia/Kolkata')::date; _sess uuid; _res jsonb := '{}'::jsonb; _req boolean;
BEGIN
  IF _source NOT IN ('web','android') THEN RAISE EXCEPTION 'Invalid source'; END IF;
  PERFORM public.attendance_punch(_employee_id, _kind);
  _self := _employee_id = public.my_employee_id();
  IF NOT _self THEN RETURN jsonb_build_object('location', 'not_applicable'); END IF;
  SELECT * INTO _s FROM public.gps_settings WHERE company_id = _co;
  SELECT classification::text INTO _cls FROM public.employees WHERE id = _employee_id;
  _req := COALESCE(_s.enabled, false) AND _cls = ANY (COALESCE(_s.checkin_categories, '{}'));
  IF NOT COALESCE(_s.enabled, false) THEN RETURN jsonb_build_object('location', 'disabled'); END IF;
  IF _kind = 'in' AND _cls = ANY (_s.tracked_categories) THEN
    INSERT INTO public.tracking_sessions (company_id, employee_id, user_id, work_date, source)
    VALUES (_co, _employee_id, auth.uid(), _today, _source)
    ON CONFLICT (employee_id, work_date) DO UPDATE SET ended_at = NULL, end_reason = NULL
    RETURNING id INTO _sess;
  ELSE
    SELECT id INTO _sess FROM public.tracking_sessions WHERE employee_id = _employee_id AND work_date = _today;
  END IF;
  IF _lat IS NOT NULL THEN
    _res := public._store_point(_co, _employee_id, _sess, CASE WHEN _kind = 'in' THEN 'check_in' ELSE 'check_out' END, _lat, _lng, _accuracy, _captured_at, _source);
    IF _s.geofence_enforced AND _cls = 'office' AND (_res->>'geofence_id') IS NULL THEN
      INSERT INTO public.regularization_requests (company_id, employee_id, work_date, reason, requested_by)
      VALUES (_co, _employee_id, _today, 'Auto: ' || _kind || ' recorded outside all office/site geofences', auth.uid());
      _res := _res || '{"outside_geofence":true}'::jsonb;
    END IF;
  ELSIF _req THEN
    INSERT INTO public.regularization_requests (company_id, employee_id, work_date, reason, requested_by)
    VALUES (_co, _employee_id, _today, 'Auto: location capture failed at check-' || _kind || ' (' || COALESCE(left(_error, 80), 'unknown') || ')', auth.uid());
    _res := '{"regularization_raised":true}'::jsonb;
  END IF;
  IF _kind = 'out' AND _sess IS NOT NULL THEN UPDATE public.tracking_sessions SET ended_at = now(), end_reason = 'check_out' WHERE id = _sess; END IF;
  INSERT INTO public.audit_log (company_id, actor_id, action, entity, entity_id, detail)
  VALUES (_co, auth.uid(), 'gps_punch_' || _kind, 'attendance', _employee_id, jsonb_build_object('located', _lat IS NOT NULL, 'error', _error, 'source', _source));
  RETURN jsonb_build_object('location', CASE WHEN _lat IS NULL THEN 'failed' ELSE 'captured' END, 'tracking', _sess IS NOT NULL AND _kind = 'in') || _res;
END $$;

-- Periodic foreground (web) or native (android) tracking point. Rejected outside the active session or shift window.
CREATE OR REPLACE FUNCTION public.record_location(_lat double precision, _lng double precision, _accuracy double precision, _captured_at timestamptz DEFAULT NULL, _source text DEFAULT 'web')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _co uuid := public.company_of(auth.uid()); _emp text := public.my_employee_id(); _s public.gps_settings; _p public.shift_policies;
  _now timestamp := (now() at time zone 'Asia/Kolkata'); _sess public.tracking_sessions;
BEGIN
  IF _co IS NULL OR _emp IS NULL THEN RAISE EXCEPTION 'Account not linked to an employee'; END IF;
  IF _source NOT IN ('web','android') THEN RAISE EXCEPTION 'Invalid source'; END IF;
  SELECT * INTO _s FROM public.gps_settings WHERE company_id = _co;
  IF NOT COALESCE(_s.enabled, false) THEN RETURN '{"stored":false,"reason":"disabled"}'; END IF;
  SELECT * INTO _p FROM public.shift_policies WHERE company_id = _co;
  SELECT * INTO _sess FROM public.tracking_sessions WHERE employee_id = _emp AND work_date = _now::date AND ended_at IS NULL;
  IF _sess.id IS NULL THEN RETURN '{"stored":false,"reason":"no_active_session","stop":true}'; END IF;
  IF _now::time > COALESCE(_p.end_time, '19:00') OR _now::time < COALESCE(_p.start_time, '10:00') - interval '2 hours' THEN
    UPDATE public.tracking_sessions SET ended_at = now(), end_reason = 'outside_hours' WHERE id = _sess.id;
    RETURN '{"stored":false,"reason":"outside_hours","stop":true}';
  END IF;
  IF _sess.last_point_at IS NOT NULL AND now() - _sess.last_point_at < make_interval(secs => _s.interval_minutes * 60 * 0.8) THEN
    RETURN '{"stored":false,"reason":"too_soon"}';
  END IF;
  RETURN public._store_point(_co, _emp, _sess.id, 'track', _lat, _lng, _accuracy, _captured_at, _source) || '{"stored":true}'::jsonb;
END $$;

CREATE OR REPLACE FUNCTION public.report_tracking_error(_error text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.tracking_sessions SET last_error = left(_error, 120)
  WHERE employee_id = public.my_employee_id() AND work_date = (now() at time zone 'Asia/Kolkata')::date AND ended_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.purge_old_locations()
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _co uuid := public.company_of(auth.uid()); _n int; _days int;
BEGIN
  IF NOT public.has_role(auth.uid(),'hr_admin') THEN RAISE EXCEPTION 'HR Admin only'; END IF;
  SELECT retention_days INTO _days FROM public.gps_settings WHERE company_id = _co;
  DELETE FROM public.location_points WHERE company_id = _co AND recorded_at < now() - make_interval(days => COALESCE(_days, 90));
  GET DIAGNOSTICS _n = ROW_COUNT;
  INSERT INTO public.audit_log (company_id, actor_id, action, entity, detail) VALUES (_co, auth.uid(), 'purge_locations', 'location_points', jsonb_build_object('deleted', _n, 'retention_days', _days));
  RETURN _n;
END $$;

-- Authorized shift closure also ends open tracking sessions.
CREATE OR REPLACE FUNCTION public.end_stale_tracking()
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n int;
BEGIN
  UPDATE public.tracking_sessions SET ended_at = now(), end_reason = 'shift_closed'
  WHERE company_id = public.company_of(auth.uid()) AND ended_at IS NULL AND work_date < (now() at time zone 'Asia/Kolkata')::date;
  GET DIAGNOSTICS _n = ROW_COUNT; RETURN _n;
END $$;

REVOKE EXECUTE ON FUNCTION public.can_view_location(uuid,text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.attendance_punch_geo(text,text,double precision,double precision,double precision,timestamptz,text,text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.record_location(double precision,double precision,double precision,timestamptz,text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.report_tracking_error(text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.purge_old_locations() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.end_stale_tracking() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.can_view_location(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_punch_geo(text,text,double precision,double precision,double precision,timestamptz,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_location(double precision,double precision,double precision,timestamptz,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_tracking_error(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.purge_old_locations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_stale_tracking() TO authenticated;

INSERT INTO public.geofences (company_id, name, kind, lat, lng, radius_m)
SELECT id, 'Head office (sample)', 'office', 12.9716, 77.5946, 300 FROM public.companies WHERE is_demo;