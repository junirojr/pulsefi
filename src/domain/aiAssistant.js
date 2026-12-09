import { applyCategorizationRules } from './categorizationRules';
import { AI_MAX_BATCH_SIZE } from './constants';
import { calculateFormalDebtProgress } from './debts';
import { calculatePortfolioSummary } from './investments';
import { calculateMonthlyLedgerMetrics } from './ledger';
import { calculateGoalsSummary } from './savingsGoals';
import { enrichStatementDescription } from './statementIntelligence';
import { calculateFinancialMetrics } from './subscriptions';

/**
 * Masks CPF, CNPJ, long card/account numbers, and email addresses before sending text to AI.
 */
export function sanitizeTextForAi(rawText) {
  const base = String(rawText || '').trim();
  if (!base) return '';

  return base
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[PROTEGIDO]')
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[PROTEGIDO]')
    .replace(/\b\d{13,19}\b/g, '[PROTEGIDO]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[PROTEGIDO]');
}

/**
 * Normalizes a transaction description into an accent-free lowercase cache key.
 */
export function normalizeAiCacheKey(description) {
  return String(description || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Plans hybrid categorization in 4 tiers:
 * 1. User rules ($0) -> 2. Built-in statement intelligence ($0) ->
 * 3. Local AI cache ($0) -> 4. Unique unresolved descriptions batched for AI.
 */
export function planHybridCategorization(
  transactions = [],
  rules = [],
  categoryCache = {},
  maxBatchSize = AI_MAX_BATCH_SIZE
) {
  const safeTransactions = resolveArray(transactions);
  const safeRules = resolveArray(rules);
  const safeCache = resolvePlainObject(categoryCache);
  const resolvedLocally = [];
  const pendingTransactions = [];
  const uniqueDescriptionsMap = new Map();

  let totalUncategorized = 0;

  for (const tx of safeTransactions) {
    if (!isUncategorizedTransaction(tx)) continue;
    totalUncategorized += 1;

    const localResolution = resolveLocalCategory(tx.description, safeRules, safeCache);
    if (localResolution) {
      resolvedLocally.push({
        id: tx.id,
        description: tx.description,
        category: localResolution.category,
        source: localResolution.source,
      });
      continue;
    }

    pendingTransactions.push(tx);
    const cacheKey = normalizeAiCacheKey(tx.description);
    if (!cacheKey || uniqueDescriptionsMap.has(cacheKey)) continue;
    if (uniqueDescriptionsMap.size >= maxBatchSize) continue;

    uniqueDescriptionsMap.set(cacheKey, sanitizeTextForAi(tx.description).slice(0, 120));
  }

  return {
    totalUncategorized,
    resolvedLocally,
    pendingTransactions,
    pendingDescriptions: Array.from(uniqueDescriptionsMap.values()).filter(Boolean),
  };
}

/**
 * Merges AI batch mappings against pending transactions and extracts auto-learnable rules.
 */
export function mergeAiCategorizationResults({
  pendingTransactions = [],
  aiMappings = [],
  validCategories = [],
}) {
  const safePending = resolveArray(pendingTransactions);
  const safeMappings = resolveArray(aiMappings);
  const allowedSet = buildAllowedCategorySet(validCategories);

  const mappingByKey = new Map();
  for (const item of safeMappings) {
    const key = normalizeAiCacheKey(item?.description);
    const category = String(item?.category || '').trim();
    if (!key || !category || category === 'Outros') continue;
    if (!allowedSet.has(category)) continue;

    mappingByKey.set(key, {
      category,
      suggestedPattern: normalizeRulePattern(item?.suggestedPattern),
    });
  }

  const updates = [];
  const newCacheEntries = {};
  const rulesByPattern = new Map();

  for (const tx of safePending) {
    const key = normalizeAiCacheKey(tx?.description);
    const match = mappingByKey.get(key);
    if (!match) continue;

    updates.push({
      id: tx.id,
      description: tx.description,
      category: match.category,
      source: 'ai',
    });
    newCacheEntries[key] = match.category;

    if (match.suggestedPattern && !rulesByPattern.has(match.suggestedPattern)) {
      rulesByPattern.set(match.suggestedPattern, {
        pattern: match.suggestedPattern,
        matchType: 'contains',
        category: match.category,
        priority: 100,
        isActive: true,
      });
    }
  }

  return {
    updates,
    newCacheEntries,
    suggestedRules: Array.from(rulesByPattern.values()),
  };
}

/**
 * Builds a compact, PII-free numeric financial snapshot for AI Q&A.
 */
export function buildCompactFinancialContext({
  selectedMonth,
  transactions = [],
  subscriptions = [],
  payableBills = [],
  expectedIncomes = [],
  debtInstallments = [],
  savingsGoals = [],
  investments = [],
  usdRate = 5.8,
}) {
  const ledgerMetrics = calculateMonthlyLedgerMetrics(transactions, selectedMonth);
  const subMetrics = calculateFinancialMetrics(subscriptions, usdRate);
  const goalsSummary = calculateGoalsSummary(resolveArray(savingsGoals), 0);
  const portfolioSummary = calculatePortfolioSummary({
    investments: resolveArray(investments),
    movements: [],
    selectedMonth,
  });
  const debtProgress = calculateFormalDebtProgress(resolveArray(debtInstallments));

  const monthPendingBills = sumMonthPendingBills(payableBills, selectedMonth);
  const monthExpectedIncomes = sumMonthExpectedIncomes(expectedIncomes, selectedMonth);

  return {
    selectedMonth: String(selectedMonth || ''),
    ledger: {
      transactionCount: ledgerMetrics.count,
      totalIncome: ledgerMetrics.totalIncome,
      totalExpense: ledgerMetrics.totalExpense,
      netBalance: ledgerMetrics.netBalance,
      topCategories: ledgerMetrics.byCategory.slice(0, 6),
    },
    subscriptions: {
      activeCount: subMetrics.count,
      monthlyTotalBRL: roundMoney(subMetrics.monthlyTotal),
      annualTotalBRL: roundMoney(subMetrics.annualTotal),
    },
    cashflow: {
      expectedIncomesTotal: monthExpectedIncomes,
      pendingBillsTotal: monthPendingBills,
    },
    debts: {
      remainingAmount: debtProgress.remainingAmount,
      pendingInstallmentsCount: debtProgress.pendingCount,
    },
    goals: {
      count: goalsSummary.count,
      totalSaved: goalsSummary.totalSaved,
      totalTarget: goalsSummary.totalTarget,
      overallProgressPercent: goalsSummary.overallProgressPercent,
    },
    investments: {
      totalCurrentValue: portfolioSummary.totalCurrentValue,
      totalInvested: portfolioSummary.totalInvested,
    },
  };
}

/**
 * Normalizes AI receipt extraction into a validated ledger transaction draft.
 */
export function normalizeReceiptExtraction(
  rawData,
  validCategories = [],
  fallbackDateIso = new Date().toISOString().slice(0, 10)
) {
  if (!rawData || typeof rawData !== 'object') return null;

  const amount = roundMoney(Number(rawData.amount));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const description = sanitizeTextForAi(rawData.description).slice(0, 100);
  if (!description) return null;

  const allowedSet = buildAllowedCategorySet(validCategories);
  const rawCategory = String(rawData.category || '').trim();
  const category = resolveValidatedCategory(rawCategory, allowedSet);
  const occurredDate = resolveValidIsoDate(rawData.occurredDate, fallbackDateIso);
  const type = resolveReceiptType(rawData.type);

  return {
    type,
    description,
    amount,
    occurredDate,
    category,
    accountName: 'Conta Principal',
    notes: 'Lançado via leitura de recibo (IA)',
  };
}

function resolveLocalCategory(description, rules, categoryCache) {
  const ruleCategory = applyCategorizationRules(description, rules, '');
  if (ruleCategory && ruleCategory !== 'Outros') {
    return { category: ruleCategory, source: 'rule' };
  }

  const enriched = enrichStatementDescription(description, 'Outros').suggestedCategory;
  if (enriched && enriched !== 'Outros') {
    return { category: enriched, source: 'heuristic' };
  }

  const cacheKey = normalizeAiCacheKey(description);
  const cachedCategory = categoryCache[cacheKey];
  if (cachedCategory && cachedCategory !== 'Outros') {
    return { category: cachedCategory, source: 'cache' };
  }

  return null;
}

function isUncategorizedTransaction(tx) {
  if (!tx || !tx.id) return false;
  const current = String(tx.category || '').trim();
  if (!current || current === 'Outros') return true;
  return false;
}

function buildAllowedCategorySet(validCategories) {
  const result = new Set();
  for (const item of resolveArray(validCategories)) {
    if (typeof item === 'string' && item.trim()) {
      result.add(item.trim());
      continue;
    }
    if (item && typeof item.id === 'string' && item.id.trim()) {
      result.add(item.id.trim());
    }
  }
  result.add('Outros');
  return result;
}

function resolveValidatedCategory(rawCategory, allowedSet) {
  if (rawCategory && allowedSet.has(rawCategory)) return rawCategory;
  return 'Outros';
}

function resolveValidIsoDate(rawDate, fallbackDateIso) {
  const candidate = String(rawDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return candidate;
  return fallbackDateIso;
}

function resolveReceiptType(rawType) {
  if (rawType === 'income') return 'income';
  return 'expense';
}

function normalizeRulePattern(rawPattern) {
  const cleaned = String(rawPattern || '').trim().toLowerCase().slice(0, 60);
  if (cleaned.length < 3) return '';
  return cleaned;
}

function sumMonthPendingBills(payableBills, selectedMonth) {
  let total = 0;
  for (const bill of resolveArray(payableBills)) {
    if (String(bill?.dueDate || '').slice(0, 7) !== selectedMonth) continue;
    if (bill?.status === 'paid') continue;
    total += Number(bill?.amount) || 0;
  }
  return roundMoney(total);
}

function sumMonthExpectedIncomes(expectedIncomes, selectedMonth) {
  let total = 0;
  for (const income of resolveArray(expectedIncomes)) {
    if (String(income?.expectedDate || '').slice(0, 7) !== selectedMonth) continue;
    total += Number(income?.amount) || 0;
  }
  return roundMoney(total);
}

function resolveArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}

function resolvePlainObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  return {};
}

function roundMoney(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}
