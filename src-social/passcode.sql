-- Username + passcode sign-in (applied as migration "passcode_sign_in"). See supabase/functions/passcode for the edge function.
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.pc_auth (user_id uuid primary key references auth.users(id) on delete cascade, hash text not null, fails int not null default 0, locked_until timestamptz, updated_at timestamptz not null default now());
alter table public.pc_auth enable row level security;
revoke all on public.pc_auth from anon, authenticated;
-- pc_set(passcode) for signed-in players; pc_lookup, pc_store, pc_check for the edge function only (service role).
-- 8 wrong passcodes lock a username for 10 minutes. Passcodes are stored as bcrypt hashes only.
