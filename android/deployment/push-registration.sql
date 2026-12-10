-- APPLIED to Lovable Cloud as migration mobile_push_registration (Dec 2026). Kept for reference.

create table public.mobile_push_devices (
  token text primary key check (length(token) between 20 and 4096),
  user_id uuid not null,
  company_id uuid not null references public.companies(id) on delete cascade,
  updated_at timestamptz not null default now()
);
grant select, delete on public.mobile_push_devices to authenticated;
grant all on public.mobile_push_devices to service_role;
alter table public.mobile_push_devices enable row level security;
create policy "Own active mobile registrations" on public.mobile_push_devices for select to authenticated
using (user_id = (select auth.uid()) and company_id = public.company_of((select auth.uid())) and public.member_company_active(company_id));
create policy "Delete own registration" on public.mobile_push_devices for delete to authenticated using (user_id = (select auth.uid()));
create function public.register_mobile_push(_token text) returns void language plpgsql security definer set search_path = public as $$
declare co uuid := public.company_of(auth.uid());
begin
  if co is null or not public.member_company_active(co) or length(_token) not between 20 and 4096 then raise exception 'Active organization membership and valid token required'; end if;
  insert into public.mobile_push_devices(token,user_id,company_id) values (_token,auth.uid(),co)
  on conflict (token) do update set user_id=excluded.user_id,company_id=excluded.company_id,updated_at=now();
end $$;
revoke all on function public.register_mobile_push(text) from public,anon;
grant execute on function public.register_mobile_push(text) to authenticated;
-- Send only server-side after verifying the sender's role and tenant. Never expose other users' tokens.
