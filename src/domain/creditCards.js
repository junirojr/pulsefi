import { calculateCardInstallmentsForMonth } from './cardInstallments';

/**
 * Pure domain logic for Credit Cards (limit, closing/due cycle, invoice tracking).
 * Free of React and browser API dependencies.
 */

export const CARD_BRANDS = [
  'Mastercard',
  'Visa',
  'Elo',
  'Amex',
  'Hipercard',
  'Outros',
];

export const CARD_COLORS = [
  '#8b5cf6',
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#14b8a6',
  '#64748b',
];

export function normalizeCreditCard(raw) {
  const closingDay = clampDay(raw?.closingDay ?? raw?.closing_day ?? 5);
  const dueDay = clampDay(raw?.dueDay ?? raw?.due_day ?? 12);
  const creditLimit = sanitizePositiveMoney(
    raw?.creditLimit ?? raw?.credit_limit ?? 0
  );
  const lastFour = String(raw?.lastFour ?? raw?.last_four ?? '')
    .replace(/\D/g, '')
    .slice(0, 4);

  return {
    id: String(raw?.id || ''),
    name: String(raw?.name || 'Cartão').trim().slice(0, 80),
    brand: normalizeBrand(raw?.brand),
    lastFour,
    creditLimit,
    closingDay,
    dueDay,
    color: String(raw?.color || '#8b5cf6'),
    notes: String(raw?.notes || '').trim().slice(0, 240),
    createdAt: raw?.createdAt || raw?.created_at || new Date().toISOString(),
  };
}

/**
 * Computes the open statement window [startDate, endDate] for a given reference
 * month (YYYY-MM) and card closingDay.
 */
export function calculateBillingCycleWindow(selectedMonth, closingDay) {
  const { year, month } = parseYearMonth(selectedMonth);
  const safeClosing = clampDay(closingDay);

  const endDate = buildIsoDate(year, month, safeClosing);
  const prev = stepYearMonth(year, month, -1);
  const prevClosing = clampDayToMonth(prev.year, prev.month, safeClosing);
  const startBase = new Date(Date.UTC(prev.year, prev.month - 1, prevClosing + 1));
  const startDate = startBase.toISOString().slice(0, 10);

  return { startDate, endDate };
}

/**
 * Aggregates card invoice usage for selectedMonth from:
 * - ledger expense transactions whose accountName matches the card name or lastFour
 * - active subscriptions whose paymentMethod matches the card name or lastFour
 */
export function calculateCardStatementSummary({
  card,
  selectedMonth,
  transactions = [],
  subscriptions = [],
  cardInstallments = [],
  usdRate = 5.8,
}) {
  const windowRange = calculateBillingCycleWindow(
    selectedMonth,
    card.closingDay
  );
  const matchTokens = buildCardMatchTokens(card);

  let ledgerInvoiceTotal = 0;
  let ledgerMatchCount = 0;
  for (const tx of transactions) {
    if (tx?.type !== 'expense') continue;
    if (!isDateWithinRange(tx.occurredDate, windowRange.startDate, windowRange.endDate)) {
      continue;
    }
    if (!matchesCardLabel(tx.accountName, matchTokens)) continue;
    ledgerInvoiceTotal += Number(tx.amount) || 0;
    ledgerMatchCount += 1;
  }

  let subscriptionsTotal = 0;
  let subscriptionsCount = 0;
  for (const sub of subscriptions) {
    if (sub?.status === 'paused') continue;
    if (!matchesCardLabel(sub?.paymentMethod, matchTokens)) continue;
    subscriptionsTotal += resolveMonthlySubBrl(sub, usdRate);
    subscriptionsCount += 1;
  }

  const installmentSlice = calculateCardInstallmentsForMonth({
    purchases: cardInstallments,
    targetMonth: selectedMonth,
    cardId: card.id,
  });

  const currentInvoice = roundMoney(
    ledgerInvoiceTotal + subscriptionsTotal + installmentSlice.totalAmount
  );
  const availableLimit = roundMoney(Math.max(0, card.creditLimit - currentInvoice));
  const utilizationPercent = resolveUtilizationPercent(
    currentInvoice,
    card.creditLimit
  );

  return {
    cardId: card.id,
    windowRange,
    ledgerInvoiceTotal: roundMoney(ledgerInvoiceTotal),
    ledgerMatchCount,
    subscriptionsTotal: roundMoney(subscriptionsTotal),
    subscriptionsCount,
    installmentsTotal: installmentSlice.totalAmount,
    installmentsCount: installmentSlice.items.length,
    activeInstallments: installmentSlice.items,
    currentInvoice,
    availableLimit,
    utilizationPercent,
    status: resolveUtilizationStatus(utilizationPercent),
  };
}

export function buildCreditCardsOverview({
  cards = [],
  selectedMonth,
  transactions = [],
  subscriptions = [],
  cardInstallments = [],
  usdRate = 5.8,
}) {
  let totalLimit = 0;
  let totalUsed = 0;
  const summariesById = new Map();

  for (const card of cards) {
    const summary = calculateCardStatementSummary({
      card,
      selectedMonth,
      transactions,
      subscriptions,
      cardInstallments,
      usdRate,
    });
    summariesById.set(card.id, summary);
    totalLimit += card.creditLimit;
    totalUsed += summary.currentInvoice;
  }

  const totalAvailable = roundMoney(Math.max(0, totalLimit - totalUsed));
  const overallUtilization = resolveUtilizationPercent(totalUsed, totalLimit);

  return {
    totalLimit: roundMoney(totalLimit),
    totalUsed: roundMoney(totalUsed),
    totalAvailable,
    overallUtilization,
    summariesById,
  };
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function clampDay(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num < 1) return 1;
  if (num > 28) return 28;
  return num;
}

function clampDayToMonth(year, month, day) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > lastDay) return lastDay;
  return day;
}

function sanitizePositiveMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return roundMoney(num);
}

function normalizeBrand(brand) {
  const raw = String(brand || '').trim();
  if (CARD_BRANDS.includes(raw)) return raw;
  return 'Mastercard';
}

function parseYearMonth(selectedMonth) {
  const match = String(selectedMonth || '').match(/^(\d{4})-(\d{2})$/);
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]) };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function stepYearMonth(year, month, deltaMonths) {
  const date = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function buildIsoDate(year, month, day) {
  const safeDay = clampDayToMonth(year, month, day);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(
    2,
    '0'
  )}-${String(safeDay).padStart(2, '0')}`;
}

function isDateWithinRange(isoDate, startDate, endDate) {
  const clean = String(isoDate || '').slice(0, 10);
  if (clean.length !== 10) return false;
  return clean >= startDate && clean <= endDate;
}

function buildCardMatchTokens(card) {
  const tokens = [];
  const lowerName = String(card.name || '').trim().toLowerCase();
  if (lowerName.length >= 3) {
    tokens.push(lowerName);
  }
  if (card.lastFour && card.lastFour.length === 4) {
    tokens.push(card.lastFour);
  }
  return tokens;
}

function matchesCardLabel(label, tokens) {
  if (!label || tokens.length === 0) return false;
  const normalized = String(label).toLowerCase();
  for (const token of tokens) {
    if (normalized.includes(token)) return true;
  }
  return false;
}

function resolveMonthlySubBrl(sub, usdRate) {
  const rawPrice = Number(sub?.price) || 0;
  if (rawPrice <= 0) return 0;
  const priceBrl = resolveCurrencyToBrl(rawPrice, sub?.currency, usdRate);
  if (sub?.cycle === 'yearly') return priceBrl / 12;
  if (sub?.cycle === 'quarterly') return priceBrl / 3;
  return priceBrl;
}

function resolveCurrencyToBrl(amount, currency, usdRate) {
  if (currency === 'USD') return amount * (Number(usdRate) || 5.8);
  return amount;
}

function resolveUtilizationPercent(used, limit) {
  if (limit <= 0) return 0;
  return Math.round((used / limit) * 1000) / 10;
}

function resolveUtilizationStatus(percent) {
  if (percent >= 90) return 'danger';
  if (percent >= 70) return 'warning';
  return 'healthy';
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
