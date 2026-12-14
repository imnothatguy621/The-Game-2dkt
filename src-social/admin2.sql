-- Admin dashboard v2: bans, admin commands (gifts, boosts, kicks, messages), anti-cheat flags. Safe to run more than once.
-- Everything goes through functions; the tables have row level security on and no policies.

create table if not exists public.admin_bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz,              -- null = forever
  reason text not null default '',
  at timestamptz not null default now());
create table if not exists public.admin_cmds (
  id bigint generated always as identity primary key,
  target uuid references auth.users(id) on delete cascade,   -- null = every player
  game text not null default 'all',                          -- kickoff / skywarden / deadeye / gts / all
  kind text not null,                                        -- gift / set / unlock / kick / msg / boost
  data jsonb not null default '{}'::jsonb,
  at timestamptz not null default now(),
  expires timestamptz not null default now() + interval '7 days');
create table if not exists public.admin_cmd_done (
  cmd_id bigint not null references public.admin_cmds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(), primary key (cmd_id, user_id));
create table if not exists public.cheat_flags (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  game text not null, kind text not null, detail text not null default '',
  at timestamptz not null default now(), cleared boolean not null default false);
create index if not exists cheat_flags_user on public.cheat_flags (user_id, at desc);
alter table public.admin_bans enable row level security;
alter table public.admin_cmds enable row level security;
alter table public.admin_cmd_done enable row level security;
alter table public.cheat_flags enable row level security;
revoke all on public.admin_bans, public.admin_cmds, public.admin_cmd_done, public.cheat_flags from anon, authenticated;

create or replace function public.soc_is_banned(u uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_bans b where b.user_id = u and (b.until is null or b.until > now()))
    and not exists (select 1 from auth.users x join admins a on lower(a.email) = lower(x.email) where x.id = u);   -- admins can't lock themselves out
$$;

-- what a player's game asks every minute: am I banned, and are there commands for me?
create or replace function public.soc_my_status(p_game text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b record; cmds jsonb;
begin
  if me is null then return jsonb_build_object('ban', null, 'cmds', '[]'::jsonb); end if;
  select * into b from admin_bans where user_id = me and (until is null or until > now());
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'game', c.game, 'data', c.data, 'at', c.at, 'expires', c.expires) order by c.id), '[]'::jsonb) into cmds
  from admin_cmds c
  where c.expires > now() and (c.target = me or c.target is null) and (c.game = 'all' or c.game = p_game)
    and (c.kind = 'boost' or not exists (select 1 from admin_cmd_done d where d.cmd_id = c.id and d.user_id = me))
    -- commands for everyone only reach players who already had an account when they were sent
    and (c.target is not null or c.at > (select created_at from auth.users where id = me));
  return jsonb_build_object('ban', case when b.user_id is null or soc_is_banned(me) is false then null else jsonb_build_object('until', b.until, 'reason', b.reason) end, 'cmds', cmds);
end $$;
create or replace function public.soc_cmd_done(p_id bigint) returns void
language sql security definer set search_path = public as $$
  insert into admin_cmd_done (cmd_id, user_id) select p_id, auth.uid() where auth.uid() is not null on conflict do nothing;
$$;
-- a game reports something odd about its own save (for example a save that was edited by hand); at most 20 a day each
create or replace function public.soc_flag(p_game text, p_kind text, p_detail text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if (select count(*) from cheat_flags where user_id = auth.uid() and at > now() - interval '1 day') >= 20 then return; end if;
  insert into cheat_flags (user_id, game, kind, detail) values (auth.uid(), left(coalesce(p_game, ''), 20), left(coalesce(p_kind, ''), 40), left(coalesce(p_detail, ''), 300));
end $$;

/* ---------- admin side ---------- */
create or replace function public.soc_admin_ban(p_user uuid, p_minutes int, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  insert into admin_bans (user_id, until, reason, at) values (p_user, case when p_minutes is null or p_minutes <= 0 then null else now() + make_interval(mins => p_minutes) end, left(coalesce(p_reason, ''), 200), now())
  on conflict (user_id) do update set until = excluded.until, reason = excluded.reason, at = now();
  -- kick them out of whatever they are playing right now
  insert into admin_cmds (target, game, kind, data, expires) values (p_user, 'all', 'kick', jsonb_build_object('why', 'ban'), now() + interval '10 minutes');
  return 'ok';
end $$;
create or replace function public.soc_admin_unban(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  delete from admin_bans where user_id = p_user; return 'ok';
end $$;
create or replace function public.soc_admin_cmd(p_target uuid, p_game text, p_kind text, p_data jsonb, p_minutes int) returns bigint
language plpgsql security definer set search_path = public as $$
declare i bigint;
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  if p_kind not in ('gift', 'set', 'unlock', 'kick', 'msg', 'boost') then raise exception 'bad kind'; end if;
  insert into admin_cmds (target, game, kind, data, expires)
  values (p_target, coalesce(nullif(p_game, ''), 'all'), p_kind, coalesce(p_data, '{}'::jsonb), now() + make_interval(mins => greatest(1, least(coalesce(p_minutes, 10080), 43200))))
  returning id into i; return i;
end $$;
create or replace function public.soc_admin_cmd_cancel(p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  update admin_cmds set expires = now() where id = p_id; return 'ok';
end $$;
create or replace function public.soc_admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'bans', (select coalesce(jsonb_agg(jsonb_build_object('user_id', b.user_id, 'username', coalesce(p.username, '?'), 'until', b.until, 'reason', b.reason, 'at', b.at) order by b.at desc), '[]'::jsonb)
             from admin_bans b left join profiles p on p.id = b.user_id where b.until is null or b.until > now()),
    'cmds', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'target', c.target, 'username', case when c.target is null then 'everyone' else coalesce(p.username, '?') end,
               'game', c.game, 'kind', c.kind, 'data', c.data, 'at', c.at, 'expires', c.expires,
               'done', (select count(*) from admin_cmd_done d where d.cmd_id = c.id)) order by c.id desc), '[]'::jsonb)
             from (select * from admin_cmds where expires > now() - interval '1 day' order by id desc limit 60) c left join profiles p on p.id = c.target),
    'flags', (select coalesce(jsonb_agg(x order by (x ->> 'at') desc), '[]'::jsonb) from (
        select jsonb_build_object('id', f.id, 'user_id', f.user_id, 'username', coalesce(p.username, '?'), 'game', f.game, 'kind', f.kind, 'detail', f.detail, 'at', f.at) x
        from cheat_flags f left join profiles p on p.id = f.user_id where not f.cleared and f.at > now() - interval '30 days'
        union all
        -- impossible numbers in saved progress, checked live
        select jsonb_build_object('id', null, 'user_id', p.id, 'username', coalesce(p.username, '?'), 'game', 'deadeye', 'kind', 'impossible stats',
          'detail', concat_ws(', ',
            case when (p.deadeye -> 'd' ->> 'dbucks') ~ '^\d+(\.\d+)?$' and (p.deadeye -> 'd' ->> 'dbucks')::numeric > 100000 then 'D-Bucks ' || (p.deadeye -> 'd' ->> 'dbucks') end,
            case when (p.deadeye -> 'd' ->> 'credits') ~ '^\d+(\.\d+)?$' and (p.deadeye -> 'd' ->> 'credits')::numeric > 2000000 then 'credits ' || (p.deadeye -> 'd' ->> 'credits') end,
            case when (p.deadeye -> 'd' -> 'tot' ->> 'kills') ~ '^\d+$' and (p.deadeye -> 'd' -> 'tot' ->> 'kills')::numeric > 80 * greatest(coalesce(nullif(p.deadeye -> 'd' -> 'tot' ->> 'matches', '')::numeric, 0), 1) then 'kills per match over 80' end,
            case when (p.deadeye -> 'd' -> 'tot' ->> 'hs') ~ '^\d+$' and (p.deadeye -> 'd' -> 'tot' ->> 'kills') ~ '^\d+$' and (p.deadeye -> 'd' -> 'tot' ->> 'hs')::numeric > (p.deadeye -> 'd' -> 'tot' ->> 'kills')::numeric then 'more headshots than kills' end),
          'at', p.updated_at)
        from profiles p where jsonb_typeof(p.deadeye -> 'd') = 'object' and (
          ((p.deadeye -> 'd' ->> 'dbucks') ~ '^\d+(\.\d+)?$' and (p.deadeye -> 'd' ->> 'dbucks')::numeric > 100000)
          or ((p.deadeye -> 'd' ->> 'credits') ~ '^\d+(\.\d+)?$' and (p.deadeye -> 'd' ->> 'credits')::numeric > 2000000)
          or ((p.deadeye -> 'd' -> 'tot' ->> 'kills') ~ '^\d+$' and (p.deadeye -> 'd' -> 'tot' ->> 'kills')::numeric > 80 * greatest(coalesce(nullif(p.deadeye -> 'd' -> 'tot' ->> 'matches', '')::numeric, 0), 1))
          or ((p.deadeye -> 'd' -> 'tot' ->> 'hs') ~ '^\d+$' and (p.deadeye -> 'd' -> 'tot' ->> 'kills') ~ '^\d+$' and (p.deadeye -> 'd' -> 'tot' ->> 'hs')::numeric > (p.deadeye -> 'd' -> 'tot' ->> 'kills')::numeric))
          and not exists (select 1 from admins a join auth.users u on lower(u.email) = lower(a.email) where u.id = p.id)
        union all
        select jsonb_build_object('id', null, 'user_id', p.id, 'username', coalesce(p.username, '?'), 'game', 'gts', 'kind', 'impossible stats', 'detail', 'bank $' || (p.gts ->> 'bank'), 'at', p.updated_at)
        from profiles p where (p.gts ->> 'bank') ~ '^\d+(\.\d+)?$' and (p.gts ->> 'bank')::numeric > 50000000
          and not exists (select 1 from admins a join auth.users u on lower(u.email) = lower(a.email) where u.id = p.id)
        union all
        select jsonb_build_object('id', null, 'user_id', s.user_id, 'username', coalesce(p.username, '?'), 'game', 'deadeye', 'kind', 'impossible stats', 'detail', s.kills || ' kills in ' || s.matches || ' ranked matches', 'at', s.updated_at)
        from dp_stats s left join profiles p on p.id = s.user_id where s.kills > 60 * greatest(s.matches, 1)
      ) q));
end $$;
create or replace function public.soc_admin_flag_clear(p_id bigint, p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  update cheat_flags set cleared = true where (p_id is not null and id = p_id) or (p_id is null and user_id = p_user); return 'ok';
end $$;
-- the full saved data of one player, for the player page on the dashboard
create or replace function public.soc_admin_player(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  return (select jsonb_build_object('username', p.username, 'last_seen', p.last_seen, 'game', p.current_game,
    'deadeye', p.deadeye -> 'd', 'gts', p.gts, 'kickoff', p.kickoff -> 'd', 'sky', jsonb_build_object('stats', p.stats, 'progress', p.progress),
    'ranked', (select to_jsonb(s) - 'user_id' from dp_stats s where s.user_id = p.id),
    'ban', (select to_jsonb(b) - 'user_id' from admin_bans b where b.user_id = p.id and (b.until is null or b.until > now())))
    from profiles p where p.id = p_user);
end $$;
-- fix wrong leaderboard numbers by hand
create or replace function public.soc_admin_reset_ranked(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not soc_is_admin() then raise exception 'not allowed'; end if;
  delete from dp_stats where user_id = p_user; delete from dp_daily where user_id = p_user; return 'ok';
end $$;

do $$ declare f text; begin
  foreach f in array array['soc_my_status(text)', 'soc_cmd_done(bigint)', 'soc_flag(text,text,text)',
    'soc_admin_ban(uuid,int,text)', 'soc_admin_unban(uuid)', 'soc_admin_cmd(uuid,text,text,jsonb,int)', 'soc_admin_cmd_cancel(bigint)',
    'soc_admin_overview()', 'soc_admin_flag_clear(bigint,uuid)', 'soc_admin_player(uuid)', 'soc_admin_reset_ranked(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'revoke all on function public.soc_is_banned(uuid) from public, anon, authenticated';
end $$;

-- banned players can't save progress or post scores (checked on the server, so changing the page doesn't help)
do $$ declare fn text; def text; begin
  foreach fn in array array['soc_save_deadeye', 'soc_save_gts', 'soc_save_kickoff', 'dp_submit'] loop
    select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = fn limit 1;
    if def is null or position('soc_is_banned' in def) > 0 then continue; end if;
    def := regexp_replace(def, '(if (auth\.uid\(\)|me) is null then return ''signin''; end if;)', E'\\1\n  if soc_is_banned() then return ''banned''; end if;');
    if position('soc_is_banned' in def) > 0 then execute def; end if;
  end loop;
end $$;
