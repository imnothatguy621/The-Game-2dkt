-- Admin room passes: an admin can always join a room (even a full one or one whose match just ended).
-- The admin's game asks the server for a one-use pass for ONE room code; the host's game sends the pass back to the
-- server to check it. Passes last 3 minutes, work once, and only for the room they were made for, so a host who
-- sees a pass can't reuse it. The table has row level security on and no policies: nobody can read it through the API.
create table if not exists public.admin_tickets (t text primary key, email text not null, room text not null, exp timestamptz not null);
alter table public.admin_tickets enable row level security;

create or replace function public.soc_admin_ticket(p_room text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare tk text;
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  delete from admin_tickets where exp < now();
  tk := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into admin_tickets (t, email, room, exp) values (tk, coalesce(auth.jwt() ->> 'email', ''), upper(left(coalesce(p_room, ''), 32)), now() + interval '3 minutes');
  return tk;
end $$;

create or replace function public.soc_check_ticket(p_tk text, p_room text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare ok boolean;
begin
  delete from admin_tickets a where a.t = left(coalesce(p_tk, ''), 80) and a.room = upper(left(coalesce(p_room, ''), 32)) and a.exp > now() returning true into ok;
  return coalesce(ok, false);
end $$;

revoke all on function public.soc_admin_ticket(text) from public, anon;
grant execute on function public.soc_admin_ticket(text) to authenticated;
revoke all on function public.soc_check_ticket(text, text) from public;
grant execute on function public.soc_check_ticket(text, text) to anon, authenticated;
