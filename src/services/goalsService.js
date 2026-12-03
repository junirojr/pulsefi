import { STORAGE_KEYS } from '../domain/constants';
import { normalizeSavingsGoal } from '../domain/savingsGoals';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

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
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const response = await fetch(
    `${baseUrl}/rest/v1/savings_goals?user_id=eq.${uidFilter}&select=*&order=created_at.asc`,
    { headers }
  );

  if (!response.ok) {
    throw new Error('Falha ao carregar metas da nuvem.');
  }

  const rawRows = await response.json();
  if (!Array.isArray(rawRows)) return [];
  return rawRows.map(normalizeSavingsGoal);
}

export async function upsertRemoteGoal(goal, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  await fetch(`${baseUrl}/rest/v1/savings_goals`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseGoalRow(goal, session.uid)),
  });
}

export async function deleteRemoteGoal(goalId, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(goalId);
  const uidFilter = encodeURIComponent(session.uid);

  await fetch(
    `${baseUrl}/rest/v1/savings_goals?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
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
