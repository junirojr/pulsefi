import { STORAGE_KEYS } from '../domain/constants';
import { normalizeCardInstallment } from '../domain/cardInstallments';
import { normalizeBankAccount } from '../domain/bankAccounts';
import { normalizeSharedExpense } from '../domain/sharedExpenses';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 9 tables:
 * card_installments, bank_accounts, and shared_expenses.
 */

export function loadLocalCardInstallments() {
  return loadList(STORAGE_KEYS.CARD_INSTALLMENTS, normalizeCardInstallment);
}
export function saveLocalCardInstallments(list) {
  writeStorageJSON(STORAGE_KEYS.CARD_INSTALLMENTS, list);
}

export function loadLocalBankAccounts() {
  return loadList(STORAGE_KEYS.BANK_ACCOUNTS, normalizeBankAccount);
}
export function saveLocalBankAccounts(list) {
  writeStorageJSON(STORAGE_KEYS.BANK_ACCOUNTS, list);
}

export function loadLocalSharedExpenses() {
  return loadList(STORAGE_KEYS.SHARED_EXPENSES, normalizeSharedExpense);
}
export function saveLocalSharedExpenses(list) {
  writeStorageJSON(STORAGE_KEYS.SHARED_EXPENSES, list);
}

export function clearLocalWave9Data() {
  removeStorageKey(STORAGE_KEYS.CARD_INSTALLMENTS);
  removeStorageKey(STORAGE_KEYS.BANK_ACCOUNTS);
  removeStorageKey(STORAGE_KEYS.SHARED_EXPENSES);
}

export async function fetchRemoteWave9Bundle(session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const [installments, bankAccounts, sharedExpenses] = await Promise.all([
    fetchTable('card_installments', 'created_at.desc', normalizeCardInstallment, session, cloudConfig),
    fetchTable('bank_accounts', 'updated_at.desc', normalizeBankAccount, session, cloudConfig),
    fetchTable('shared_expenses', 'occurred_date.desc', normalizeSharedExpense, session, cloudConfig),
  ]);

  return { installments, bankAccounts, sharedExpenses };
}

export async function upsertRemoteCardInstallment(item, session, cloudConfig) {
  await upsertRow(
    'card_installments',
    {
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
    cloudConfig
  );
}

export async function deleteRemoteCardInstallment(id, session, cloudConfig) {
  await deleteRow('card_installments', id, session, cloudConfig);
}

export async function upsertRemoteBankAccount(item, session, cloudConfig) {
  await upsertRow(
    'bank_accounts',
    {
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
    cloudConfig
  );
}

export async function deleteRemoteBankAccount(id, session, cloudConfig) {
  await deleteRow('bank_accounts', id, session, cloudConfig);
}

export async function upsertRemoteSharedExpense(item, session, cloudConfig) {
  await upsertRow(
    'shared_expenses',
    {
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
    cloudConfig
  );
}

export async function deleteRemoteSharedExpense(id, session, cloudConfig) {
  await deleteRow('shared_expenses', id, session, cloudConfig);
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function loadList(storageKey, normalizer) {
  const stored = readStorageJSON(storageKey, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizer);
}

async function fetchTable(table, order, normalizer, session, cloudConfig) {
  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const uidFilter = encodeURIComponent(session.uid);
  const response = await fetch(
    `${baseUrl}/rest/v1/${table}?user_id=eq.${uidFilter}&select=*&order=${order}`,
    { headers: buildHeaders(session, cloudConfig) }
  );

  if (response.status === 404) return null;
  if (!response.ok) return null;

  const raw = await response.json();
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizer);
}

async function upsertRow(table, payload, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const response = await fetch(`${baseUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      ...buildHeaders(session, cloudConfig),
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 404) return;
  if (!response.ok) {
    throw new Error(`Falha ao sincronizar ${table} na nuvem.`);
  }
}

async function deleteRow(table, id, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const response = await fetch(
    `${baseUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(
      id
    )}&user_id=eq.${encodeURIComponent(session.uid)}`,
    { method: 'DELETE', headers: buildHeaders(session, cloudConfig) }
  );

  if (response.status === 404) return;
  if (!response.ok) {
    throw new Error(`Falha ao remover item de ${table} na nuvem.`);
  }
}

function buildHeaders(session, cloudConfig) {
  return {
    apikey: cloudConfig.supabaseAnonKey,
    Authorization: `Bearer ${session.token}`,
    'Content-Type': 'application/json',
  };
}

function trimTrailingSlashes(url) {
  return String(url || '').replace(/\/+$/, '');
}
