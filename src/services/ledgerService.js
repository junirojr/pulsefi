import { STORAGE_KEYS } from '../domain/constants';
import { normalizeTransaction } from '../domain/ledger';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 2 public.transactions.
 */

export function loadLocalTransactions() {
  const stored = readStorageJSON(STORAGE_KEYS.TRANSACTIONS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeTransaction);
}

export function saveLocalTransactions(transactions) {
  writeStorageJSON(STORAGE_KEYS.TRANSACTIONS, transactions);
}

export function clearLocalTransactions() {
  removeStorageKey(STORAGE_KEYS.TRANSACTIONS);
}

export async function fetchRemoteTransactions(session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const response = await fetch(
    `${baseUrl}/rest/v1/transactions?user_id=eq.${uidFilter}&select=*&order=occurred_date.desc`,
    { headers }
  );

  if (!response.ok) {
    throw new Error('Falha ao carregar extrato da nuvem.');
  }

  const rawRows = await response.json();
  if (!Array.isArray(rawRows)) return [];
  return rawRows.map(normalizeTransaction);
}

export async function upsertRemoteTransaction(transaction, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  await fetch(`${baseUrl}/rest/v1/transactions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseTransactionRow(transaction, session.uid)),
  });
}

export async function upsertRemoteTransactionsBatch(
  transactions,
  session,
  cloudConfig
) {
  if (!Array.isArray(transactions) || transactions.length === 0) return;
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  const rows = transactions.map((tx) => toSupabaseTransactionRow(tx, session.uid));
  await fetch(`${baseUrl}/rest/v1/transactions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(rows),
  });
}

export async function deleteRemoteTransaction(transactionId, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(transactionId);
  const uidFilter = encodeURIComponent(session.uid);

  await fetch(
    `${baseUrl}/rest/v1/transactions?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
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

function toSupabaseTransactionRow(transaction, userId) {
  return {
    id: transaction.id,
    user_id: userId,
    type: transaction.type,
    description: transaction.description,
    amount: transaction.amount,
    occurred_date: transaction.occurredDate,
    category: transaction.category,
    account_name: transaction.accountName || null,
    funding_source: transaction.fundingSource || null,
    payable_bill_id: transaction.payableBillId || null,
    expected_income_id: transaction.expectedIncomeId || null,
    debt_installment_id: transaction.debtInstallmentId || null,
    debt_entry_id: transaction.debtEntryId || null,
    import_hash: transaction.importHash || null,
    notes: transaction.notes || null,
  };
}
