import { STORAGE_KEYS } from '../domain/constants';
import {
  normalizeCategorizationRule,
  sortCategorizationRules,
} from '../domain/categorizationRules';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 5 public.categorization_rules.
 */

export function loadLocalCategorizationRules() {
  const stored = readStorageJSON(STORAGE_KEYS.CATEGORIZATION_RULES, []);
  if (!Array.isArray(stored)) return [];
  return sortCategorizationRules(stored.map(normalizeCategorizationRule));
}

export function saveLocalCategorizationRules(rules) {
  writeStorageJSON(STORAGE_KEYS.CATEGORIZATION_RULES, rules);
}

export function clearLocalCategorizationRules() {
  removeStorageKey(STORAGE_KEYS.CATEGORIZATION_RULES);
}

export async function fetchRemoteCategorizationRules(session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const response = await fetch(
    `${baseUrl}/rest/v1/categorization_rules?user_id=eq.${uidFilter}&select=*&order=priority.asc,created_at.asc`,
    { headers }
  );

  if (!response.ok) {
    throw new Error('Falha ao carregar regras de categorização da nuvem.');
  }

  const rawRows = await response.json();
  if (!Array.isArray(rawRows)) return [];
  return sortCategorizationRules(rawRows.map(normalizeCategorizationRule));
}

export async function upsertRemoteCategorizationRule(
  rule,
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

  await fetch(`${baseUrl}/rest/v1/categorization_rules`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseRuleRow(rule, session.uid)),
  });
}

export async function deleteRemoteCategorizationRule(
  ruleId,
  session,
  cloudConfig
) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(ruleId);
  const uidFilter = encodeURIComponent(session.uid);

  await fetch(
    `${baseUrl}/rest/v1/categorization_rules?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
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

function toSupabaseRuleRow(rule, userId) {
  return {
    id: rule.id,
    user_id: userId,
    pattern: rule.pattern,
    match_type: rule.matchType,
    category: rule.category,
    priority: rule.priority,
    is_active: rule.isActive,
  };
}
