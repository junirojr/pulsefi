-- PulseFi — Schema Supabase (PostgreSQL + Row Level Security)
-- Execute no SQL Editor do painel Supabase.

create table if not exists public.pulsefi_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscriptions jsonb not null default '[]'::jsonb,
  usd_rate numeric not null default 5.80,
  monthly_budget numeric,
  updated_at timestamptz not null default now()
);

alter table public.pulsefi_states enable row level security;

create policy "Users can read own PulseFi state"
  on public.pulsefi_states
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own PulseFi state"
  on public.pulsefi_states
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own PulseFi state"
  on public.pulsefi_states
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own PulseFi state"
  on public.pulsefi_states
  for delete
  using (auth.uid() = user_id);
