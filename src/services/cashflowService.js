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
import {
  canSyncToSupabase,
  deleteSupabaseRow,
  fetchSupabaseTable,
  upsertSupabaseRow,
} from './supabaseRestClient';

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
  return canSyncToSupabase(session, cloudConfig);
}

export async function fetchRemoteCashflow(session, cloudConfig) {
  if (!canSyncToSupabase(session, cloudConfig)) return null;

  const [expectedIncomes, payableBills] = await Promise.all([
    fetchSupabaseTable({
      table: 'expected_incomes',
      order: 'expected_date.asc',
      normalizer: normalizeExpectedIncome,
      session,
      cloudConfig,
      errorMessage: 'Falha ao carregar receitas e contas da nuvem.',
    }),
    fetchSupabaseTable({
      table: 'payable_bills',
      order: 'due_date.asc',
      normalizer: normalizePayableBill,
      session,
      cloudConfig,
      errorMessage: 'Falha ao carregar receitas e contas da nuvem.',
    }),
  ]);

  return {
    expectedIncomes: expectedIncomes || [],
    payableBills: payableBills || [],
  };
}

export async function upsertRemoteIncome(income, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'expected_incomes',
    payload: toSupabaseIncomeRow(income, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteIncome(incomeId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'expected_incomes',
    id: incomeId,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function upsertRemoteBill(bill, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'payable_bills',
    payload: toSupabaseBillRow(bill, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteBill(billId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'payable_bills',
    id: billId,
    session,
    cloudConfig,
    throwOnError: false,
  });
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
