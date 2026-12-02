import { CATEGORY_META, DEFAULT_PAYMENT_METHOD } from './constants';
import { formatMonthLabel } from './formatters';

const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;
const UNBOUNDED_FUTURE_DAYS = 999;

export function getOffsetDate(daysOffset, baseDate = new Date()) {
  const shiftedDate = new Date(baseDate.getTime());
  shiftedDate.setDate(shiftedDate.getDate() + daysOffset);
  return toIsoDate(shiftedDate);
}

export function toIsoDate(dateInstance) {
  const year = dateInstance.getFullYear();
  const month = String(dateInstance.getMonth() + 1).padStart(2, '0');
  const day = String(dateInstance.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDaysUntil(targetDateString, referenceDate = new Date()) {
  if (!targetDateString) return UNBOUNDED_FUTURE_DAYS;

  const startOfToday = new Date(referenceDate.getTime());
  startOfToday.setHours(0, 0, 0, 0);

  const [year, month, day] = targetDateString.split('-').map(Number);
  const targetDate = new Date(year, month - 1, day);
  targetDate.setHours(0, 0, 0, 0);

  return Math.round((targetDate.getTime() - startOfToday.getTime()) / MILLISECONDS_PER_DAY);
}

/**
 * Advances a billing date by one cycle (+1 month or +1 year),
 * clamping month-end overflow (e.g. Jan 31 -> Feb 28/29).
 */
export function advanceBillingDate(dateString, billingCycle) {
  const effectiveDateString = dateString || getOffsetDate(0);
  const [year, month, day] = effectiveDateString.split('-').map(Number);
  const nextBillingDate = new Date(year, month - 1, day);

  if (billingCycle === 'annual') {
    nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
    return toIsoDate(nextBillingDate);
  }

  const targetMonthIndex = nextBillingDate.getMonth() + 1;
  nextBillingDate.setMonth(targetMonthIndex);

  const didOverflowTargetMonth = nextBillingDate.getMonth() !== targetMonthIndex % 12;
  if (didOverflowTargetMonth) {
    nextBillingDate.setDate(0);
  }

  return toIsoDate(nextBillingDate);
}

export function normalizeSubscription(rawRecord) {
  const generatedId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    id: rawRecord.id || generatedId,
    name: String(rawRecord.name || '').trim(),
    price: Number(rawRecord.price ?? rawRecord.amount ?? 0),
    currency: resolveNormalizedCurrency(rawRecord.currency),
    cycle: resolveNormalizedCycle(rawRecord.cycle),
    category: resolveNormalizedCategory(rawRecord.category),
    workspace: resolveNormalizedWorkspace(rawRecord.workspace),
    cardMeta: rawRecord.cardMeta || DEFAULT_PAYMENT_METHOD,
    dueDate: rawRecord.dueDate || rawRecord.nextBillingDate || getOffsetDate(7),
  };
}

export function convertToBRL(price, currencyCode, usdRate) {
  const numericPrice = parseFloat(price) || 0;
  if (currencyCode === 'USD') return numericPrice * usdRate;
  return numericPrice;
}

export function getMonthlyEquivalentBRL(subscription, usdRate) {
  const brlPrice = convertToBRL(subscription.price, subscription.currency, usdRate);
  if (subscription.cycle === 'annual') return brlPrice / 12;
  return brlPrice;
}

export function calculateFinancialMetrics(subscriptions, usdRate, referenceDate = new Date()) {
  let monthlyTotal = 0;
  let usdCount = 0;

  for (const subscription of subscriptions) {
    if (subscription.currency === 'USD') usdCount += 1;
    monthlyTotal += getMonthlyEquivalentBRL(subscription, usdRate);
  }

  const subscriptionCount = subscriptions.length;
  const upcoming = buildUpcomingBillsList(subscriptions, usdRate, referenceDate);

  return {
    monthlyTotal,
    annualTotal: monthlyTotal * 12,
    average: computeAverageCost(monthlyTotal, subscriptionCount),
    count: subscriptionCount,
    usdCount,
    upcoming,
  };
}

export function calculateCategoryBreakdown(subscriptions, monthlyTotal, usdRate) {
  const hasNoPositiveSpend = monthlyTotal <= 0 || subscriptions.length === 0;
  if (hasNoPositiveSpend) return [];

  const totalsByCategory = accumulateTotalsByCategory(subscriptions, usdRate);

  return Object.entries(totalsByCategory)
    .sort(([, firstAmount], [, secondAmount]) => secondAmount - firstAmount)
    .map(([categoryName, categoryAmount]) => ({
      name: categoryName,
      value: Number(categoryAmount.toFixed(2)),
      percent: Math.round((categoryAmount / monthlyTotal) * 100),
      color: (CATEGORY_META[categoryName] || CATEGORY_META['Outros']).color,
    }));
}

export function filterAndSortSubscriptions(subscriptions, { category, query }) {
  const normalizedQuery = String(query || '').toLowerCase().trim();

  return subscriptions
    .filter((subscription) =>
      doesSubscriptionMatchFilter(subscription, category, normalizedQuery)
    )
    .sort((first, second) => new Date(first.dueDate) - new Date(second.dueDate));
}

export function calculateAnnualCashflowProjection(
  subscriptions,
  usdRate,
  referenceDate = new Date()
) {
  const startYear = referenceDate.getFullYear();
  const startMonth = referenceDate.getMonth();
  const projectedMonths = createEmptyCashflowMonths(startYear, startMonth);

  for (const subscription of subscriptions) {
    allocateSubscriptionToCashflow(
      projectedMonths,
      subscription,
      usdRate,
      startYear,
      startMonth
    );
  }

  const highestTotal = finalizeCashflowTotals(projectedMonths);
  const peakMonth = markPeakCashflowMonths(projectedMonths, highestTotal);

  return {
    months: projectedMonths,
    highestTotal,
    peakMonth,
  };
}

export function calculateBudgetStatus(monthlyTotal, monthlyBudget) {
  const hasValidBudget = Boolean(monthlyBudget) && monthlyBudget > 0;
  if (!hasValidBudget) {
    return {
      isConfigured: false,
      percent: 0,
      barPercent: 0,
      remaining: 0,
      isOverBudget: false,
      isNearLimit: false,
    };
  }

  const rawPercent = (monthlyTotal / monthlyBudget) * 100;
  const remainingBudget = monthlyBudget - monthlyTotal;
  const isOverBudget = remainingBudget < 0;
  const isNearLimit = remainingBudget >= 0 && rawPercent >= 80;

  return {
    isConfigured: true,
    percent: Math.round(rawPercent),
    barPercent: Math.min(100, Math.round(rawPercent)),
    remaining: remainingBudget,
    isOverBudget,
    isNearLimit,
  };
}

/* ============================================================================
 * Internal domain helpers (below main exported flow)
 * ========================================================================== */

function resolveNormalizedCurrency(currencyCode) {
  if (currencyCode === 'USD') return 'USD';
  return 'BRL';
}

function resolveNormalizedCycle(cycleValue) {
  const isAnnual = cycleValue === 'annual' || cycleValue === 'Anual';
  if (isAnnual) return 'annual';
  return 'monthly';
}

function resolveNormalizedCategory(categoryValue) {
  if (CATEGORY_META[categoryValue]) return categoryValue;
  return 'Outros';
}

function resolveNormalizedWorkspace(workspaceValue) {
  if (workspaceValue === 'Trabalho') return 'Trabalho';
  return 'Pessoal';
}

function computeAverageCost(monthlyTotal, count) {
  if (count <= 0) return 0;
  return monthlyTotal / count;
}

function buildUpcomingBillsList(subscriptions, usdRate, referenceDate) {
  return subscriptions
    .map((subscription) => ({
      ...subscription,
      daysDiff: getDaysUntil(subscription.dueDate, referenceDate),
      brlPrice: convertToBRL(subscription.price, subscription.currency, usdRate),
    }))
    .filter((bill) => bill.daysDiff >= 0 && bill.daysDiff <= 7)
    .sort((first, second) => first.daysDiff - second.daysDiff);
}

function accumulateTotalsByCategory(subscriptions, usdRate) {
  const totalsByCategory = {};
  for (const subscription of subscriptions) {
    const categoryName = subscription.category || 'Outros';
    const currentTotal = totalsByCategory[categoryName] || 0;
    totalsByCategory[categoryName] =
      currentTotal + getMonthlyEquivalentBRL(subscription, usdRate);
  }
  return totalsByCategory;
}

function doesSubscriptionMatchFilter(subscription, category, normalizedQuery) {
  const matchesCategory = category === 'ALL' || subscription.category === category;
  if (!matchesCategory) return false;
  if (!normalizedQuery) return true;

  const searchableText = [
    subscription.name,
    subscription.category,
    subscription.workspace,
    subscription.cardMeta || '',
  ]
    .join(' ')
    .toLowerCase();

  return searchableText.includes(normalizedQuery);
}

function createEmptyCashflowMonths(startYear, startMonth) {
  return Array.from({ length: 12 }, (_, monthOffset) => {
    const monthDate = new Date(startYear, startMonth + monthOffset, 1);
    const { short, full } = formatMonthLabel(
      monthDate.getFullYear(),
      monthDate.getMonth(),
      startYear
    );
    return {
      key: `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`,
      label: short,
      fullLabel: full,
      monthlyRecurring: 0,
      annualRenewals: 0,
      total: 0,
      renewalNames: [],
      isPeak: false,
    };
  });
}

function allocateSubscriptionToCashflow(
  projectedMonths,
  subscription,
  usdRate,
  startYear,
  startMonth
) {
  const brlPrice = convertToBRL(subscription.price, subscription.currency, usdRate);

  if (subscription.cycle === 'monthly') {
    for (const cashflowMonth of projectedMonths) {
      cashflowMonth.monthlyRecurring += brlPrice;
    }
    return;
  }

  const targetMonthIndex = resolveAnnualTargetMonthIndex(
    subscription.dueDate,
    startYear,
    startMonth
  );
  projectedMonths[targetMonthIndex].annualRenewals += brlPrice;
  projectedMonths[targetMonthIndex].renewalNames.push(subscription.name);
}

function resolveAnnualTargetMonthIndex(dueDate, startYear, startMonth) {
  if (!dueDate) return 0;

  const [dueYear, dueMonth] = dueDate.split('-').map(Number);
  const diffInMonths = (dueYear - startYear) * 12 + (dueMonth - 1 - startMonth);

  const isWithinNextTwelveMonths = diffInMonths >= 0 && diffInMonths < 12;
  if (isWithinNextTwelveMonths) return diffInMonths;

  if (diffInMonths >= 12) {
    return (((dueMonth - 1 - startMonth) % 12) + 12) % 12;
  }

  return 0;
}

function finalizeCashflowTotals(projectedMonths) {
  let highestTotal = 0;
  for (const cashflowMonth of projectedMonths) {
    cashflowMonth.monthlyRecurring = Number(cashflowMonth.monthlyRecurring.toFixed(2));
    cashflowMonth.annualRenewals = Number(cashflowMonth.annualRenewals.toFixed(2));
    cashflowMonth.total = Number(
      (cashflowMonth.monthlyRecurring + cashflowMonth.annualRenewals).toFixed(2)
    );
    if (cashflowMonth.total > highestTotal) {
      highestTotal = cashflowMonth.total;
    }
  }
  return highestTotal;
}

function markPeakCashflowMonths(projectedMonths, highestTotal) {
  let firstPeakMonth = null;
  for (const cashflowMonth of projectedMonths) {
    const isAnnualPeak =
      cashflowMonth.annualRenewals > 0 && cashflowMonth.total === highestTotal;
    if (isAnnualPeak) {
      cashflowMonth.isPeak = true;
      if (!firstPeakMonth) firstPeakMonth = cashflowMonth;
    }
  }
  return firstPeakMonth;
}
