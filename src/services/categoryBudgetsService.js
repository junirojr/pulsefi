// @ts-check

import { STORAGE_KEYS } from '../domain/constants';
import { normalizeCategoryBudget } from '../domain/categoryBudgets';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';
import {
  deleteSupabaseRow,
  fetchSupabaseTable,
  upsertSupabaseRow,
} from './supabaseRestClient';

/**
 * @typedef {import('./supabaseRestClient').SupabaseSession} SupabaseSession
 * @typedef {import('./supabaseRestClient').SupabaseCloudConfig} SupabaseCloudConfig
 */

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 8 category_budgets table.
 */

export function loadLocalCategoryBudgets() {
  const stored = readStorageJSON(STORAGE_KEYS.CATEGORY_BUDGETS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeCategoryBudget);
}

/**
 * @param {any[]} budgets
 */
export function saveLocalCategoryBudgets(budgets) {
  writeStorageJSON(STORAGE_KEYS.CATEGORY_BUDGETS, budgets);
}

export function clearLocalCategoryBudgets() {
  removeStorageKey(STORAGE_KEYS.CATEGORY_BUDGETS);
}

/**
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function fetchRemoteCategoryBudgets(session, cloudConfig) {
  return fetchSupabaseTable({
    table: 'category_budgets',
    order: 'category.asc',
    normalizer: normalizeCategoryBudget,
    session,
    cloudConfig,
    allowNotFound: true,
    errorMessage: 'Falha ao carregar limites por categoria da nuvem.',
  });
}

/**
 * @param {any} budget
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function upsertRemoteCategoryBudget(budget, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'category_budgets',
    payload: {
      id: budget.id,
      user_id: session?.uid,
      category: budget.category,
      monthly_limit: budget.monthlyLimit,
      updated_at: new Date().toISOString(),
    },
    session,
    cloudConfig,
    allowNotFound: true,
    errorMessage: 'Falha ao salvar limite de categoria na nuvem.',
  });
}

/**
 * @param {string} budgetId
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function deleteRemoteCategoryBudget(budgetId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'category_budgets',
    id: budgetId,
    session,
    cloudConfig,
    allowNotFound: true,
    errorMessage: 'Falha ao remover limite de categoria da nuvem.',
  });
}
