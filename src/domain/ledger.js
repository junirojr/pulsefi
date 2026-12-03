import { generateClientUuid, filterBillsByMonth, selectSubscriptionsForMonth } from './monthlyCashflow';
import { isValidIsoDate, toIsoDate } from './subscriptions';

const MAX_TRANSACTION_AMOUNT = 100000000;
const VALID_TRANSACTION_TYPES = new Set(['income', 'expense']);

export function normalizeTransaction(rawRecord) {
  const fallbackDate = toIsoDate(new Date());
  const rawDate = rawRecord.occurredDate || rawRecord.occurred_date;
  const rawAccount = rawRecord.accountName ?? rawRecord.account_name ?? '';
  const rawFunding = rawRecord.fundingSource ?? rawRecord.funding_source ?? '';
  const rawBillId = rawRecord.payableBillId ?? rawRecord.payable_bill_id ?? null;
  const rawIncomeId =
    rawRecord.expectedIncomeId ?? rawRecord.expected_income_id ?? null;
  const rawDebtInstallmentId =
    rawRecord.debtInstallmentId ?? rawRecord.debt_installment_id ?? null;
  const rawDebtEntryId =
    rawRecord.debtEntryId ?? rawRecord.debt_entry_id ?? null;
  const rawImportHash =
    rawRecord.importHash ?? rawRecord.import_hash ?? null;

  return {
    id: rawRecord.id || generateClientUuid(),
    type: resolveTransactionType(rawRecord.type),
    description: String(rawRecord.description || '').trim().slice(0, 120),
    amount: sanitizeAmount(rawRecord.amount),
    occurredDate: resolveCivilDate(rawDate, fallbackDate),
    category: resolveCategoryName(rawRecord.category),
    accountName: String(rawAccount || '').trim().slice(0, 80) || 'Conta Principal',
    fundingSource: String(rawFunding || '').trim().slice(0, 60),
    payableBillId: rawBillId,
    expectedIncomeId: rawIncomeId,
    debtInstallmentId: rawDebtInstallmentId,
    debtEntryId: rawDebtEntryId,
    importHash: sanitizeImportHash(rawImportHash),
    notes: String(rawRecord.notes || '').trim().slice(0, 500),
  };
}

export function filterTransactionsByMonth(
  transactions,
  targetMonth,
  { type = 'all', accountName = 'ALL', query = '' } = {}
) {
  const normalizedQuery = String(query || '').toLowerCase().trim();

  return transactions
    .filter((tx) => {
      if (!isValidIsoDate(tx.occurredDate)) return false;
      if (tx.occurredDate.slice(0, 7) !== targetMonth) return false;
      if (type !== 'all' && tx.type !== type) return false;
      if (accountName !== 'ALL' && tx.accountName !== accountName) return false;
      if (!normalizedQuery) return true;

      const haystack = `${tx.description} ${tx.category} ${tx.accountName} ${tx.fundingSource} ${tx.notes}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    })
    .sort((first, second) => {
      const dateDelta = second.occurredDate.localeCompare(first.occurredDate);
      if (dateDelta !== 0) return dateDelta;
      return second.id.localeCompare(first.id);
    });
}

/**
 * Computes retrospective monthly ledger metrics including unlinked totals
 * for the anti-double-counting rule in Projected Surplus.
 */
export function calculateMonthlyLedgerMetrics(transactions, targetMonth) {
  const monthTransactions = filterTransactionsByMonth(transactions, targetMonth);

  let totalIncome = 0;
  let totalExpense = 0;
  let unlinkedIncome = 0;
  let unlinkedExpense = 0;

  const accountMap = new Map();
  const expenseCategoryMap = new Map();

  for (const tx of monthTransactions) {
    const accountKey = tx.accountName || 'Conta Principal';
    const accountEntry = accountMap.get(accountKey) || {
      label: accountKey,
      income: 0,
      expense: 0,
      count: 0,
    };
    accountEntry.count += 1;

    if (tx.type === 'income') {
      totalIncome += tx.amount;
      accountEntry.income += tx.amount;
      if (!tx.expectedIncomeId) {
        unlinkedIncome += tx.amount;
      }
      accountMap.set(accountKey, accountEntry);
      continue;
    }

    totalExpense += tx.amount;
    accountEntry.expense += tx.amount;
    const isLinkedCommitmentExpense = Boolean(
      tx.payableBillId || tx.debtInstallmentId
    );
    if (!isLinkedCommitmentExpense) {
      unlinkedExpense += tx.amount;
    }
    accountMap.set(accountKey, accountEntry);

    const prevCat = expenseCategoryMap.get(tx.category) || 0;
    expenseCategoryMap.set(tx.category, prevCat + tx.amount);
  }

  const byAccount = Array.from(accountMap.values())
    .map((entry) => ({
      ...entry,
      income: roundMoney(entry.income),
      expense: roundMoney(entry.expense),
      net: roundMoney(entry.income - entry.expense),
    }))
    .sort((first, second) => second.expense - first.expense);

  const byCategory = Array.from(expenseCategoryMap.entries())
    .map(([name, amount]) => ({
      name,
      amount: roundMoney(amount),
      percent: computeSafePercent(amount, totalExpense),
    }))
    .sort((first, second) => second.amount - first.amount);

  return {
    count: monthTransactions.length,
    totalIncome: roundMoney(totalIncome),
    totalExpense: roundMoney(totalExpense),
    netBalance: roundMoney(totalIncome - totalExpense),
    unlinkedIncome: roundMoney(unlinkedIncome),
    unlinkedExpense: roundMoney(unlinkedExpense),
    byAccount,
    byCategory,
  };
}

/**
 * Planned vs. Actual expense comparison by category for a given month.
 * Planned = active subscriptions due in month + payable bills in month.
 * Actual = realized expense transactions in month.
 */
export function calculatePlannedVsActualByCategory({
  subscriptions,
  payableBills,
  transactions,
  targetMonth,
  usdRate,
}) {
  const categoryTotals = new Map();

  const ensureCategory = (categoryName) => {
    const existing = categoryTotals.get(categoryName);
    if (existing) return existing;
    const created = { category: categoryName, planned: 0, actual: 0 };
    categoryTotals.set(categoryName, created);
    return created;
  };

  const monthSubs = selectSubscriptionsForMonth(subscriptions, targetMonth, usdRate);
  for (const sub of monthSubs) {
    ensureCategory(sub.category).planned += sub.brlCharge;
  }

  const monthBills = filterBillsByMonth(payableBills, targetMonth);
  for (const bill of monthBills) {
    ensureCategory(bill.category).planned += bill.amount;
  }

  const monthExpenses = filterTransactionsByMonth(transactions, targetMonth, {
    type: 'expense',
  });
  for (const tx of monthExpenses) {
    ensureCategory(tx.category).actual += tx.amount;
  }

  return Array.from(categoryTotals.values())
    .map((entry) => ({
      category: entry.category,
      planned: roundMoney(entry.planned),
      actual: roundMoney(entry.actual),
      variance: roundMoney(entry.actual - entry.planned),
      percentUsed: computeSafePercent(entry.actual, entry.planned),
    }))
    .sort(
      (first, second) =>
        Math.max(second.planned, second.actual) -
        Math.max(first.planned, first.actual)
    );
}

function resolveTransactionType(rawType) {
  if (VALID_TRANSACTION_TYPES.has(rawType)) return rawType;
  return 'expense';
}

function sanitizeAmount(rawAmount) {
  const parsed = Number(rawAmount);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (parsed > MAX_TRANSACTION_AMOUNT) return MAX_TRANSACTION_AMOUNT;
  return roundMoney(parsed);
}

function resolveCivilDate(candidateDate, fallbackDate) {
  if (isValidIsoDate(candidateDate)) return candidateDate;
  return fallbackDate;
}

function resolveCategoryName(rawCategory) {
  if (typeof rawCategory !== 'string') return 'Outros';
  const trimmed = rawCategory.trim().slice(0, 60);
  if (!trimmed) return 'Outros';
  return trimmed;
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function computeSafePercent(part, total) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function sanitizeImportHash(rawHash) {
  if (typeof rawHash !== 'string') return null;
  const trimmed = rawHash.trim().slice(0, 128);
  if (!trimmed) return null;
  return trimmed;
}
