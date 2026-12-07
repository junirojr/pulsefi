import { STORAGE_KEYS } from '../domain/constants';
import {
  DEFAULT_ALLOCATION_TARGETS,
  normalizeInvestment,
  normalizeInvestmentMovement,
} from '../domain/investments';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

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
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const [invRes, movRes] = await Promise.all([
    fetch(
      `${baseUrl}/rest/v1/investments?user_id=eq.${uidFilter}&select=*&order=created_at.asc`,
      { headers }
    ),
    fetch(
      `${baseUrl}/rest/v1/investment_movements?user_id=eq.${uidFilter}&select=*&order=occurred_date.desc`,
      { headers }
    ),
  ]);

  if (!invRes.ok || !movRes.ok) {
    throw new Error('Falha ao carregar investimentos da nuvem.');
  }

  const [rawInv, rawMov] = await Promise.all([invRes.json(), movRes.json()]);
  return {
    investments: mapIfArray(rawInv, normalizeInvestment),
    movements: mapIfArray(rawMov, normalizeInvestmentMovement),
  };
}

export async function upsertRemoteInvestment(investment, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  await fetch(`${baseUrl}/rest/v1/investments`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseInvestmentRow(investment, session.uid)),
  });
}

export async function deleteRemoteInvestment(
  investmentId,
  session,
  cloudConfig
) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(investmentId);
  const uidFilter = encodeURIComponent(session.uid);

  await fetch(
    `${baseUrl}/rest/v1/investments?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
    { method: 'DELETE', headers }
  );
}

export async function upsertRemoteInvestmentMovement(
  movement,
  session,
  cloudConfig
) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  await fetch(`${baseUrl}/rest/v1/investment_movements`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseMovementRow(movement, session.uid)),
  });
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

function mapIfArray(rawList, mapper) {
  if (!Array.isArray(rawList)) return [];
  return rawList.map(mapper);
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
