import { STORAGE_KEYS } from '../domain/constants';
import {
  DEFAULT_ALLOCATION_TARGETS,
  normalizeInvestment,
  normalizeInvestmentMovement,
} from '../domain/investments';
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
 * Hybrid localStorage + Supabase REST persistence for Wave 6
 * public.investments and public.investment_movements.
 */

export function loadLocalInvestments() {
  const stored = readStorageJSON(STORAGE_KEYS.INVESTMENTS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeInvestment);
}

export function saveLocalInvestments(items) {
  writeStorageJSON(STORAGE_KEYS.INVESTMENTS, items);
}

export function loadLocalInvestmentMovements() {
  const stored = readStorageJSON(STORAGE_KEYS.INVESTMENT_MOVEMENTS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeInvestmentMovement);
}

export function saveLocalInvestmentMovements(items) {
  writeStorageJSON(STORAGE_KEYS.INVESTMENT_MOVEMENTS, items);
}

export function loadLocalAllocationTargets() {
  const stored = readStorageJSON(
    STORAGE_KEYS.INVESTMENT_TARGETS,
    DEFAULT_ALLOCATION_TARGETS
  );
  if (!stored || typeof stored !== 'object') {
    return { ...DEFAULT_ALLOCATION_TARGETS };
  }
  return { ...DEFAULT_ALLOCATION_TARGETS, ...stored };
}

export function saveLocalAllocationTargets(targets) {
  writeStorageJSON(STORAGE_KEYS.INVESTMENT_TARGETS, targets);
}

export function clearLocalInvestments() {
  removeStorageKey(STORAGE_KEYS.INVESTMENTS);
  removeStorageKey(STORAGE_KEYS.INVESTMENT_MOVEMENTS);
  removeStorageKey(STORAGE_KEYS.INVESTMENT_TARGETS);
}

export async function fetchRemoteInvestmentsData(session, cloudConfig) {
  if (!canSyncToSupabase(session, cloudConfig)) return null;

  const bundleError = 'Falha ao carregar investimentos da nuvem.';
  const [investments, movements] = await Promise.all([
    fetchSupabaseTable({
      table: 'investments',
      order: 'created_at.asc',
      normalizer: normalizeInvestment,
      session,
      cloudConfig,
      errorMessage: bundleError,
    }),
    fetchSupabaseTable({
      table: 'investment_movements',
      order: 'occurred_date.desc',
      normalizer: normalizeInvestmentMovement,
      session,
      cloudConfig,
      errorMessage: bundleError,
    }),
  ]);

  return {
    investments: investments || [],
    movements: movements || [],
  };
}

export async function upsertRemoteInvestment(investment, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'investments',
    payload: toSupabaseInvestmentRow(investment, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteInvestment(
  investmentId,
  session,
  cloudConfig
) {
  await deleteSupabaseRow({
    table: 'investments',
    id: investmentId,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function upsertRemoteInvestmentMovement(
  movement,
  session,
  cloudConfig
) {
  await upsertSupabaseRow({
    table: 'investment_movements',
    payload: toSupabaseMovementRow(movement, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

function toSupabaseInvestmentRow(inv, userId) {
  return {
    id: inv.id,
    user_id: userId,
    name: inv.name,
    ticker: inv.ticker || null,
    asset_class: inv.assetClass,
    institution: inv.institution || null,
    quantity: inv.quantity,
    invested_amount: inv.investedAmount,
    current_value: inv.currentValue,
    liquidity: inv.liquidity,
    maturity_date: inv.maturityDate || null,
    notes: inv.notes || null,
  };
}

function toSupabaseMovementRow(mov, userId) {
  return {
    id: mov.id,
    user_id: userId,
    investment_id: mov.investmentId,
    movement_type: mov.movementType,
    amount: mov.amount,
    occurred_date: mov.occurredDate,
    notes: mov.notes || null,
  };
}
