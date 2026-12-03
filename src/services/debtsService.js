import { STORAGE_KEYS } from '../domain/constants';
import {
  normalizeCounterparty,
  normalizeDebt,
  normalizeDebtEntry,
  normalizeDebtInstallment,
} from '../domain/debts';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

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
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const [cpResponse, debtsResponse, instResponse, entriesResponse] =
    await Promise.all([
      fetch(
        `${baseUrl}/rest/v1/counterparties?user_id=eq.${uidFilter}&select=*&order=name.asc`,
        { headers }
      ),
      fetch(
        `${baseUrl}/rest/v1/debts?user_id=eq.${uidFilter}&select=*&order=created_at.desc`,
        { headers }
      ),
      fetch(
        `${baseUrl}/rest/v1/debt_installments?user_id=eq.${uidFilter}&select=*&order=due_date.asc`,
        { headers }
      ),
      fetch(
        `${baseUrl}/rest/v1/debt_entries?user_id=eq.${uidFilter}&select=*&order=occurred_date.desc`,
        { headers }
      ),
    ]);

  const hasError =
    !cpResponse.ok ||
    !debtsResponse.ok ||
    !instResponse.ok ||
    !entriesResponse.ok;
  if (hasError) {
    throw new Error('Falha ao carregar dívidas e contrapartes da nuvem.');
  }

  const [rawCounterparties, rawDebts, rawInstallments, rawEntries] =
    await Promise.all([
      cpResponse.json(),
      debtsResponse.json(),
      instResponse.json(),
      entriesResponse.json(),
    ]);

  return {
    counterparties: normalizeRemoteList(rawCounterparties, normalizeCounterparty),
    debts: normalizeRemoteList(rawDebts, normalizeDebt),
    debtInstallments: normalizeRemoteList(
      rawInstallments,
      normalizeDebtInstallment
    ),
    debtEntries: normalizeRemoteList(rawEntries, normalizeDebtEntry),
  };
}

export async function upsertRemoteCounterparty(counterparty, session, cloudConfig) {
  await upsertRemoteRows(
    'counterparties',
    toSupabaseCounterpartyRow(counterparty, session?.uid),
    session,
    cloudConfig
  );
}

export async function deleteRemoteCounterparty(counterpartyId, session, cloudConfig) {
  await deleteRemoteRow('counterparties', counterpartyId, session, cloudConfig);
}

export async function upsertRemoteDebt(debt, session, cloudConfig) {
  await upsertRemoteRows(
    'debts',
    toSupabaseDebtRow(debt, session?.uid),
    session,
    cloudConfig
  );
}

export async function deleteRemoteDebt(debtId, session, cloudConfig) {
  await deleteRemoteRow('debts', debtId, session, cloudConfig);
}

export async function upsertRemoteDebtInstallments(
  installments,
  session,
  cloudConfig
) {
  if (!Array.isArray(installments) || installments.length === 0) return;
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const rows = installments.map((item) =>
    toSupabaseInstallmentRow(item, session.uid)
  );
  await upsertRemoteRows('debt_installments', rows, session, cloudConfig);
}

export async function upsertRemoteDebtInstallment(
  installment,
  session,
  cloudConfig
) {
  await upsertRemoteRows(
    'debt_installments',
    toSupabaseInstallmentRow(installment, session?.uid),
    session,
    cloudConfig
  );
}

export async function upsertRemoteDebtEntry(entry, session, cloudConfig) {
  await upsertRemoteRows(
    'debt_entries',
    toSupabaseEntryRow(entry, session?.uid),
    session,
    cloudConfig
  );
}

export async function deleteRemoteDebtEntry(entryId, session, cloudConfig) {
  await deleteRemoteRow('debt_entries', entryId, session, cloudConfig);
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function loadNormalizedArray(storageKey, normalizer) {
  const stored = readStorageJSON(storageKey, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizer);
}

function normalizeRemoteList(rawList, normalizer) {
  if (!Array.isArray(rawList)) return [];
  return rawList.map(normalizer);
}

async function upsertRemoteRows(tableName, payload, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  await fetch(`${baseUrl}/rest/v1/${tableName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

async function deleteRemoteRow(tableName, rowId, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(rowId);
  const uidFilter = encodeURIComponent(session.uid);

  await fetch(
    `${baseUrl}/rest/v1/${tableName}?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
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
