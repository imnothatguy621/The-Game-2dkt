-- Deadeye Protocol: third game on the shared account (applied to Supabase as migration "deadeye_protocol")
alter table public.profiles add column if not exists deadeye jsonb;

do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.game_invites'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%skywarden%' loop
    execute format('alter table public.game_invites drop constraint %I', c);
  end loop;
end $$;
alter table public.game_invites add constraint game_invites_game_check check (game in ('kickoff','skywarden','deadeye'));

create or replace function public.soc_heartbeat(game text) returns void
language sql security definer set search_path to 'public' as $$
  update profiles set last_seen = now(), current_game = case when game in ('kickoff','skywarden','deadeye') then game else current_game end
  where id = auth.uid();
$$;

create or replace function public.soc_send_invite(target uuid, game text, room text) returns text
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'signin'; end if;
  if game not in ('kickoff','skywarden','deadeye') or room !~ '^[A-Z0-9]{4,5}$' then return 'bad'; end if;
  if not exists (select 1 from friendships where status = 'accepted' and least(requester, addressee) = least(me, target) and greatest(requester, addressee) = greatest(me, target)) then return 'notfriends'; end if;
  if (select count(*) from game_invites where from_user = me and created_at > now() - interval '1 minute') >= 10 then return 'slow'; end if;
  insert into game_invites (from_user, to_user, game, room) values (me, target, game, room);
  return 'sent';
end $$;

create or replace function public.soc_save_deadeye(data jsonb) returns text
language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return 'signin'; end if;
  if octet_length(data::text) > 200000 then return 'big'; end if;
  update profiles set deadeye = data, updated_at = now() where id = auth.uid();
  if not found then insert into profiles (id, deadeye, updated_at) values (auth.uid(), data, now()); end if;
  return 'ok';
end $$;

-- leaderboards (only written through dp_submit, only read through dp_leaderboard)
create table if not exists public.dp_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kills int not null default 0, deaths int not null default 0, headshots int not null default 0,
  wins int not null default 0, matches int not null default 0,
  longest_hs real not null default 0, best_streak int not null default 0,
  last_submit timestamptz, updated_at timestamptz not null default now());
create table if not exists public.dp_daily (
  user_id uuid not null references auth.users(id) on delete cascade, day date not null default (now() at time zone 'utc')::date,
  kills int not null default 0, deaths int not null default 0, headshots int not null default 0, wins int not null default 0,
  longest_hs real not null default 0, best_streak int not null default 0,
  primary key (user_id, day));
alter table public.dp_stats enable row level security;
alter table public.dp_daily enable row level security;
revoke all on public.dp_stats, public.dp_daily from anon, authenticated;

-- one result per match, capped so nobody can post impossible numbers, at most one every 45 seconds
create or replace function public.dp_submit(m jsonb) returns text
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); k int; d int; h int; w int; lhs real; st int; last timestamptz;
begin
  if me is null then return 'signin'; end if;
  select last_submit into last from dp_stats where user_id = me;
  if last is not null and last > now() - interval '45 seconds' then return 'slow'; end if;
  k := least(greatest(coalesce((m->>'kills')::int, 0), 0), 80);
  d := least(greatest(coalesce((m->>'deaths')::int, 0), 0), 200);
  h := least(greatest(coalesce((m->>'headshots')::int, 0), 0), k);
  w := case when coalesce((m->>'win')::boolean, false) then 1 else 0 end;
  lhs := least(greatest(coalesce((m->>'longest')::real, 0), 0), 160);
  st := least(greatest(coalesce((m->>'streak')::int, 0), 0), k);
  insert into dp_stats as s (user_id, kills, deaths, headshots, wins, matches, longest_hs, best_streak, last_submit, updated_at)
    values (me, k, d, h, w, 1, lhs, st, now(), now())
  on conflict (user_id) do update set kills = s.kills + k, deaths = s.deaths + d, headshots = s.headshots + h, wins = s.wins + w,
    matches = s.matches + 1, longest_hs = greatest(s.longest_hs, lhs), best_streak = greatest(s.best_streak, st), last_submit = now(), updated_at = now();
  insert into dp_daily as s (user_id, day, kills, deaths, headshots, wins, longest_hs, best_streak)
    values (me, (now() at time zone 'utc')::date, k, d, h, w, lhs, st)
  on conflict (user_id, day) do update set kills = s.kills + k, deaths = s.deaths + d, headshots = s.headshots + h, wins = s.wins + w,
    longest_hs = greatest(s.longest_hs, lhs), best_streak = greatest(s.best_streak, st);
  return 'ok';
end $$;

-- metric: kills | kd | longest | streak | wins ; period: all | day ; scope: global | friends
create or replace function public.dp_leaderboard(metric text, period text, scope text default 'global')
returns table (rank bigint, username text, value real, me boolean)
language plpgsql stable security definer set search_path to 'public' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return; end if;
  return query
  with base as (
    select s.user_id, s.kills, s.deaths, s.wins, s.longest_hs, s.best_streak, s.matches as n from dp_stats s where period <> 'day'
    union all
    select dd.user_id, dd.kills, dd.deaths, dd.wins, dd.longest_hs, dd.best_streak, 1 from dp_daily dd where period = 'day' and dd.day = (now() at time zone 'utc')::date
  ), pool as (
    select b.*, p.username from base b join profiles p on p.id = b.user_id
    where p.username is not null
      and (scope <> 'friends' or b.user_id = uid or exists (select 1 from friendships f where f.status = 'accepted' and ((f.requester = uid and f.addressee = b.user_id) or (f.addressee = uid and f.requester = b.user_id))))
  ), scored as (
    select pool.username, pool.user_id,
      (case metric when 'kd' then case when pool.kills + pool.deaths >= 10 then pool.kills::real / greatest(pool.deaths, 1) else null end
                   when 'longest' then pool.longest_hs when 'streak' then pool.best_streak::real when 'wins' then pool.wins::real
                   else pool.kills::real end) as v
    from pool
  )
  select row_number() over (order by sc.v desc), sc.username, round(sc.v::numeric, 2)::real, sc.user_id = uid
  from scored sc where sc.v is not null and sc.v > 0 order by sc.v desc limit 50;
end $$;

revoke all on function public.dp_submit(jsonb), public.dp_leaderboard(text, text, text), public.soc_save_deadeye(jsonb) from public, anon;
grant execute on function public.dp_submit(jsonb), public.dp_leaderboard(text, text, text), public.soc_save_deadeye(jsonb) to authenticated;
