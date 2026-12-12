-- Fort Conquer Rebuild — Cloud Save Schema (Supabase Postgres)
-- Run this once in your Supabase Dashboard -> SQL Editor (or via MCP apply_migration).

create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.player_profiles enable row level security;

-- Automatically refresh updated_at on every update.
create or replace function public.set_player_profiles_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_player_profiles_updated_at on public.player_profiles;
create trigger trg_player_profiles_updated_at
  before update on public.player_profiles
  for each row
  execute function public.set_player_profiles_updated_at();

-- Row Level Security: each signed-in player can only read/write their own save.
drop policy if exists "Users can read own profile" on public.player_profiles;
create policy "Users can read own profile"
  on public.player_profiles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own profile" on public.player_profiles;
create policy "Users can insert own profile"
  on public.player_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own profile" on public.player_profiles;
create policy "Users can update own profile"
  on public.player_profiles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own profile" on public.player_profiles;
create policy "Users can delete own profile"
  on public.player_profiles
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
