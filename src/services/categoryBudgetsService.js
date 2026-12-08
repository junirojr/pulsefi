import { STORAGE_KEYS } from '../domain/constants';
import { normalizeCategoryBudget } from '../domain/categoryBudgets';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 8 category_budgets table.
 */

export function loadLocalCategoryBudgets() {
  const stored = readStorageJSON(STORAGE_KEYS.CATEGORY_BUDGETS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeCategoryBudget);
}

export function saveLocalCategoryBudgets(budgets) {
  writeStorageJSON(STORAGE_KEYS.CATEGORY_BUDGETS, budgets);
}

export function clearLocalCategoryBudgets() {
  removeStorageKey(STORAGE_KEYS.CATEGORY_BUDGETS);
}

export async function fetchRemoteCategoryBudgets(session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const response = await fetch(
    `${baseUrl}/rest/v1/category_budgets?user_id=eq.${uidFilter}&select=*&order=category.asc`,
    { headers }
  );

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error('Falha ao carregar limites por categoria da nuvem.');
  }

  const raw = await response.json();
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeCategoryBudget);
}

export async function upsertRemoteCategoryBudget(budget, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    Prefer: 'resolution=merge-duplicates',
  };

  const response = await fetch(`${baseUrl}/rest/v1/category_budgets`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      id: budget.id,
      user_id: session.uid,
      category: budget.category,
      monthly_limit: budget.monthlyLimit,
      updated_at: new Date().toISOString(),
    }),
  });

  if (response.status === 404) return;
  if (!response.ok) {
    throw new Error('Falha ao salvar limite de categoria na nuvem.');
  }
}

export async function deleteRemoteCategoryBudget(budgetId, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(budgetId);
  const uidFilter = encodeURIComponent(session.uid);

  const response = await fetch(
    `${baseUrl}/rest/v1/category_budgets?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
    { method: 'DELETE', headers }
  );

  if (response.status === 404) return;
  if (!response.ok) {
    throw new Error('Falha ao remover limite de categoria da nuvem.');
  }
}

function buildSupabaseHeaders(session, cloudConfig) {
  return {
    apikey: cloudConfig.supabaseAnonKey,
    Authorization: `Bearer ${session.accessToken}`,
    'Content-Type': 'application/json',
  };
}

function trimTrailingSlashes(url) {
  return String(url || '').replace(/\/+$/, '');
}
