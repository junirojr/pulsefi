import { convertToBRL, getMonthlyEquivalentBRL } from './subscriptions';
import { DEFAULT_PAYMENT_METHOD } from './constants';

const ALLOWED_URL_PROTOCOLS = new Set(['http:', 'https:']);

export function sanitizeManageUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().slice(0, 300);
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isActiveSubscription(subscription) {
  return subscription.status !== 'paused';
}

export function calculatePaymentMethodBreakdown(subscriptions, usdRate) {
  const activeList = subscriptions.filter(isActiveSubscription);
  if (activeList.length === 0) return [];

  const grouped = new Map();
  let grandTotal = 0;

  for (const subscription of activeList) {
    const label = String(subscription.cardMeta || DEFAULT_PAYMENT_METHOD).trim() || DEFAULT_PAYMENT_METHOD;
    const monthlyBrl = getMonthlyEquivalentBRL(subscription, usdRate);
    grandTotal += monthlyBrl;

    const current = grouped.get(label) || { label, monthlyTotal: 0, count: 0 };
    current.monthlyTotal += monthlyBrl;
    current.count += 1;
    grouped.set(label, current);
  }

  return Array.from(grouped.values())
    .sort((first, second) => second.monthlyTotal - first.monthlyTotal)
    .map((entry) => ({
      ...entry,
      monthlyTotal: Number(entry.monthlyTotal.toFixed(2)),
      percent: computeSafePercent(entry.monthlyTotal, grandTotal),
    }));
}

export function findTopBudgetVillain(subscriptions, monthlyTotal, usdRate) {
  const activeList = subscriptions.filter(isActiveSubscription);
  if (activeList.length === 0 || monthlyTotal <= 0) return null;

  let heaviest = null;
  let heaviestMonthlyBrl = -1;

  for (const subscription of activeList) {
    const monthlyBrl = getMonthlyEquivalentBRL(subscription, usdRate);
    if (monthlyBrl > heaviestMonthlyBrl) {
      heaviestMonthlyBrl = monthlyBrl;
      heaviest = subscription;
    }
  }

  if (!heaviest) return null;

  return {
    id: heaviest.id,
    name: heaviest.name,
    category: heaviest.category,
    monthlyBrl: Number(heaviestMonthlyBrl.toFixed(2)),
    percent: computeSafePercent(heaviestMonthlyBrl, monthlyTotal),
  };
}

export function calculatePersonalInflation(subscriptions, usdRate) {
  const adjustedItems = [];
  let totalInitialBrl = 0;
  let totalCurrentBrl = 0;

  for (const subscription of subscriptions) {
    const history = extractPriceHistory(subscription);
    if (history.length === 0) continue;

    const initialEntry = history[0];
    const initialPrice = Number(initialEntry.price);
    if (!Number.isFinite(initialPrice) || initialPrice <= 0) continue;

    const initialCurrency = initialEntry.currency || subscription.currency;
    const initialMonthlyBrl = getMonthlyEquivalentBRL(
      { ...subscription, price: initialPrice, currency: initialCurrency },
      usdRate
    );
    const currentMonthlyBrl = getMonthlyEquivalentBRL(subscription, usdRate);

    totalInitialBrl += initialMonthlyBrl;
    totalCurrentBrl += currentMonthlyBrl;

    const itemDeltaPercent = Math.round(
      ((currentMonthlyBrl - initialMonthlyBrl) / initialMonthlyBrl) * 100
    );

    adjustedItems.push({
      id: subscription.id,
      name: subscription.name,
      initialPrice,
      currentPrice: subscription.price,
      currency: subscription.currency,
      deltaPercent: itemDeltaPercent,
      deltaMonthlyBrl: Number((currentMonthlyBrl - initialMonthlyBrl).toFixed(2)),
    });
  }

  const deltaBrl = Number((totalCurrentBrl - totalInitialBrl).toFixed(2));
  const deltaPercent = computeInflationPercent(totalInitialBrl, totalCurrentBrl);

  return {
    adjustedCount: adjustedItems.length,
    totalInitialBrl: Number(totalInitialBrl.toFixed(2)),
    totalCurrentBrl: Number(totalCurrentBrl.toFixed(2)),
    deltaBrl,
    deltaPercent,
    items: adjustedItems.sort(
      (first, second) => second.deltaPercent - first.deltaPercent
    ),
  };
}

export function calculatePausedSavings(subscriptions, usdRate) {
  let pausedCount = 0;
  let monthlySaved = 0;

  for (const subscription of subscriptions) {
    if (subscription.status !== 'paused') continue;
    pausedCount += 1;
    monthlySaved += getMonthlyEquivalentBRL(subscription, usdRate);
  }

  return {
    pausedCount,
    monthlySaved: Number(monthlySaved.toFixed(2)),
    annualSaved: Number((monthlySaved * 12).toFixed(2)),
  };
}

export function buildBillingCalendarMonth(subscriptions, year, monthIndex, usdRate) {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const leadingEmptyDays = firstDayOfMonth.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const billsByDay = new Map();
  const activeList = subscriptions.filter(isActiveSubscription);

  for (const subscription of activeList) {
    const dueParts = String(subscription.dueDate || '').split('-').map(Number);
    if (dueParts.length !== 3 || dueParts.some(isNaN)) continue;

    const [, dueMonthNumber, dueDayNumber] = dueParts;
    const isAnnualOtherMonth =
      subscription.cycle === 'annual' && dueMonthNumber - 1 !== monthIndex;
    if (isAnnualOtherMonth) continue;

    const clampedDay = Math.min(dueDayNumber, daysInMonth);
    const dayBills = billsByDay.get(clampedDay) || [];
    const brlCharge = convertToBRL(subscription.price, subscription.currency, usdRate);

    dayBills.push({
      ...subscription,
      brlCharge: Number(brlCharge.toFixed(2)),
    });
    billsByDay.set(clampedDay, dayBills);
  }

  const days = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const bills = billsByDay.get(day) || [];
    const totalBrl = bills.reduce((sum, item) => sum + item.brlCharge, 0);
    const isoDate = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    days.push({
      day,
      isoDate,
      bills,
      totalBrl: Number(totalBrl.toFixed(2)),
    });
  }

  return {
    year,
    monthIndex,
    leadingEmptyDays,
    daysInMonth,
    days,
  };
}

function extractPriceHistory(subscription) {
  if (Array.isArray(subscription.priceHistory)) return subscription.priceHistory;
  return [];
}

function computeSafePercent(part, total) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function computeInflationPercent(initialTotal, currentTotal) {
  if (initialTotal <= 0) return 0;
  return Math.round(((currentTotal - initialTotal) / initialTotal) * 100);
}
