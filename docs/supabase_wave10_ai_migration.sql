-- ============================================================================
-- PulseFi Wave 10 Migration: AI Assistant Monthly Quota & Usage Tracking
-- Run this SQL once in Supabase SQL Editor (https://supabase.com/dashboard)
-- ============================================================================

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

-- Update LGPD account deletion to also remove AI usage records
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
