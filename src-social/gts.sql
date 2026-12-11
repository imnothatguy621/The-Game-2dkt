-- GTS: fourth game on the shared account (applied to Supabase as migration "gts_game")
alter table public.profiles add column if not exists gts jsonb;
alter table public.game_invites drop constraint if exists game_invites_game_check;
alter table public.game_invites add constraint game_invites_game_check check (game in ('kickoff','skywarden','deadeye','gts'));

create or replace function public.soc_heartbeat(game text) returns void
language sql security definer set search_path to 'public' as $$
  update profiles set last_seen = now(), current_game = case when game in ('kickoff','skywarden','deadeye','gts') then game else current_game end
  where id = auth.uid();
$$;

create or replace function public.soc_send_invite(target uuid, game text, room text) returns text
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'signin'; end if;
  if game not in ('kickoff','skywarden','deadeye','gts') or room !~ '^[A-Z0-9]{4,5}$' then return 'bad'; end if;
  if not exists (select 1 from friendships where status = 'accepted' and least(requester, addressee) = least(me, target) and greatest(requester, addressee) = greatest(me, target)) then return 'notfriends'; end if;
  if (select count(*) from game_invites where from_user = me and created_at > now() - interval '1 minute') >= 10 then return 'slow'; end if;
  insert into game_invites (from_user, to_user, game, room) values (me, target, game, room);
  return 'sent';
end $$;

-- money and heist stats (only written by the player themself, small and well-formed)
create or replace function public.soc_save_gts(data jsonb) returns text
language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return 'signin'; end if;
  if jsonb_typeof(data) <> 'object' or octet_length(data::text) > 2000 then return 'bad'; end if;
  update profiles set gts = data, updated_at = now() where id = auth.uid();
  if not found then insert into profiles (id, gts, updated_at) values (auth.uid(), data, now()); end if;
  return 'ok';
end $$;
revoke all on function public.soc_save_gts(jsonb) from public, anon;
grant execute on function public.soc_save_gts(jsonb) to authenticated;
