// @ts-check

import { STORAGE_KEYS } from '../domain/constants';
import { normalizeCardInstallment } from '../domain/cardInstallments';
import { normalizeBankAccount } from '../domain/bankAccounts';
import { normalizeSharedExpense } from '../domain/sharedExpenses';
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
 * @typedef {import('./supabaseRestClient').SupabaseSession} SupabaseSession
 * @typedef {import('./supabaseRestClient').SupabaseCloudConfig} SupabaseCloudConfig
 */

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 9 tables:
 * card_installments, bank_accounts, and shared_expenses.
 */

export function loadLocalCardInstallments() {
  return loadList(STORAGE_KEYS.CARD_INSTALLMENTS, normalizeCardInstallment);
}
/**
 * @param {any[]} list
 */
export function saveLocalCardInstallments(list) {
  writeStorageJSON(STORAGE_KEYS.CARD_INSTALLMENTS, list);
}

export function loadLocalBankAccounts() {
  return loadList(STORAGE_KEYS.BANK_ACCOUNTS, normalizeBankAccount);
}
/**
 * @param {any[]} list
 */
export function saveLocalBankAccounts(list) {
  writeStorageJSON(STORAGE_KEYS.BANK_ACCOUNTS, list);
}

export function loadLocalSharedExpenses() {
  return loadList(STORAGE_KEYS.SHARED_EXPENSES, normalizeSharedExpense);
}
/**
 * @param {any[]} list
 */
export function saveLocalSharedExpenses(list) {
  writeStorageJSON(STORAGE_KEYS.SHARED_EXPENSES, list);
}

export function clearLocalWave9Data() {
  removeStorageKey(STORAGE_KEYS.CARD_INSTALLMENTS);
  removeStorageKey(STORAGE_KEYS.BANK_ACCOUNTS);
  removeStorageKey(STORAGE_KEYS.SHARED_EXPENSES);
}

/**
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function fetchRemoteWave9Bundle(session, cloudConfig) {
  if (!canSyncToSupabase(session, cloudConfig)) return null;

  const [installments, bankAccounts, sharedExpenses] = await Promise.all([
    fetchSupabaseTable({
      table: 'card_installments',
      order: 'created_at.desc',
      normalizer: normalizeCardInstallment,
      session,
      cloudConfig,
      allowNotFound: true,
      returnNullOnError: true,
    }),
    fetchSupabaseTable({
      table: 'bank_accounts',
      order: 'updated_at.desc',
      normalizer: normalizeBankAccount,
      session,
      cloudConfig,
      allowNotFound: true,
      returnNullOnError: true,
    }),
    fetchSupabaseTable({
      table: 'shared_expenses',
      order: 'occurred_date.desc',
      normalizer: normalizeSharedExpense,
      session,
      cloudConfig,
      allowNotFound: true,
      returnNullOnError: true,
    }),
  ]);

  return { installments, bankAccounts, sharedExpenses };
}

/**
 * @param {any} item
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function upsertRemoteCardInstallment(item, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'card_installments',
    payload: {
      id: item.id,
      user_id: session?.uid,
      card_id: item.cardId,
      description: item.description,
      category: item.category,
      total_amount: item.totalAmount,
      installments_count: item.installmentsCount,
      first_billing_month: item.firstBillingMonth,
    },
    session,
    cloudConfig,
    allowNotFound: true,
  });
}

/**
 * @param {string} id
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function deleteRemoteCardInstallment(id, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'card_installments',
    id,
    session,
    cloudConfig,
    allowNotFound: true,
  });
}

/**
 * @param {any} item
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function upsertRemoteBankAccount(item, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'bank_accounts',
    payload: {
      id: item.id,
      user_id: session?.uid,
      name: item.name,
      institution: item.institution,
      account_type: item.accountType,
      balance: item.balance,
      include_in_emergency: item.includeInEmergency,
      updated_at: new Date().toISOString(),
    },
    session,
    cloudConfig,
    allowNotFound: true,
  });
}

/**
 * @param {string} id
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function deleteRemoteBankAccount(id, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'bank_accounts',
    id,
    session,
    cloudConfig,
    allowNotFound: true,
  });
}

/**
 * @param {any} item
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function upsertRemoteSharedExpense(item, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'shared_expenses',
    payload: {
      id: item.id,
      user_id: session?.uid,
      description: item.description,
      partner_name: item.partnerName,
      amount: item.amount,
      split_percent: item.splitPercent,
      paid_by: item.paidBy,
      occurred_date: item.occurredDate,
      status: item.status,
    },
    session,
    cloudConfig,
    allowNotFound: true,
  });
}

/**
 * @param {string} id
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function deleteRemoteSharedExpense(id, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'shared_expenses',
    id,
    session,
    cloudConfig,
    allowNotFound: true,
  });
}

/**
 * @template T
 * @param {string} storageKey
 * @param {(row: any) => T} normalizer
 * @returns {T[]}
 */
function loadList(storageKey, normalizer) {
  const stored = readStorageJSON(storageKey, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizer);
}
