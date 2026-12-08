import { parseMonthKey } from './monthlyCashflow';

/**
 * Pure domain calculations for Wave 7 Consolidated Dashboard:
 * - 5 Executive KPIs (Net Worth, Income Commitment %, Runway, Savings Rate %, Next Debt Relief)
 * - 12-Month Consolidated Cashflow (Subscriptions + Recurring Bills + Debt Installments)
 * - 6-Month Real Ledger Evolution (Income vs Expense vs Net)
 * - Real Ledger Category Distribution for Donut toggle
 */

const SHORT_MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

const CATEGORY_COLORS = [
  '#10b981',
  '#6366f1',
  '#f59e0b',
  '#06b6d4',
  '#ec4899',
  '#a855f7',
  '#f43f5e',
  '#84cc16',
  '#38bdf8',
  '#94a3b8',
];

export function calculateConsolidatedKpis({
  surplusSummary,
  portfolioSummary,
  goalsSummary,
  counterpartyBalances,
  debts = [],
  debtInstallments = [],
  investments = [],
  ledgerMetrics,
  bankCashBalance = 0,
  liquidBankCash = 0,
}) {
  const totalInvestments = sanitizeNonNegative(
    portfolioSummary?.totalCurrentValue
  );
  const totalGoalsSaved = sanitizeNonNegative(goalsSummary?.totalSaved);
  const totalDebtOwe = sanitizeNonNegative(
    counterpartyBalances?.overall?.totalOwe
  );
  const safeBankCash = Number(bankCashBalance) || 0;
  const netWorth = roundMoney(
    safeBankCash + totalInvestments + totalGoalsSaved - totalDebtOwe
  );

  const expectedIncome = sanitizeNonNegative(
    surplusSummary?.totalExpectedIncome
  );
  const monthlyFixedCosts = roundMoney(
    sanitizeNonNegative(surplusSummary?.totalActiveSubscriptions) +
      sanitizeNonNegative(surplusSummary?.totalPayableBills) +
      sanitizeNonNegative(surplusSummary?.totalDebtInstallments)
  );

  const commitmentPct = computeRatioPct(monthlyFixedCosts, expectedIncome);
  const commitmentTone = resolveCommitmentTone(commitmentPct, expectedIncome);

  const liquidReserves = roundMoney(
    computeLiquidReserves(goalsSummary, investments) +
      sanitizeNonNegative(liquidBankCash)
  );
  const runwayMonths = computeRunwayMonths(liquidReserves, monthlyFixedCosts);

  const monthDeposits = sanitizeNonNegative(portfolioSummary?.monthDeposits);
  const goalsMonthlyPlanned = sanitizeNonNegative(
    goalsSummary?.totalMonthlyPlanned
  );
  const totalMonthlySavings = roundMoney(monthDeposits + goalsMonthlyPlanned);
  const effectiveIncome = resolveEffectiveIncome(
    ledgerMetrics?.totalIncome,
    expectedIncome
  );
  const savingsRatePct = computeRatioPct(totalMonthlySavings, effectiveIncome);

  const debtRelief = computeNextDebtRelief(debts, debtInstallments);

  return {
    netWorth,
    totalAssets: roundMoney(totalInvestments + totalGoalsSaved),
    totalDebtOwe,
    monthlyFixedCosts,
    commitmentPct,
    commitmentTone,
    liquidReserves,
    runwayMonths,
    totalMonthlySavings,
    savingsRatePct,
    debtRelief,
  };
}

/**
 * Enhances the 12-month subscription projection with recurring payable bills and
 * actual scheduled debt installments per month.
 */
export function buildConsolidated12MonthCashflow({
  subscriptionProjection = [],
  payableBills = [],
  debtInstallments = [],
  debts = [],
}) {
  const safeProjection = resolveArray(subscriptionProjection);
  const oweDebtIds = new Set(
    resolveArray(debts)
      .filter((d) => d?.direction === 'owe')
      .map((d) => d.id)
  );

  const recurringBillsMonthlyBase = computeRecurringBillsBase(payableBills);

  const installmentsByMonth = new Map();
  for (const inst of resolveArray(debtInstallments)) {
    if (!inst || !inst.dueDate) continue;
    if (oweDebtIds.size > 0 && !oweDebtIds.has(inst.debtId)) continue;
    const monthKey = String(inst.dueDate).slice(0, 7);
    const prev = installmentsByMonth.get(monthKey) || 0;
    installmentsByMonth.set(
      monthKey,
      roundMoney(prev + sanitizeNonNegative(inst.amount))
    );
  }

  return safeProjection.map((entry) => {
    const monthKey = entry.key || entry.monthKey || '';
    const subscriptionsTotal = roundMoney(
      sanitizeNonNegative(entry.monthlyRecurring ?? entry.monthly) +
        sanitizeNonNegative(entry.annualRenewals ?? entry.annual)
    );
    const debtInstallmentsTotal = roundMoney(
      installmentsByMonth.get(monthKey) || 0
    );
    const recurringBillsTotal = roundMoney(recurringBillsMonthlyBase);
    const consolidatedTotal = roundMoney(
      subscriptionsTotal + recurringBillsTotal + debtInstallmentsTotal
    );

    return {
      ...entry,
      subscriptionsTotal,
      recurringBillsTotal,
      debtInstallmentsTotal,
      consolidatedTotal,
    };
  });
}

/**
 * Builds a 6-month trailing series (ending at selectedMonth) of real ledger inflows vs outflows.
 */
export function buildLedger6MonthEvolution(transactions = [], selectedMonth) {
  const [endYear, endMonth] = parseMonthKey(selectedMonth);
  const buckets = [];
  const byKey = new Map();

  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(endYear, endMonth - 1 - offset, 1);
    const year = date.getFullYear();
    const monthNum = date.getMonth() + 1;
    const monthKey = `${year}-${String(monthNum).padStart(2, '0')}`;
    const label = `${SHORT_MONTHS[monthNum - 1]}/${String(year).slice(2)}`;
    const bucket = {
      monthKey,
      label,
      income: 0,
      expense: 0,
      net: 0,
    };
    buckets.push(bucket);
    byKey.set(monthKey, bucket);
  }

  for (const tx of resolveArray(transactions)) {
    const monthKey = String(tx?.occurredDate || '').slice(0, 7);
    const bucket = byKey.get(monthKey);
    if (!bucket) continue;
    const amount = sanitizeNonNegative(tx.amount);
    if (tx.type === 'income') {
      bucket.income = roundMoney(bucket.income + amount);
      continue;
    }
    bucket.expense = roundMoney(bucket.expense + amount);
  }

  for (const bucket of buckets) {
    bucket.net = roundMoney(bucket.income - bucket.expense);
  }

  return buckets;
}

/**
 * Computes real monthly expense distribution by category for the Donut chart toggle.
 */
export function buildLedgerCategoryDistribution(
  transactions = [],
  selectedMonth
) {
  const totals = new Map();
  let grandTotal = 0;

  for (const tx of resolveArray(transactions)) {
    if (!tx || tx.type !== 'expense') continue;
    if (String(tx.occurredDate || '').slice(0, 7) !== selectedMonth) continue;
    const amount = sanitizeNonNegative(tx.amount);
    if (amount <= 0) continue;
    const category = String(tx.category || 'Outros').trim() || 'Outros';
    totals.set(category, roundMoney((totals.get(category) || 0) + amount));
    grandTotal += amount;
  }

  const roundedGrand = roundMoney(grandTotal);
  const sorted = Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], index) => {
      const percentage = computeRatioPct(value, roundedGrand);
      return {
        name,
        value,
        color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
        percentage,
        percent: Math.round(percentage),
      };
    });

  return {
    items: sorted,
    total: roundedGrand,
  };
}

function computeLiquidReserves(goalsSummary, investments) {
  let total = 0;
  for (const goal of resolveArray(goalsSummary?.items)) {
    if (goal?.kind === 'reserve') {
      total += sanitizeNonNegative(goal.currentAmount);
    }
  }
  for (const asset of resolveArray(investments)) {
    if (asset?.assetClass === 'renda_fixa' && asset?.liquidity === 'diaria') {
      total += sanitizeNonNegative(asset.currentValue);
    }
  }
  return roundMoney(total);
}

function computeRunwayMonths(liquidReserves, monthlyFixedCosts) {
  if (monthlyFixedCosts <= 0 || liquidReserves <= 0) return 0;
  return Math.round((liquidReserves / monthlyFixedCosts) * 10) / 10;
}

function computeNextDebtRelief(debts, debtInstallments) {
  const oweDebts = new Map();
  for (const debt of resolveArray(debts)) {
    if (debt?.direction === 'owe' && debt?.kind === 'formal') {
      oweDebts.set(debt.id, debt);
    }
  }
  if (oweDebts.size === 0) return null;

  const lastUnpaidByDebt = new Map();
  let globalLatestDue = '';

  for (const inst of resolveArray(debtInstallments)) {
    if (!inst || inst.status === 'paid') continue;
    if (!oweDebts.has(inst.debtId)) continue;
    const dueDate = String(inst.dueDate || '');
    if (!dueDate) continue;

    if (!globalLatestDue || dueDate > globalLatestDue) {
      globalLatestDue = dueDate;
    }

    const current = lastUnpaidByDebt.get(inst.debtId);
    if (!current || dueDate > current.dueDate) {
      lastUnpaidByDebt.set(inst.debtId, {
        dueDate,
        amount: sanitizeNonNegative(inst.amount),
      });
    }
  }

  if (lastUnpaidByDebt.size === 0) return null;

  let earliestDebtId = null;
  let earliestInfo = null;
  for (const [debtId, info] of lastUnpaidByDebt.entries()) {
    if (!earliestInfo || info.dueDate < earliestInfo.dueDate) {
      earliestDebtId = debtId;
      earliestInfo = info;
    }
  }

  const targetDebt = oweDebts.get(earliestDebtId);
  return {
    title: targetDebt?.title || 'Parcelamento',
    monthlyReliefAmount: earliestInfo.amount,
    reliefMonthLabel: formatMonthYearShort(earliestInfo.dueDate.slice(0, 7)),
    debtFreeMonthLabel: formatMonthYearShort(globalLatestDue.slice(0, 7)),
  };
}

function computeRecurringBillsBase(payableBills) {
  const byName = new Map();
  for (const bill of resolveArray(payableBills)) {
    if (!bill || !bill.isRecurring) continue;
    const key = String(bill.name || '').trim().toLowerCase();
    if (!key) continue;
    const existing = byName.get(key);
    if (!existing || String(bill.dueDate || '') > String(existing.dueDate || '')) {
      byName.set(key, bill);
    }
  }

  let total = 0;
  for (const bill of byName.values()) {
    total += sanitizeNonNegative(bill.amount);
  }
  return roundMoney(total);
}

function formatMonthYearShort(monthKey) {
  if (!/^\d{4}-\d{2}$/.test(String(monthKey || ''))) return '';
  const [year, month] = parseMonthKey(monthKey);
  return `${SHORT_MONTHS[month - 1]}/${String(year).slice(2)}`;
}

function resolveCommitmentTone(pct, expectedIncome) {
  if (expectedIncome <= 0) return 'neutral';
  if (pct <= 50) return 'healthy';
  if (pct <= 70) return 'warning';
  return 'critical';
}

function resolveEffectiveIncome(realizedIncome, expectedIncome) {
  const realized = sanitizeNonNegative(realizedIncome);
  if (realized > 0) return realized;
  return sanitizeNonNegative(expectedIncome);
}

function computeRatioPct(part, total) {
  if (total <= 0 || part <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function sanitizeNonNegative(raw) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return roundMoney(parsed);
}

function resolveArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}
