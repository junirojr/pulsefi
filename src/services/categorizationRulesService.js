import { STORAGE_KEYS } from '../domain/constants';
import {
  normalizeCategorizationRule,
  sortCategorizationRules,
} from '../domain/categorizationRules';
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
  const rows = await fetchSupabaseTable({
    table: 'categorization_rules',
    order: 'priority.asc,created_at.asc',
    normalizer: normalizeCategorizationRule,
    session,
    cloudConfig,
    errorMessage: 'Falha ao carregar regras de categorização da nuvem.',
  });
  if (!rows) return null;
  return sortCategorizationRules(rows);
}

export async function upsertRemoteCategorizationRule(
  rule,
  session,
  cloudConfig
) {
  await upsertSupabaseRow({
    table: 'categorization_rules',
    payload: toSupabaseRuleRow(rule, session?.uid),
    session,
    cloudConfig,
    throwOnError: false,
  });
}

export async function deleteRemoteCategorizationRule(
  ruleId,
  session,
  cloudConfig
) {
  await deleteSupabaseRow({
    table: 'categorization_rules',
    id: ruleId,
    session,
    cloudConfig,
    throwOnError: false,
  });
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
