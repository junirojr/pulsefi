import { STORAGE_KEYS } from '../domain/constants';
import { normalizeTransaction } from '../domain/ledger';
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
  upsertSupabaseRows,
} from './supabaseRestClient';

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
  return fetchSupabaseTable({
    table: 'transactions',
    order: 'occurred_date.desc',
    normalizer: normalizeTransaction,
    session,
    cloudConfig,
    errorMessage: 'Falha ao carregar extrato da nuvem.',
  });
}

export async function upsertRemoteTransaction(transaction, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'transactions',
    payload: toSupabaseTransactionRow(transaction, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function upsertRemoteTransactionsBatch(
  transactions,
  session,
  cloudConfig
) {
  if (!Array.isArray(transactions) || transactions.length === 0) return;
  if (!canSyncToSupabase(session, cloudConfig)) return;

  const rows = transactions.map((tx) => toSupabaseTransactionRow(tx, session.uid));
  await upsertSupabaseRows({
    table: 'transactions',
    rows,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteTransaction(transactionId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'transactions',
    id: transactionId,
    session,
    cloudConfig,
    throwOnError: false,
  });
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
