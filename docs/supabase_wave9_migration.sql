-- ============================================================================
-- PulseFi Wave 9 Migration: Card Installments, Bank Accounts & Shared Expenses
-- Run this SQL once in Supabase SQL Editor (https://supabase.com/dashboard)
-- ============================================================================

create table if not exists public.card_installments (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  description text not null,
  category text not null default 'Outros',
  total_amount numeric(14,2) not null default 0,
  installments_count integer not null default 2 check (installments_count between 2 and 48),
  first_billing_month text not null,
  created_at timestamptz not null default now()
);

alter table public.card_installments enable row level security;

drop policy if exists "Users manage own card installments" on public.card_installments;
create policy "Users manage own card installments"
  on public.card_installments
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_card_installments_user_id
  on public.card_installments(user_id);

-- ----------------------------------------------------------------------------

create table if not exists public.bank_accounts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  institution text not null default '',
  account_type text not null default 'checking',
  balance numeric(14,2) not null default 0,
  include_in_emergency boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.bank_accounts enable row level security;

drop policy if exists "Users manage own bank accounts" on public.bank_accounts;
create policy "Users manage own bank accounts"
  on public.bank_accounts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_bank_accounts_user_id
  on public.bank_accounts(user_id);

-- ----------------------------------------------------------------------------

create table if not exists public.shared_expenses (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null,
  partner_name text not null,
  amount numeric(14,2) not null default 0,
  split_percent integer not null default 50 check (split_percent between 1 and 99),
  paid_by text not null default 'me',
  occurred_date date not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.shared_expenses enable row level security;

drop policy if exists "Users manage own shared expenses" on public.shared_expenses;
create policy "Users manage own shared expenses"
  on public.shared_expenses
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_shared_expenses_user_id
  on public.shared_expenses(user_id);
