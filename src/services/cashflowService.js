import { STORAGE_KEYS } from '../domain/constants';
import {
  normalizeExpectedIncome,
  normalizePayableBill,
} from '../domain/monthlyCashflow';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 1 cashflow tables
 * (public.expected_incomes and public.payable_bills).
 */

export function loadLocalIncomes() {
  const stored = readStorageJSON(STORAGE_KEYS.EXPECTED_INCOMES, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeExpectedIncome);
}

export function saveLocalIncomes(incomes) {
  writeStorageJSON(STORAGE_KEYS.EXPECTED_INCOMES, incomes);
}

export function loadLocalBills() {
  const stored = readStorageJSON(STORAGE_KEYS.PAYABLE_BILLS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizePayableBill);
}

export function saveLocalBills(bills) {
  writeStorageJSON(STORAGE_KEYS.PAYABLE_BILLS, bills);
}

export function clearLocalCashflow() {
  removeStorageKey(STORAGE_KEYS.EXPECTED_INCOMES);
  removeStorageKey(STORAGE_KEYS.PAYABLE_BILLS);
}

export function canSyncCashflowToSupabase(session, cloudConfig) {
  return (
    Boolean(session) &&
    session.provider === 'supabase' &&
    Boolean(session.token) &&
    Boolean(session.uid) &&
    Boolean(cloudConfig?.supabaseUrl) &&
    Boolean(cloudConfig?.supabaseAnonKey)
  );
}

export async function fetchRemoteCashflow(session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const [incomesResponse, billsResponse] = await Promise.all([
    fetch(
      `${baseUrl}/rest/v1/expected_incomes?user_id=eq.${uidFilter}&select=*&order=expected_date.asc`,
      { headers }
    ),
    fetch(
      `${baseUrl}/rest/v1/payable_bills?user_id=eq.${uidFilter}&select=*&order=due_date.asc`,
      { headers }
    ),
  ]);

  if (!incomesResponse.ok || !billsResponse.ok) {
    throw new Error('Falha ao carregar receitas e contas da nuvem.');
  }

  const [rawIncomes, rawBills] = await Promise.all([
    incomesResponse.json(),
    billsResponse.json(),
  ]);

  return {
    expectedIncomes: normalizeRemoteList(rawIncomes, normalizeExpectedIncome),
    payableBills: normalizeRemoteList(rawBills, normalizePayableBill),
  };
}

function normalizeRemoteList(rawList, normalizer) {
  if (!Array.isArray(rawList)) return [];
  return rawList.map(normalizer);
}

export async function upsertRemoteIncome(income, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  await fetch(`${baseUrl}/rest/v1/expected_incomes`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseIncomeRow(income, session.uid)),
  });
}

export async function deleteRemoteIncome(incomeId, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(incomeId);
  const uidFilter = encodeURIComponent(session.uid);

  await fetch(
    `${baseUrl}/rest/v1/expected_incomes?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
    { method: 'DELETE', headers }
  );
}

export async function upsertRemoteBill(bill, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  await fetch(`${baseUrl}/rest/v1/payable_bills`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseBillRow(bill, session.uid)),
  });
}

export async function deleteRemoteBill(billId, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(billId);
  const uidFilter = encodeURIComponent(session.uid);

  await fetch(
    `${baseUrl}/rest/v1/payable_bills?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
    { method: 'DELETE', headers }
  );
}

function buildSupabaseHeaders(session, cloudConfig) {
  return {
    apikey: cloudConfig.supabaseAnonKey,
    Authorization: `Bearer ${session.token}`,
  };
}

function trimTrailingSlashes(url) {
  return String(url || '').replace(/\/+$/, '');
}

function toSupabaseIncomeRow(income, userId) {
  return {
    id: income.id,
    user_id: userId,
    description: income.description,
    amount: income.amount,
    expected_date: income.expectedDate,
    funding_source: income.fundingSource,
    status: income.status,
    is_recurring: Boolean(income.isRecurring),
    settled_transaction_id: income.settledTransactionId || null,
  };
}

function toSupabaseBillRow(bill, userId) {
  return {
    id: bill.id,
    user_id: userId,
    name: bill.name,
    amount: bill.amount,
    due_date: bill.dueDate,
    category: bill.category,
    card_meta: bill.cardMeta || null,
    status: bill.status,
    is_recurring: Boolean(bill.isRecurring),
    notes: bill.notes || null,
    settled_transaction_id: bill.settledTransactionId || null,
  };
}
