-- ============================================================================
-- PulseFi Security Hardening Migration (Idempotent)
-- Run once in Supabase SQL Editor (https://supabase.com/dashboard)
-- ============================================================================

-- 1. Pin search_path on trigger helper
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

-- 2. MFA (TOTP AAL2) enforcement helper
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

-- 3. Explicit TO authenticated + payload size limits on pulsefi_states
do $$
begin
  if to_regclass('public.pulsefi_states') is not null then
    drop policy if exists "Users can read own PulseFi state" on public.pulsefi_states;
    create policy "Users can read own PulseFi state"
      on public.pulsefi_states for select to authenticated
      using (auth.uid() = user_id);

    drop policy if exists "Users can insert own PulseFi state" on public.pulsefi_states;
    create policy "Users can insert own PulseFi state"
      on public.pulsefi_states for insert to authenticated
      with check (auth.uid() = user_id);

    drop policy if exists "Users can update own PulseFi state" on public.pulsefi_states;
    create policy "Users can update own PulseFi state"
      on public.pulsefi_states for update to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);

    drop policy if exists "Users can delete own PulseFi state" on public.pulsefi_states;
    create policy "Users can delete own PulseFi state"
      on public.pulsefi_states for delete to authenticated
      using (auth.uid() = user_id);

    alter table public.pulsefi_states
      drop constraint if exists chk_pulsefi_states_subscriptions_bounds;
    alter table public.pulsefi_states
      add constraint chk_pulsefi_states_subscriptions_bounds
      check (
        jsonb_typeof(subscriptions) = 'array'
        and jsonb_array_length(subscriptions) <= 500
        and pg_column_size(subscriptions) <= 524288
      );
  end if;
end $$;

-- 4. Cross-tenant FK ownership validation in RLS (debts, installments, entries, investment_movements)
do $$
begin
  if to_regclass('public.debts') is not null then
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
  end if;

  if to_regclass('public.debt_installments') is not null then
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
  end if;

  if to_regclass('public.debt_entries') is not null then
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
  end if;

  if to_regclass('public.investment_movements') is not null then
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
  end if;
end $$;

-- 5. Wave 8 & 9 explicit TO authenticated + text length bounds
do $$
begin
  if to_regclass('public.credit_cards') is not null then
    drop policy if exists "Users manage own credit cards" on public.credit_cards;
    create policy "Users manage own credit cards"
      on public.credit_cards for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);

    alter table public.credit_cards
      drop constraint if exists chk_credit_cards_text_bounds;
    alter table public.credit_cards
      add constraint chk_credit_cards_text_bounds
      check (
        char_length(trim(name)) between 1 and 80
        and char_length(brand) <= 40
        and char_length(last_four) <= 4
        and char_length(color) <= 20
        and char_length(notes) <= 500
      );
  end if;

  if to_regclass('public.category_budgets') is not null then
    drop policy if exists "Users manage own category budgets" on public.category_budgets;
    create policy "Users manage own category budgets"
      on public.category_budgets for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);

    alter table public.category_budgets
      drop constraint if exists chk_category_budgets_text_bounds;
    alter table public.category_budgets
      add constraint chk_category_budgets_text_bounds
      check (char_length(trim(category)) between 1 and 80);
  end if;

  if to_regclass('public.card_installments') is not null then
    drop policy if exists "Users manage own card installments" on public.card_installments;
    create policy "Users manage own card installments"
      on public.card_installments for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);

    alter table public.card_installments
      drop constraint if exists chk_card_installments_text_bounds;
    alter table public.card_installments
      add constraint chk_card_installments_text_bounds
      check (
        char_length(card_id) <= 80
        and char_length(trim(description)) between 1 and 120
        and char_length(trim(category)) between 1 and 80
        and char_length(first_billing_month) <= 10
      );
  end if;

  if to_regclass('public.bank_accounts') is not null then
    drop policy if exists "Users manage own bank accounts" on public.bank_accounts;
    create policy "Users manage own bank accounts"
      on public.bank_accounts for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);

    alter table public.bank_accounts
      drop constraint if exists chk_bank_accounts_text_bounds;
    alter table public.bank_accounts
      add constraint chk_bank_accounts_text_bounds
      check (
        char_length(trim(name)) between 1 and 80
        and char_length(institution) <= 80
        and char_length(account_type) <= 40
      );
  end if;

  if to_regclass('public.shared_expenses') is not null then
    drop policy if exists "Users manage own shared expenses" on public.shared_expenses;
    create policy "Users manage own shared expenses"
      on public.shared_expenses for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);

    alter table public.shared_expenses
      drop constraint if exists chk_shared_expenses_text_bounds;
    alter table public.shared_expenses
      add constraint chk_shared_expenses_text_bounds
      check (
        char_length(trim(description)) between 1 and 120
        and char_length(trim(partner_name)) between 1 and 80
        and char_length(paid_by) <= 40
        and char_length(status) <= 20
      );
  end if;
end $$;

-- 6. Apply AS RESTRICTIVE MFA policy across all user tables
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
    'ai_usage_monthly',
    'credit_cards',
    'category_budgets',
    'card_installments',
    'bank_accounts',
    'shared_expenses'
  ];
begin
  foreach tbl in array tables loop
    if to_regclass('public.' || tbl) is not null then
      execute format('drop policy if exists "enforce_mfa_if_enrolled" on public.%I', tbl);
      execute format(
        'create policy "enforce_mfa_if_enrolled" on public.%I as restrictive for all to authenticated using (public.is_mfa_satisfied()) with check (public.is_mfa_satisfied())',
        tbl
      );
    end if;
  end loop;
end $$;

-- 7. Enforce MFA inside security-definer RPCs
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
