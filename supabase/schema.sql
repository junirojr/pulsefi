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
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- Wave 1: Expected monthly incomes
create table if not exists public.expected_incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null check (char_length(trim(description)) between 1 and 120),
  amount numeric(12, 2) not null check (amount > 0),
  expected_date date not null,
  funding_source text not null default 'Salário' check (
    funding_source in ('Salário', 'Freelance', 'Investimentos', 'Comissão', 'Outros')
  ),
  status text not null default 'expected' check (status in ('expected', 'received')),
  is_recurring boolean not null default false,
  settled_transaction_id uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_expected_incomes_user_date
  on public.expected_incomes (user_id, expected_date);

drop trigger if exists trg_expected_incomes_updated_at on public.expected_incomes;
create trigger trg_expected_incomes_updated_at
  before update on public.expected_incomes
  for each row
  execute function public.set_updated_at();

-- Wave 1: Payable bills (non-subscription monthly bills)
create table if not exists public.payable_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  amount numeric(12, 2) not null check (amount > 0),
  due_date date not null,
  category text not null default 'Outros' check (char_length(trim(category)) between 1 and 60),
  card_meta text null check (card_meta is null or char_length(card_meta) <= 80),
  status text not null default 'pending' check (status in ('pending', 'paid', 'overdue')),
  is_recurring boolean not null default false,
  notes text null check (notes is null or char_length(notes) <= 500),
  settled_transaction_id uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_payable_bills_user_date
  on public.payable_bills (user_id, due_date);

drop trigger if exists trg_payable_bills_updated_at on public.payable_bills;
create trigger trg_payable_bills_updated_at
  before update on public.payable_bills
  for each row
  execute function public.set_updated_at();

alter table public.expected_incomes enable row level security;
alter table public.payable_bills enable row level security;

drop policy if exists "expected_incomes_select_own" on public.expected_incomes;
create policy "expected_incomes_select_own"
  on public.expected_incomes for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "expected_incomes_insert_own" on public.expected_incomes;
create policy "expected_incomes_insert_own"
  on public.expected_incomes for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "expected_incomes_update_own" on public.expected_incomes;
create policy "expected_incomes_update_own"
  on public.expected_incomes for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "expected_incomes_delete_own" on public.expected_incomes;
create policy "expected_incomes_delete_own"
  on public.expected_incomes for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "payable_bills_select_own" on public.payable_bills;
create policy "payable_bills_select_own"
  on public.payable_bills for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "payable_bills_insert_own" on public.payable_bills;
create policy "payable_bills_insert_own"
  on public.payable_bills for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "payable_bills_update_own" on public.payable_bills;
create policy "payable_bills_update_own"
  on public.payable_bills for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "payable_bills_delete_own" on public.payable_bills;
create policy "payable_bills_delete_own"
  on public.payable_bills for delete to authenticated
  using (auth.uid() = user_id);

-- Wave 2: Retrospective Ledger Transactions (anti-double-counting via unique nullable FKs)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  description text not null check (char_length(trim(description)) between 1 and 120),
  amount numeric(12, 2) not null check (amount > 0),
  occurred_date date not null,
  category text not null default 'Outros' check (char_length(trim(category)) between 1 and 60),
  account_name text null check (account_name is null or char_length(account_name) <= 80),
  funding_source text null check (funding_source is null or char_length(funding_source) <= 60),
  payable_bill_id uuid null,
  expected_income_id uuid null,
  notes text null check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_transactions_user_date
  on public.transactions (user_id, occurred_date);

create unique index if not exists idx_transactions_user_bill_unique
  on public.transactions (user_id, payable_bill_id)
  where payable_bill_id is not null;

create unique index if not exists idx_transactions_user_income_unique
  on public.transactions (user_id, expected_income_id)
  where expected_income_id is not null;

drop trigger if exists trg_transactions_updated_at on public.transactions;
create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row
  execute function public.set_updated_at();

alter table public.transactions enable row level security;

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own"
  on public.transactions for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own"
  on public.transactions for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own"
  on public.transactions for delete to authenticated
  using (auth.uid() = user_id);

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  delete from public.transactions where user_id = current_user_id;
  delete from public.expected_incomes where user_id = current_user_id;
  delete from public.payable_bills where user_id = current_user_id;
  delete from public.pulsefi_states where user_id = current_user_id;
  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
