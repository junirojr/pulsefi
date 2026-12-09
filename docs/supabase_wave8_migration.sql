-- ============================================================================
-- PulseFi Wave 8 Migration: Credit Cards & Category Budgets
-- Run this SQL once in Supabase SQL Editor (https://supabase.com/dashboard)
-- ============================================================================

create table if not exists public.credit_cards (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  brand text not null default 'Mastercard' check (char_length(brand) <= 40),
  last_four text not null default '' check (char_length(last_four) <= 4),
  credit_limit numeric(14,2) not null default 0,
  closing_day integer not null default 5 check (closing_day between 1 and 28),
  due_day integer not null default 12 check (due_day between 1 and 28),
  color text not null default '#8b5cf6' check (char_length(color) <= 20),
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.credit_cards enable row level security;

drop policy if exists "Users manage own credit cards" on public.credit_cards;
create policy "Users manage own credit cards"
  on public.credit_cards
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "enforce_mfa_if_enrolled" on public.credit_cards;
create policy "enforce_mfa_if_enrolled"
  on public.credit_cards as restrictive
  for all to authenticated
  using (public.is_mfa_satisfied())
  with check (public.is_mfa_satisfied());

create index if not exists idx_credit_cards_user_id
  on public.credit_cards(user_id);

-- ----------------------------------------------------------------------------

create table if not exists public.category_budgets (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (char_length(trim(category)) between 1 and 80),
  monthly_limit numeric(14,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, category)
);

alter table public.category_budgets enable row level security;

drop policy if exists "Users manage own category budgets" on public.category_budgets;
create policy "Users manage own category budgets"
  on public.category_budgets
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "enforce_mfa_if_enrolled" on public.category_budgets;
create policy "enforce_mfa_if_enrolled"
  on public.category_budgets as restrictive
  for all to authenticated
  using (public.is_mfa_satisfied())
  with check (public.is_mfa_satisfied());

create index if not exists idx_category_budgets_user_id
  on public.category_budgets(user_id);
