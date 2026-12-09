-- PulseFi — Schema Supabase (PostgreSQL + Row Level Security + LGPD Account Deletion)
-- Execute no SQL Editor do painel Supabase.

create table if not exists public.pulsefi_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscriptions jsonb not null default '[]'::jsonb check (
    jsonb_typeof(subscriptions) = 'array'
    and jsonb_array_length(subscriptions) <= 500
    and pg_column_size(subscriptions) <= 524288
  ),
  usd_rate numeric not null default 5.80,
  monthly_budget numeric,
  updated_at timestamptz not null default now()
);

alter table public.pulsefi_states enable row level security;

drop policy if exists "Users can read own PulseFi state" on public.pulsefi_states;
create policy "Users can read own PulseFi state"
  on public.pulsefi_states
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own PulseFi state" on public.pulsefi_states;
create policy "Users can insert own PulseFi state"
  on public.pulsefi_states
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own PulseFi state" on public.pulsefi_states;
create policy "Users can update own PulseFi state"
  on public.pulsefi_states
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own PulseFi state" on public.pulsefi_states;
create policy "Users can delete own PulseFi state"
  on public.pulsefi_states
  for delete to authenticated
  using (auth.uid() = user_id);

-- LGPD Art. 18, VI: allows an authenticated user to permanently delete their own account and data.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.is_mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = auth, public
as $$
  select coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
    or not exists (
      select 1
        from auth.mfa_factors
       where user_id = auth.uid()
         and status = 'verified'
    );
$$;

revoke all on function public.is_mfa_satisfied() from public;
grant execute on function public.is_mfa_satisfied() to authenticated;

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

-- Wave 3: Counterparties, Formal/Informal Debts, Installments & Open Entries
alter table public.transactions
  add column if not exists debt_installment_id uuid null,
  add column if not exists debt_entry_id uuid null;

create unique index if not exists idx_transactions_user_debt_installment_unique
  on public.transactions (user_id, debt_installment_id)
  where debt_installment_id is not null;

create unique index if not exists idx_transactions_user_debt_entry_unique
  on public.transactions (user_id, debt_entry_id)
  where debt_entry_id is not null;

-- Wave 4: Statement import deduplication hash
alter table public.transactions
  add column if not exists import_hash text null;

create unique index if not exists idx_transactions_user_import_hash_unique
  on public.transactions (user_id, import_hash)
  where import_hash is not null;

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

-- Wave 3: Counterparties (people or entities linked to debts)
create table if not exists public.counterparties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  phone_or_pix text null check (phone_or_pix is null or char_length(phone_or_pix) <= 120),
  notes text null check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_counterparties_user_name
  on public.counterparties (user_id, name);

drop trigger if exists trg_counterparties_updated_at on public.counterparties;
create trigger trg_counterparties_updated_at
  before update on public.counterparties
  for each row
  execute function public.set_updated_at();

alter table public.counterparties enable row level security;

drop policy if exists "counterparties_select_own" on public.counterparties;
create policy "counterparties_select_own"
  on public.counterparties for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "counterparties_insert_own" on public.counterparties;
create policy "counterparties_insert_own"
  on public.counterparties for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "counterparties_update_own" on public.counterparties;
create policy "counterparties_update_own"
  on public.counterparties for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "counterparties_delete_own" on public.counterparties;
create policy "counterparties_delete_own"
  on public.counterparties for delete to authenticated
  using (auth.uid() = user_id);

-- Wave 3: Formal and informal debts
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  counterparty_id uuid not null references public.counterparties(id) on delete cascade,
  kind text not null check (kind in ('formal', 'informal')),
  direction text not null check (direction in ('owe', 'owed')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  installments_count integer not null default 1 check (installments_count between 1 and 360),
  first_due_date date not null,
  notes text null check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_debts_user_counterparty
  on public.debts (user_id, counterparty_id);

create index if not exists idx_debts_user_kind_direction
  on public.debts (user_id, kind, direction);

drop trigger if exists trg_debts_updated_at on public.debts;
create trigger trg_debts_updated_at
  before update on public.debts
  for each row
  execute function public.set_updated_at();

alter table public.debts enable row level security;

drop policy if exists "debts_select_own" on public.debts;
create policy "debts_select_own"
  on public.debts for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "debts_insert_own" on public.debts;
create policy "debts_insert_own"
  on public.debts for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.counterparties c
       where c.id = counterparty_id
         and c.user_id = auth.uid()
    )
  );

drop policy if exists "debts_update_own" on public.debts;
create policy "debts_update_own"
  on public.debts for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.counterparties c
       where c.id = counterparty_id
         and c.user_id = auth.uid()
    )
  );

drop policy if exists "debts_delete_own" on public.debts;
create policy "debts_delete_own"
  on public.debts for delete to authenticated
  using (auth.uid() = user_id);

-- Wave 3: Formal debt installments (1/N monthly schedule)
create table if not exists public.debt_installments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  installment_number integer not null check (installment_number >= 1),
  total_installments integer not null check (
    total_installments >= 1 and installment_number <= total_installments
  ),
  amount numeric(12, 2) not null check (amount > 0),
  due_date date not null,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  paid_at date null,
  settled_transaction_id uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_debt_installments_user_due
  on public.debt_installments (user_id, due_date);

create index if not exists idx_debt_installments_user_debt
  on public.debt_installments (user_id, debt_id, installment_number);

create unique index if not exists idx_debt_installments_user_debt_number_unique
  on public.debt_installments (user_id, debt_id, installment_number);

drop trigger if exists trg_debt_installments_updated_at on public.debt_installments;
create trigger trg_debt_installments_updated_at
  before update on public.debt_installments
  for each row
  execute function public.set_updated_at();

alter table public.debt_installments enable row level security;

drop policy if exists "debt_installments_select_own" on public.debt_installments;
create policy "debt_installments_select_own"
  on public.debt_installments for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "debt_installments_insert_own" on public.debt_installments;
create policy "debt_installments_insert_own"
  on public.debt_installments for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.debts d
       where d.id = debt_id
         and d.user_id = auth.uid()
    )
  );

drop policy if exists "debt_installments_update_own" on public.debt_installments;
create policy "debt_installments_update_own"
  on public.debt_installments for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.debts d
       where d.id = debt_id
         and d.user_id = auth.uid()
    )
  );

drop policy if exists "debt_installments_delete_own" on public.debt_installments;
create policy "debt_installments_delete_own"
  on public.debt_installments for delete to authenticated
  using (auth.uid() = user_id);

-- Wave 3: Informal debt open entries (charges and payments)
create table if not exists public.debt_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  entry_type text not null check (entry_type in ('charge', 'payment')),
  amount numeric(12, 2) not null check (amount > 0),
  occurred_date date not null,
  notes text null check (notes is null or char_length(notes) <= 500),
  settled_transaction_id uuid null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_debt_entries_user_debt_date
  on public.debt_entries (user_id, debt_id, occurred_date);

drop trigger if exists trg_debt_entries_updated_at on public.debt_entries;
create trigger trg_debt_entries_updated_at
  before update on public.debt_entries
  for each row
  execute function public.set_updated_at();

alter table public.debt_entries enable row level security;

drop policy if exists "debt_entries_select_own" on public.debt_entries;
create policy "debt_entries_select_own"
  on public.debt_entries for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "debt_entries_insert_own" on public.debt_entries;
create policy "debt_entries_insert_own"
  on public.debt_entries for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.debts d
       where d.id = debt_id
         and d.user_id = auth.uid()
    )
  );

drop policy if exists "debt_entries_update_own" on public.debt_entries;
create policy "debt_entries_update_own"
  on public.debt_entries for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.debts d
       where d.id = debt_id
         and d.user_id = auth.uid()
    )
  );

drop policy if exists "debt_entries_delete_own" on public.debt_entries;
create policy "debt_entries_delete_own"
  on public.debt_entries for delete to authenticated
  using (auth.uid() = user_id);

-- Wave 4: Savings goals & emergency reserve
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  kind text not null default 'reserve' check (kind in ('reserve', 'goal')),
  target_amount numeric(12, 2) not null check (target_amount > 0),
  current_amount numeric(12, 2) not null default 0 check (current_amount >= 0),
  monthly_contribution numeric(12, 2) not null default 0 check (monthly_contribution >= 0),
  target_date date null,
  notes text null check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_savings_goals_user_created
  on public.savings_goals (user_id, created_at);

drop trigger if exists trg_savings_goals_updated_at on public.savings_goals;
create trigger trg_savings_goals_updated_at
  before update on public.savings_goals
  for each row
  execute function public.set_updated_at();

alter table public.savings_goals enable row level security;

drop policy if exists "savings_goals_select_own" on public.savings_goals;
create policy "savings_goals_select_own"
  on public.savings_goals for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "savings_goals_insert_own" on public.savings_goals;
create policy "savings_goals_insert_own"
  on public.savings_goals for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "savings_goals_update_own" on public.savings_goals;
create policy "savings_goals_update_own"
  on public.savings_goals for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "savings_goals_delete_own" on public.savings_goals;
create policy "savings_goals_delete_own"
  on public.savings_goals for delete to authenticated
  using (auth.uid() = user_id);

-- Wave 5: Automatic categorization rules
create table if not exists public.categorization_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pattern text not null check (char_length(trim(pattern)) between 1 and 120),
  match_type text not null default 'contains' check (match_type in ('contains', 'starts_with', 'exact')),
  category text not null check (char_length(trim(category)) between 1 and 80),
  priority integer not null default 100 check (priority between 1 and 10000),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_categorization_rules_user_priority
  on public.categorization_rules (user_id, priority, created_at);

drop trigger if exists trg_categorization_rules_updated_at on public.categorization_rules;
create trigger trg_categorization_rules_updated_at
  before update on public.categorization_rules
  for each row
  execute function public.set_updated_at();

alter table public.categorization_rules enable row level security;

drop policy if exists "categorization_rules_select_own" on public.categorization_rules;
create policy "categorization_rules_select_own"
  on public.categorization_rules for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "categorization_rules_insert_own" on public.categorization_rules;
create policy "categorization_rules_insert_own"
  on public.categorization_rules for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "categorization_rules_update_own" on public.categorization_rules;
create policy "categorization_rules_update_own"
  on public.categorization_rules for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "categorization_rules_delete_own" on public.categorization_rules;
create policy "categorization_rules_delete_own"
  on public.categorization_rules for delete to authenticated
  using (auth.uid() = user_id);

-- Wave 6: Investments portfolio & movements
create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  ticker text null check (ticker is null or char_length(trim(ticker)) <= 20),
  asset_class text not null default 'renda_fixa' check (asset_class in ('renda_fixa', 'acoes', 'fiis', 'cripto', 'exterior', 'previdencia', 'outros')),
  institution text null check (institution is null or char_length(trim(institution)) <= 80),
  quantity numeric(18, 8) not null default 0 check (quantity >= 0),
  invested_amount numeric(14, 2) not null default 0 check (invested_amount >= 0),
  current_value numeric(14, 2) not null default 0 check (current_value >= 0),
  liquidity text not null default 'diaria' check (liquidity in ('diaria', 'vencimento')),
  maturity_date date null,
  notes text null check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_investments_user_class
  on public.investments (user_id, asset_class, created_at);

drop trigger if exists trg_investments_updated_at on public.investments;
create trigger trg_investments_updated_at
  before update on public.investments
  for each row
  execute function public.set_updated_at();

alter table public.investments enable row level security;

drop policy if exists "investments_select_own" on public.investments;
create policy "investments_select_own"
  on public.investments for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "investments_insert_own" on public.investments;
create policy "investments_insert_own"
  on public.investments for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "investments_update_own" on public.investments;
create policy "investments_update_own"
  on public.investments for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "investments_delete_own" on public.investments;
create policy "investments_delete_own"
  on public.investments for delete to authenticated
  using (auth.uid() = user_id);

create table if not exists public.investment_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  investment_id uuid not null references public.investments(id) on delete cascade,
  movement_type text not null check (movement_type in ('deposit', 'withdrawal', 'dividend')),
  amount numeric(14, 2) not null check (amount > 0),
  occurred_date date not null,
  notes text null check (notes is null or char_length(notes) <= 300),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_investment_movements_user_date
  on public.investment_movements (user_id, occurred_date desc);

alter table public.investment_movements enable row level security;

drop policy if exists "investment_movements_select_own" on public.investment_movements;
create policy "investment_movements_select_own"
  on public.investment_movements for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "investment_movements_insert_own" on public.investment_movements;
create policy "investment_movements_insert_own"
  on public.investment_movements for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.investments i
       where i.id = investment_id
         and i.user_id = auth.uid()
    )
  );

drop policy if exists "investment_movements_update_own" on public.investment_movements;
create policy "investment_movements_update_own"
  on public.investment_movements for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.investments i
       where i.id = investment_id
         and i.user_id = auth.uid()
    )
  );

drop policy if exists "investment_movements_delete_own" on public.investment_movements;
create policy "investment_movements_delete_own"
  on public.investment_movements for delete to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- Wave 8: Credit Cards & Category Budgets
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

-- ============================================================================
-- Wave 9: Card Installments, Bank Accounts & Shared Expenses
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
  if not public.is_mfa_satisfied() then
    raise exception 'MFA required';
  end if;

  delete from public.shared_expenses where user_id = current_user_id;
  delete from public.bank_accounts where user_id = current_user_id;
  delete from public.card_installments where user_id = current_user_id;
  delete from public.category_budgets where user_id = current_user_id;
  delete from public.credit_cards where user_id = current_user_id;
  delete from public.ai_usage_monthly where user_id = current_user_id;
  delete from public.investment_movements where user_id = current_user_id;
  delete from public.investments where user_id = current_user_id;
  delete from public.categorization_rules where user_id = current_user_id;
  delete from public.transactions where user_id = current_user_id;
  delete from public.savings_goals where user_id = current_user_id;
  delete from public.debt_entries where user_id = current_user_id;
  delete from public.debt_installments where user_id = current_user_id;
  delete from public.debts where user_id = current_user_id;
  delete from public.counterparties where user_id = current_user_id;
  delete from public.expected_incomes where user_id = current_user_id;
  delete from public.payable_bills where user_id = current_user_id;
  delete from public.pulsefi_states where user_id = current_user_id;
  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;

-- Wave 10: AI Assistant Monthly Quota & Usage Tracking
create table if not exists public.ai_usage_monthly (
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  request_count integer not null default 0 check (request_count >= 0),
  tokens_used integer not null default 0 check (tokens_used >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, month_key)
);

alter table public.ai_usage_monthly enable row level security;

drop policy if exists "ai_usage_monthly_select_own" on public.ai_usage_monthly;
create policy "ai_usage_monthly_select_own"
  on public.ai_usage_monthly for select to authenticated
  using (auth.uid() = user_id);

drop trigger if exists trg_ai_usage_monthly_updated_at on public.ai_usage_monthly;
create trigger trg_ai_usage_monthly_updated_at
  before update on public.ai_usage_monthly
  for each row
  execute function public.set_updated_at();

create or replace function public.consume_ai_quota(
  p_month_key text,
  p_limit integer default 30,
  p_cost integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid;
  current_count integer;
  next_count integer;
  effective_limit integer;
  effective_cost integer;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_mfa_satisfied() then
    raise exception 'MFA required';
  end if;

  if p_month_key is null or p_month_key !~ '^\d{4}-\d{2}$' then
    raise exception 'Invalid month_key format';
  end if;

  effective_limit := greatest(1, coalesce(p_limit, 30));
  effective_cost := greatest(1, coalesce(p_cost, 1));

  insert into public.ai_usage_monthly (user_id, month_key, request_count, tokens_used)
  values (current_user_id, p_month_key, 0, 0)
  on conflict (user_id, month_key) do nothing;

  select request_count
    into current_count
    from public.ai_usage_monthly
   where user_id = current_user_id
     and month_key = p_month_key
     for update;

  next_count := coalesce(current_count, 0) + effective_cost;

  if next_count > effective_limit then
    return jsonb_build_object(
      'allowed', false,
      'used', coalesce(current_count, 0),
      'limit', effective_limit,
      'remaining', greatest(0, effective_limit - coalesce(current_count, 0))
    );
  end if;

  update public.ai_usage_monthly
     set request_count = next_count
   where user_id = current_user_id
     and month_key = p_month_key;

  return jsonb_build_object(
    'allowed', true,
    'used', next_count,
    'limit', effective_limit,
    'remaining', greatest(0, effective_limit - next_count)
  );
end;
$$;

revoke all on function public.consume_ai_quota(text, integer, integer) from public;
grant execute on function public.consume_ai_quota(text, integer, integer) to authenticated;

create or replace function public.get_ai_quota(
  p_month_key text,
  p_limit integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid;
  current_count integer;
  effective_limit integer;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_mfa_satisfied() then
    raise exception 'MFA required';
  end if;

  if p_month_key is null or p_month_key !~ '^\d{4}-\d{2}$' then
    raise exception 'Invalid month_key format';
  end if;

  effective_limit := greatest(1, coalesce(p_limit, 30));

  select request_count
    into current_count
    from public.ai_usage_monthly
   where user_id = current_user_id
     and month_key = p_month_key;

  current_count := coalesce(current_count, 0);

  return jsonb_build_object(
    'used', current_count,
    'limit', effective_limit,
    'remaining', greatest(0, effective_limit - current_count)
  );
end;
$$;

revoke all on function public.get_ai_quota(text, integer) from public;
grant execute on function public.get_ai_quota(text, integer) to authenticated;

-- Enforce MFA (AAL2) across all tables when the user has a verified TOTP factor
do $$
declare
  tbl text;
  tables text[] := array[
    'pulsefi_states',
    'expected_incomes',
    'payable_bills',
    'transactions',
    'counterparties',
    'debts',
    'debt_installments',
    'debt_entries',
    'savings_goals',
    'categorization_rules',
    'investments',
    'investment_movements',
    'ai_usage_monthly'
  ];
begin
  foreach tbl in array tables loop
    execute format('drop policy if exists "enforce_mfa_if_enrolled" on public.%I', tbl);
    execute format(
      'create policy "enforce_mfa_if_enrolled" on public.%I as restrictive for all to authenticated using (public.is_mfa_satisfied()) with check (public.is_mfa_satisfied())',
      tbl
    );
  end loop;
end $$;
