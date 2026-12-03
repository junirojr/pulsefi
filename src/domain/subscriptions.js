import { CATEGORY_META, DEFAULT_PAYMENT_METHOD } from './constants';
import { formatMonthLabel } from './formatters';

const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;
const UNBOUNDED_FUTURE_DAYS = 999;
const MAX_SUBSCRIPTION_PRICE = 10000000;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(dateString) {
  if (typeof dateString !== 'string') return false;
  if (!ISO_DATE_PATTERN.test(dateString)) return false;

  const [year, month, day] = dateString.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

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
  if (!isValidIsoDate(targetDateString)) return UNBOUNDED_FUTURE_DAYS;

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
  const effectiveDateString = resolveSafeIsoDate(dateString, 0);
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

const VALID_STATUSES = new Set(['active', 'trial', 'paused', 'canceling']);
const ALLOWED_MANAGE_PROTOCOLS = new Set(['http:', 'https:']);

export function normalizeSubscription(rawRecord) {
  const generatedId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const rawDueDate = rawRecord.dueDate || rawRecord.nextBillingDate;

  return {
    id: rawRecord.id || generatedId,
    name: String(rawRecord.name || '').trim().slice(0, 80),
    price: sanitizeSubscriptionPrice(rawRecord.price ?? rawRecord.amount),
    currency: resolveNormalizedCurrency(rawRecord.currency),
    cycle: resolveNormalizedCycle(rawRecord.cycle),
    category: resolveNormalizedCategory(rawRecord.category),
    workspace: resolveNormalizedWorkspace(rawRecord.workspace),
    cardMeta: String(rawRecord.cardMeta || DEFAULT_PAYMENT_METHOD)
      .trim()
      .slice(0, 50),
    dueDate: resolveSafeIsoDate(rawDueDate, 7),
    status: resolveNormalizedStatus(rawRecord.status),
    manageUrl: resolveSafeManageUrl(rawRecord.manageUrl),
    notes: String(rawRecord.notes || '').trim().slice(0, 240),
    priceHistory: normalizePriceHistory(rawRecord.priceHistory),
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
  let activeCount = 0;
  let pausedCount = 0;
  let trialCount = 0;
  const activeSubscriptions = [];

  for (const subscription of subscriptions) {
    if (subscription.status === 'paused') {
      pausedCount += 1;
      continue;
    }

    activeSubscriptions.push(subscription);
    activeCount += 1;
    if (subscription.status === 'trial') trialCount += 1;
    if (subscription.currency === 'USD') usdCount += 1;
    monthlyTotal += getMonthlyEquivalentBRL(subscription, usdRate);
  }

  const upcoming = buildUpcomingBillsList(activeSubscriptions, usdRate, referenceDate);

  return {
    monthlyTotal,
    annualTotal: monthlyTotal * 12,
    average: computeAverageCost(monthlyTotal, activeCount),
    count: activeCount,
    pausedCount,
    trialCount,
    usdCount,
    upcoming,
  };
}

export function calculateCategoryBreakdown(
  subscriptions,
  monthlyTotal,
  usdRate,
  categoryMetaMap = CATEGORY_META
) {
  const activeSubscriptions = subscriptions.filter(
    (subscription) => subscription.status !== 'paused'
  );
  const hasNoPositiveSpend = monthlyTotal <= 0 || activeSubscriptions.length === 0;
  if (hasNoPositiveSpend) return [];

  const totalsByCategory = accumulateTotalsByCategory(activeSubscriptions, usdRate);

  return Object.entries(totalsByCategory)
    .sort(([, firstAmount], [, secondAmount]) => secondAmount - firstAmount)
    .map(([categoryName, categoryAmount]) => ({
      name: categoryName,
      value: Number(categoryAmount.toFixed(2)),
      percent: Math.round((categoryAmount / monthlyTotal) * 100),
      color: (categoryMetaMap[categoryName] || CATEGORY_META['Outros']).color,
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
    if (subscription.status === 'paused') continue;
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

function resolveSafeIsoDate(candidateDate, fallbackOffsetDays) {
  if (isValidIsoDate(candidateDate)) return candidateDate;
  return getOffsetDate(fallbackOffsetDays);
}

function sanitizeSubscriptionPrice(rawPrice) {
  const numeric = Number(rawPrice);
  const isInvalidOrNegative = !Number.isFinite(numeric) || numeric < 0;
  if (isInvalidOrNegative) return 0;
  if (numeric > MAX_SUBSCRIPTION_PRICE) return MAX_SUBSCRIPTION_PRICE;
  return Math.round(numeric * 100) / 100;
}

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
  if (typeof categoryValue !== 'string') return 'Outros';
  const trimmed = categoryValue.trim().slice(0, 32);
  if (!trimmed) return 'Outros';
  return trimmed;
}

function resolveNormalizedWorkspace(workspaceValue) {
  if (workspaceValue === 'Trabalho') return 'Trabalho';
  return 'Pessoal';
}

function resolveNormalizedStatus(statusValue) {
  if (VALID_STATUSES.has(statusValue)) return statusValue;
  return 'active';
}

function resolveSafeManageUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().slice(0, 300);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_MANAGE_PROTOCOLS.has(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function normalizePriceHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter((entry) => entry && Number.isFinite(Number(entry.price)) && Number(entry.price) > 0)
    .slice(-24)
    .map((entry) => ({
      date: resolveSafeIsoDate(entry.date, 0),
      price: sanitizeSubscriptionPrice(entry.price),
      currency: resolveNormalizedCurrency(entry.currency),
    }));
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
