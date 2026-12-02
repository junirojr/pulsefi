-- PulseFi — Schema Supabase (PostgreSQL + Row Level Security + LGPD Account Deletion)
-- Execute no SQL Editor do painel Supabase.

create table if not exists public.pulsefi_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscriptions jsonb not null default '[]'::jsonb,
  usd_rate numeric not null default 5.80,
  monthly_budget numeric,
  updated_at timestamptz not null default now()
);

alter table public.pulsefi_states enable row level security;

drop policy if exists "Users can read own PulseFi state" on public.pulsefi_states;
create policy "Users can read own PulseFi state"
  on public.pulsefi_states
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own PulseFi state" on public.pulsefi_states;
create policy "Users can insert own PulseFi state"
  on public.pulsefi_states
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own PulseFi state" on public.pulsefi_states;
create policy "Users can update own PulseFi state"
  on public.pulsefi_states
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own PulseFi state" on public.pulsefi_states;
create policy "Users can delete own PulseFi state"
  on public.pulsefi_states
  for delete
  using (auth.uid() = user_id);

-- LGPD Art. 18, VI: allows an authenticated user to permanently delete their own account and data.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  delete from public.pulsefi_states where user_id = current_user_id;
  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
