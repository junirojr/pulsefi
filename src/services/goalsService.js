import { STORAGE_KEYS } from '../domain/constants';
import { normalizeSavingsGoal } from '../domain/savingsGoals';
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
 * Hybrid localStorage + Supabase REST persistence for Wave 4 public.savings_goals.
 */

export function loadLocalGoals() {
  const stored = readStorageJSON(STORAGE_KEYS.SAVINGS_GOALS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeSavingsGoal);
}

export function saveLocalGoals(goals) {
  writeStorageJSON(STORAGE_KEYS.SAVINGS_GOALS, goals);
}

export function clearLocalGoals() {
  removeStorageKey(STORAGE_KEYS.SAVINGS_GOALS);
}

export async function fetchRemoteGoals(session, cloudConfig) {
  return fetchSupabaseTable({
    table: 'savings_goals',
    order: 'created_at.asc',
    normalizer: normalizeSavingsGoal,
    session,
    cloudConfig,
    errorMessage: 'Falha ao carregar metas da nuvem.',
  });
}

export async function upsertRemoteGoal(goal, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'savings_goals',
    payload: toSupabaseGoalRow(goal, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteGoal(goalId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'savings_goals',
    id: goalId,
    session,
    cloudConfig,
    throwOnError: false,
  });
}

function toSupabaseGoalRow(goal, userId) {
  return {
    id: goal.id,
    user_id: userId,
    name: goal.name,
    kind: goal.kind,
    target_amount: goal.targetAmount,
    current_amount: goal.currentAmount,
    monthly_contribution: goal.monthlyContribution,
    target_date: goal.targetDate || null,
    notes: goal.notes || null,
  };
}
