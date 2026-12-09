-- ============================================================================
-- PulseFi Wave 9 Migration: Card Installments, Bank Accounts & Shared Expenses
-- Run this SQL once in Supabase SQL Editor (https://supabase.com/dashboard)
-- ============================================================================

create table if not exists public.card_installments (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null check (char_length(card_id) <= 80),
  description text not null check (char_length(trim(description)) between 1 and 120),
  category text not null default 'Outros' check (char_length(trim(category)) between 1 and 80),
  total_amount numeric(14,2) not null default 0,
  installments_count integer not null default 2 check (installments_count between 2 and 48),
  first_billing_month text not null check (char_length(first_billing_month) <= 10),
  created_at timestamptz not null default now()
);

alter table public.card_installments enable row level security;

drop policy if exists "Users manage own card installments" on public.card_installments;
create policy "Users manage own card installments"
  on public.card_installments
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "enforce_mfa_if_enrolled" on public.card_installments;
create policy "enforce_mfa_if_enrolled"
  on public.card_installments as restrictive
  for all to authenticated
  using (public.is_mfa_satisfied())
  with check (public.is_mfa_satisfied());

create index if not exists idx_card_installments_user_id
  on public.card_installments(user_id);

-- ----------------------------------------------------------------------------

create table if not exists public.bank_accounts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  institution text not null default '' check (char_length(institution) <= 80),
  account_type text not null default 'checking' check (char_length(account_type) <= 40),
  balance numeric(14,2) not null default 0,
  include_in_emergency boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.bank_accounts enable row level security;

drop policy if exists "Users manage own bank accounts" on public.bank_accounts;
create policy "Users manage own bank accounts"
  on public.bank_accounts
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "enforce_mfa_if_enrolled" on public.bank_accounts;
create policy "enforce_mfa_if_enrolled"
  on public.bank_accounts as restrictive
  for all to authenticated
  using (public.is_mfa_satisfied())
  with check (public.is_mfa_satisfied());

create index if not exists idx_bank_accounts_user_id
  on public.bank_accounts(user_id);

-- ----------------------------------------------------------------------------

create table if not exists public.shared_expenses (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null check (char_length(trim(description)) between 1 and 120),
  partner_name text not null check (char_length(trim(partner_name)) between 1 and 80),
  amount numeric(14,2) not null default 0,
  split_percent integer not null default 50 check (split_percent between 1 and 99),
  paid_by text not null default 'me' check (char_length(paid_by) <= 40),
  occurred_date date not null,
  status text not null default 'open' check (char_length(status) <= 20),
  created_at timestamptz not null default now()
);

alter table public.shared_expenses enable row level security;

drop policy if exists "Users manage own shared expenses" on public.shared_expenses;
create policy "Users manage own shared expenses"
  on public.shared_expenses
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "enforce_mfa_if_enrolled" on public.shared_expenses;
create policy "enforce_mfa_if_enrolled"
  on public.shared_expenses as restrictive
  for all to authenticated
  using (public.is_mfa_satisfied())
  with check (public.is_mfa_satisfied());

create index if not exists idx_shared_expenses_user_id
  on public.shared_expenses(user_id);
