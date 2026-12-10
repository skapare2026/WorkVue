create unique index if not exists employees_user_id_unique on public.employees(user_id) where user_id is not null;

create or replace function public.company_accounts()
returns table (user_id uuid, email text, employee_id text)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, (select e.id from public.employees e where e.user_id = u.id)
  from auth.users u
  join public.user_roles r on r.user_id = u.id
  where r.company_id = public.company_of(auth.uid()) and public.has_role(auth.uid(), 'hr_admin')
  group by u.id, u.email
  order by u.email
$$;

create or replace function public.link_employee_account(_employee_id text, _user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _co uuid := public.company_of(auth.uid());
begin
  if not public.has_role(auth.uid(), 'hr_admin') then raise exception 'Only HR Admin can link accounts'; end if;
  if not exists (select 1 from public.employees where id = _employee_id and company_id = _co) then raise exception 'Employee not found'; end if;
  if _user_id is not null then
    if not exists (select 1 from public.user_roles where user_id = _user_id and company_id = _co) then raise exception 'Account is not in your company'; end if;
    if exists (select 1 from public.employees where user_id = _user_id and id <> _employee_id) then raise exception 'This account is already linked to another employee'; end if;
  end if;
  update public.employees set user_id = _user_id where id = _employee_id;
  insert into public.audit_log (company_id, actor_id, action, entity, entity_id, detail)
  values (_co, auth.uid(), case when _user_id is null then 'employee.unlink_account' else 'employee.link_account' end, 'employee', _employee_id, jsonb_build_object('user_id', _user_id));
end $$;

create or replace function public.auto_link_employee()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.employees set user_id = new.id
  where user_id is null and lower(email) = lower(new.email)
    and not exists (select 1 from public.employees where user_id = new.id);
  return new;
end $$;
drop trigger if exists on_auth_user_link_employee on auth.users;
create trigger on_auth_user_link_employee after insert on auth.users
  for each row execute function public.auto_link_employee();

revoke execute on function public.company_accounts() from anon, public;
revoke execute on function public.link_employee_account(text, uuid) from anon, public;
revoke execute on function public.auto_link_employee() from anon, public;
grant execute on function public.company_accounts() to authenticated;
grant execute on function public.link_employee_account(text, uuid) to authenticated;