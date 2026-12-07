import { parseMonthKey } from './monthlyCashflow';
import { cleanBankDescription } from './statementIntelligence';

/**
 * Pure domain logic for Wave 5 smart recurrence detection from Ledger transactions.
 * Detects repeated monthly expenses/incomes without duplicating existing bills/incomes.
 */
export function detectRecurringSuggestions({
  transactions = [],
  payableBills = [],
  expectedIncomes = [],
  dismissedIds = [],
  selectedMonth,
}) {
  if (!Array.isArray(transactions) || transactions.length < 2) {
    return [];
  }

  const dismissedSet = buildDismissedSet(dismissedIds);
  const existingExpenseNames = buildExistingNameSet(payableBills);
  const existingIncomeNames = buildExistingNameSet(expectedIncomes);
  const groups = groupUnlinkedTransactions(transactions);
  const suggestions = [];

  for (const group of groups.values()) {
    if (group.items.length < 2) continue;

    const existingSet = resolveExistingSet(
      group.type,
      existingExpenseNames,
      existingIncomeNames
    );
    if (existingSet.has(group.normalizedDescription)) continue;

    const distinctMonths = extractSortedDistinctMonths(group.items);
    if (distinctMonths.length < 2) continue;
    if (!hasMonthlyInterval(distinctMonths)) continue;

    const amounts = group.items.map((item) => Number(item.amount || 0));
    if (!areAmountsConsistent(amounts)) continue;

    const latestItem = findLatestTransaction(group.items);
    const averageAmount = roundMoney(
      amounts.reduce((sum, val) => sum + val, 0) / amounts.length
    );

    const suggestionId = `rec_${group.type}_${group.normalizedDescription}`;
    if (dismissedSet.has(suggestionId)) continue;

    suggestions.push({
      id: suggestionId,
      type: group.type,
      description: cleanBankDescription(latestItem.description) || latestItem.description,
      normalizedKey: group.normalizedDescription,
      suggestedAmount: averageAmount,
      suggestedCategory: latestItem.category || 'Outros',
      suggestedAccountName: latestItem.accountName || 'Conta Principal',
      dueDate: buildTargetMonthDate(selectedMonth, latestItem.occurredDate),
      occurrencesCount: group.items.length,
      distinctMonthsCount: distinctMonths.length,
      lastOccurredDate: latestItem.occurredDate,
    });
  }

  return suggestions.sort((a, b) =>
    a.description.localeCompare(b.description, 'pt-BR')
  );
}

function groupUnlinkedTransactions(transactions) {
  const groups = new Map();

  for (const tx of transactions) {
    if (!tx || !tx.occurredDate || !tx.description) continue;
    if (
      tx.payableBillId ||
      tx.expectedIncomeId ||
      tx.debtInstallmentId ||
      tx.debtEntryId
    ) {
      continue;
    }

    const type = resolveTransactionType(tx.type);
    const cleanedDesc = cleanBankDescription(tx.description) || tx.description;
    const normalizedDescription = normalizeText(cleanedDesc);
    if (!normalizedDescription) continue;

    const key = `${type}|${normalizedDescription}`;
    if (!groups.has(key)) {
      groups.set(key, {
        type,
        normalizedDescription,
        items: [],
      });
    }
    groups.get(key).items.push(tx);
  }

  return groups;
}

function buildExistingNameSet(records) {
  const names = new Set();
  if (!Array.isArray(records)) return names;

  for (const record of records) {
    const label = normalizeText(record?.name || record?.description || '');
    if (label) names.add(label);
  }
  return names;
}

function resolveExistingSet(type, expenseSet, incomeSet) {
  if (type === 'income') return incomeSet;
  return expenseSet;
}

function extractSortedDistinctMonths(items) {
  const months = new Set();
  for (const item of items) {
    const monthKey = String(item.occurredDate || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(monthKey)) {
      months.add(monthKey);
    }
  }
  return Array.from(months).sort();
}

function hasMonthlyInterval(sortedMonths) {
  for (let i = 1; i < sortedMonths.length; i += 1) {
    const prev = toMonthSerial(sortedMonths[i - 1]);
    const curr = toMonthSerial(sortedMonths[i]);
    const diff = curr - prev;
    if (diff >= 1 && diff <= 2) {
      return true;
    }
  }
  return false;
}

function toMonthSerial(monthKey) {
  const [year, month] = parseMonthKey(monthKey);
  return year * 12 + (month - 1);
}

function areAmountsConsistent(amounts) {
  const positiveAmounts = amounts.filter((val) => val > 0);
  if (positiveAmounts.length < 2) return false;

  const min = Math.min(...positiveAmounts);
  const max = Math.max(...positiveAmounts);
  if (min <= 0) return false;
  return max <= min * 1.25;
}

function findLatestTransaction(items) {
  let latest = items[0];
  for (const item of items) {
    if (String(item.occurredDate) > String(latest.occurredDate)) {
      latest = item;
    }
  }
  return latest;
}

function buildTargetMonthDate(selectedMonth, referenceIsoDate) {
  const [year, month] = parseMonthKey(selectedMonth);
  const rawDay = Number(String(referenceIsoDate || '').slice(8, 10)) || 10;
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const clampedDay = Math.min(Math.max(1, rawDay), maxDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function resolveTransactionType(rawType) {
  if (rawType === 'income') return 'income';
  return 'expense';
}

function buildDismissedSet(dismissedIds) {
  if (dismissedIds instanceof Set) return dismissedIds;
  if (Array.isArray(dismissedIds)) return new Set(dismissedIds);
  return new Set();
}
