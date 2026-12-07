/**
 * Pure domain logic for Wave 5 automatic categorization rules.
 * Free of React and browser API dependencies.
 */

export const MATCH_TYPES = [
  { id: 'contains', label: 'Contém' },
  { id: 'starts_with', label: 'Começa com' },
  { id: 'exact', label: 'Igual a' },
];

const VALID_MATCH_TYPES = new Set(['contains', 'starts_with', 'exact']);

/**
 * Normalizes a categorization rule from localStorage, UI drafts, or Supabase rows.
 */
export function normalizeCategorizationRule(rawRule) {
  const rawMatchType = rawRule?.matchType || rawRule?.match_type || 'contains';
  const matchType = resolveValidMatchType(rawMatchType);
  const rawPriority = Number(rawRule?.priority);
  const priority = resolveValidPriority(rawPriority);
  const rawIsActive = resolveRawIsActive(rawRule);

  return {
    id: String(rawRule?.id || ''),
    pattern: String(rawRule?.pattern || '').trim().slice(0, 120),
    matchType,
    category:
      String(rawRule?.category || '').trim().slice(0, 80) || 'Outros',
    priority,
    isActive: rawIsActive !== false,
    createdAt: String(rawRule?.createdAt || rawRule?.created_at || ''),
  };
}

/**
 * Sorts categorization rules by priority ascending (1 runs before 100).
 */
export function sortCategorizationRules(rules = []) {
  if (!Array.isArray(rules)) return [];

  return [...rules].sort((ruleA, ruleB) => {
    const priorityDiff = (ruleA.priority || 100) - (ruleB.priority || 100);
    if (priorityDiff !== 0) return priorityDiff;

    const createdCompare = String(ruleA.createdAt || '').localeCompare(
      String(ruleB.createdAt || '')
    );
    if (createdCompare !== 0) return createdCompare;

    return String(ruleA.pattern || '').localeCompare(
      String(ruleB.pattern || ''),
      'pt-BR'
    );
  });
}

/**
 * Checks whether an active rule matches a transaction description (accent-insensitive).
 */
export function doesRuleMatchDescription(rule, description) {
  if (!rule || !rule.isActive) return false;

  const normalizedPattern = normalizeMatchText(rule.pattern);
  const normalizedDesc = normalizeMatchText(description);
  if (!normalizedPattern || !normalizedDesc) return false;

  if (rule.matchType === 'exact') {
    return normalizedDesc === normalizedPattern;
  }
  if (rule.matchType === 'starts_with') {
    return normalizedDesc.startsWith(normalizedPattern);
  }
  return normalizedDesc.includes(normalizedPattern);
}

/**
 * Returns the category of the highest-priority active matching rule, or fallbackCategory.
 */
export function applyCategorizationRules(
  description,
  rules = [],
  fallbackCategory = 'Outros'
) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return fallbackCategory;
  }

  const orderedRules = sortCategorizationRules(rules);
  for (const rule of orderedRules) {
    if (doesRuleMatchDescription(rule, description)) {
      return rule.category || fallbackCategory;
    }
  }

  return fallbackCategory;
}

/**
 * Finds uncategorized ("Outros" or empty) transactions that match active rules.
 */
export function findRuleRecategorizations(transactions = [], rules = []) {
  if (!Array.isArray(transactions) || !Array.isArray(rules) || rules.length === 0) {
    return [];
  }

  const orderedRules = sortCategorizationRules(rules);
  const updates = [];

  for (const tx of transactions) {
    const currentCategory = String(tx?.category || '').trim();
    if (currentCategory && currentCategory !== 'Outros') continue;

    const matchedCategory = applyCategorizationRules(
      tx?.description,
      orderedRules,
      ''
    );
    if (!matchedCategory || matchedCategory === currentCategory) continue;

    updates.push({
      id: tx.id,
      category: matchedCategory,
    });
  }

  return updates;
}

function normalizeMatchText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function resolveValidMatchType(rawMatchType) {
  if (VALID_MATCH_TYPES.has(rawMatchType)) return rawMatchType;
  return 'contains';
}

function resolveValidPriority(rawPriority) {
  if (!Number.isFinite(rawPriority)) return 100;
  const rounded = Math.round(rawPriority);
  if (rounded < 1) return 1;
  if (rounded > 10000) return 10000;
  return rounded;
}

function resolveRawIsActive(rawRule) {
  if (rawRule?.isActive !== undefined) return rawRule.isActive;
  return rawRule?.is_active;
}
