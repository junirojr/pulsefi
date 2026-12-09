import { STORAGE_KEYS } from '../domain/constants';
import {
  normalizeCounterparty,
  normalizeDebt,
  normalizeDebtEntry,
  normalizeDebtInstallment,
} from '../domain/debts';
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
 * Hybrid localStorage + Supabase REST persistence for Wave 3 debts tables:
 * counterparties, debts, debt_installments, and debt_entries.
 */

export function loadLocalCounterparties() {
  return loadNormalizedArray(STORAGE_KEYS.COUNTERPARTIES, normalizeCounterparty);
}

export function saveLocalCounterparties(counterparties) {
  writeStorageJSON(STORAGE_KEYS.COUNTERPARTIES, counterparties);
}

export function loadLocalDebts() {
  return loadNormalizedArray(STORAGE_KEYS.DEBTS, normalizeDebt);
}

export function saveLocalDebts(debts) {
  writeStorageJSON(STORAGE_KEYS.DEBTS, debts);
}

export function loadLocalDebtInstallments() {
  return loadNormalizedArray(
    STORAGE_KEYS.DEBT_INSTALLMENTS,
    normalizeDebtInstallment
  );
}

export function saveLocalDebtInstallments(installments) {
  writeStorageJSON(STORAGE_KEYS.DEBT_INSTALLMENTS, installments);
}

export function loadLocalDebtEntries() {
  return loadNormalizedArray(STORAGE_KEYS.DEBT_ENTRIES, normalizeDebtEntry);
}

export function saveLocalDebtEntries(entries) {
  writeStorageJSON(STORAGE_KEYS.DEBT_ENTRIES, entries);
}

export function clearLocalDebts() {
  removeStorageKey(STORAGE_KEYS.COUNTERPARTIES);
  removeStorageKey(STORAGE_KEYS.DEBTS);
  removeStorageKey(STORAGE_KEYS.DEBT_INSTALLMENTS);
  removeStorageKey(STORAGE_KEYS.DEBT_ENTRIES);
}

export async function fetchRemoteDebtsBundle(session, cloudConfig) {
  if (!canSyncToSupabase(session, cloudConfig)) return null;

  const bundleError = 'Falha ao carregar dívidas e contrapartes da nuvem.';
  const [counterparties, debts, debtInstallments, debtEntries] =
    await Promise.all([
      fetchSupabaseTable({
        table: 'counterparties',
        order: 'name.asc',
        normalizer: normalizeCounterparty,
        session,
        cloudConfig,
        errorMessage: bundleError,
      }),
      fetchSupabaseTable({
        table: 'debts',
        order: 'created_at.desc',
        normalizer: normalizeDebt,
        session,
        cloudConfig,
        errorMessage: bundleError,
      }),
      fetchSupabaseTable({
        table: 'debt_installments',
        order: 'due_date.asc',
        normalizer: normalizeDebtInstallment,
        session,
        cloudConfig,
        errorMessage: bundleError,
      }),
      fetchSupabaseTable({
        table: 'debt_entries',
        order: 'occurred_date.desc',
        normalizer: normalizeDebtEntry,
        session,
        cloudConfig,
        errorMessage: bundleError,
      }),
    ]);

  return {
    counterparties: counterparties || [],
    debts: debts || [],
    debtInstallments: debtInstallments || [],
    debtEntries: debtEntries || [],
  };
}

export async function upsertRemoteCounterparty(counterparty, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'counterparties',
    payload: toSupabaseCounterpartyRow(counterparty, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteCounterparty(counterpartyId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'counterparties',
    id: counterpartyId,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function upsertRemoteDebt(debt, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'debts',
    payload: toSupabaseDebtRow(debt, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteDebt(debtId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'debts',
    id: debtId,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function upsertRemoteDebtInstallments(
  installments,
  session,
  cloudConfig
) {
  if (!Array.isArray(installments) || installments.length === 0) return;
  if (!canSyncToSupabase(session, cloudConfig)) return;

  const rows = installments.map((item) =>
    toSupabaseInstallmentRow(item, session.uid)
  );
  await upsertSupabaseRows({
    table: 'debt_installments',
    rows,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function upsertRemoteDebtInstallment(
  installment,
  session,
  cloudConfig
) {
  await upsertSupabaseRow({
    table: 'debt_installments',
    payload: toSupabaseInstallmentRow(installment, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function upsertRemoteDebtEntry(entry, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'debt_entries',
    payload: toSupabaseEntryRow(entry, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteDebtEntry(entryId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'debt_entries',
    id: entryId,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

function loadNormalizedArray(storageKey, normalizer) {
  const stored = readStorageJSON(storageKey, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizer);
}

function toSupabaseCounterpartyRow(counterparty, userId) {
  return {
    id: counterparty.id,
    user_id: userId,
    name: counterparty.name,
    phone_or_pix: counterparty.phoneOrPix || null,
    notes: counterparty.notes || null,
  };
}

function toSupabaseDebtRow(debt, userId) {
  return {
    id: debt.id,
    user_id: userId,
    counterparty_id: debt.counterpartyId,
    kind: debt.kind,
    direction: debt.direction,
    title: debt.title,
    total_amount: debt.totalAmount,
    installments_count: debt.installmentsCount,
    first_due_date: debt.firstDueDate,
    notes: debt.notes || null,
  };
}

function toSupabaseInstallmentRow(installment, userId) {
  return {
    id: installment.id,
    user_id: userId,
    debt_id: installment.debtId,
    installment_number: installment.installmentNumber,
    total_installments: installment.totalInstallments,
    amount: installment.amount,
    due_date: installment.dueDate,
    status: installment.status,
    paid_at: installment.paidAt || null,
    settled_transaction_id: installment.settledTransactionId || null,
  };
}

function toSupabaseEntryRow(entry, userId) {
  return {
    id: entry.id,
    user_id: userId,
    debt_id: entry.debtId,
    entry_type: entry.entryType,
    amount: entry.amount,
    occurred_date: entry.occurredDate,
    notes: entry.notes || null,
    settled_transaction_id: entry.settledTransactionId || null,
  };
}
