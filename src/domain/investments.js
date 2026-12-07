import { isValidIsoDate, toIsoDate } from './subscriptions';

/**
 * Pure domain logic for Wave 6 Investments portfolio, movements,
 * allocation breakdown, and rebalancing targets.
 */

export const ASSET_CLASSES = [
  { id: 'renda_fixa', label: 'Renda Fixa', color: '#10b981' },
  { id: 'acoes', label: 'Ações', color: '#6366f1' },
  { id: 'fiis', label: 'FIIs', color: '#06b6d4' },
  { id: 'cripto', label: 'Cripto', color: '#f59e0b' },
  { id: 'exterior', label: 'Exterior', color: '#a855f7' },
  { id: 'previdencia', label: 'Previdência', color: '#ec4899' },
  { id: 'outros', label: 'Outros', color: '#94a3b8' },
];

export const INVESTMENT_MOVEMENT_TYPES = [
  { id: 'deposit', label: 'Aporte' },
  { id: 'withdrawal', label: 'Resgate' },
  { id: 'dividend', label: 'Provento / Juros' },
];

export const DEFAULT_ALLOCATION_TARGETS = {
  renda_fixa: 50,
  acoes: 20,
  fiis: 15,
  cripto: 10,
  exterior: 5,
  previdencia: 0,
  outros: 0,
};

const VALID_ASSET_CLASSES = new Set(ASSET_CLASSES.map((item) => item.id));
const VALID_MOVEMENT_TYPES = new Set(['deposit', 'withdrawal', 'dividend']);
const VALID_LIQUIDITY = new Set(['diaria', 'vencimento']);
const ASSET_CLASS_META = Object.fromEntries(
  ASSET_CLASSES.map((item) => [item.id, item])
);

export function normalizeInvestment(raw) {
  const rawClass = raw?.assetClass || raw?.asset_class || 'renda_fixa';
  const rawLiquidity = raw?.liquidity || 'diaria';
  const rawMaturity = raw?.maturityDate || raw?.maturity_date || '';
  const investedAmount = sanitizeNonNegative(
    raw?.investedAmount ?? raw?.invested_amount
  );
  const currentValue = sanitizeNonNegative(
    raw?.currentValue ?? raw?.current_value ?? investedAmount
  );

  return {
    id: String(raw?.id || ''),
    name: String(raw?.name || '').trim().slice(0, 120),
    ticker: String(raw?.ticker || '').trim().toUpperCase().slice(0, 20),
    assetClass: resolveValidAssetClass(rawClass),
    institution: String(raw?.institution || '').trim().slice(0, 80),
    quantity: sanitizeQuantity(raw?.quantity),
    investedAmount,
    currentValue,
    liquidity: resolveValidLiquidity(rawLiquidity),
    maturityDate: resolveOptionalIsoDate(rawMaturity),
    notes: String(raw?.notes || '').trim().slice(0, 500),
    createdAt: String(raw?.createdAt || raw?.created_at || ''),
  };
}

export function normalizeInvestmentMovement(raw) {
  const rawType = raw?.movementType || raw?.movement_type || 'deposit';
  const rawDate = raw?.occurredDate || raw?.occurred_date || toIsoDate(new Date());

  return {
    id: String(raw?.id || ''),
    investmentId: String(raw?.investmentId || raw?.investment_id || ''),
    movementType: resolveValidMovementType(rawType),
    amount: sanitizeNonNegative(raw?.amount),
    occurredDate: resolveRequiredIsoDate(rawDate),
    notes: String(raw?.notes || '').trim().slice(0, 300),
    createdAt: String(raw?.createdAt || raw?.created_at || ''),
  };
}

/**
 * Computes the updated investment balances after applying a movement.
 * - deposit: increases investedAmount and currentValue
 * - withdrawal: decreases currentValue (floor 0) and proportionally reduces investedAmount
 * - dividend: adds to currentValue (or keeps investedAmount unchanged as realized gain)
 */
export function applyMovementToInvestment(investment, movement) {
  const amount = sanitizeNonNegative(movement?.amount);
  if (amount <= 0) return investment;

  if (movement.movementType === 'deposit') {
    return normalizeInvestment({
      ...investment,
      investedAmount: roundMoney(investment.investedAmount + amount),
      currentValue: roundMoney(investment.currentValue + amount),
    });
  }

  if (movement.movementType === 'withdrawal') {
    const nextCurrent = Math.max(0, roundMoney(investment.currentValue - amount));
    const ratio = computeRemainingRatio(investment.currentValue, nextCurrent);
    const nextInvested = roundMoney(investment.investedAmount * ratio);
    return normalizeInvestment({
      ...investment,
      investedAmount: nextInvested,
      currentValue: nextCurrent,
    });
  }

  // dividend: recorded as gain without increasing cost basis
  return normalizeInvestment({
    ...investment,
    currentValue: roundMoney(investment.currentValue + amount),
  });
}

/**
 * Computes portfolio totals, return, monthly deposits/dividends, and class/institution breakdowns.
 */
export function calculatePortfolioSummary({
  investments = [],
  movements = [],
  selectedMonth,
}) {
  const safeInvestments = resolveArray(investments);
  const safeMovements = resolveArray(movements);

  let totalCurrentValue = 0;
  let totalInvested = 0;
  const classTotals = new Map();
  const institutionTotals = new Map();

  for (const asset of safeInvestments) {
    const current = sanitizeNonNegative(asset.currentValue);
    const invested = sanitizeNonNegative(asset.investedAmount);
    totalCurrentValue += current;
    totalInvested += invested;

    const prevClass = classTotals.get(asset.assetClass) || 0;
    classTotals.set(asset.assetClass, prevClass + current);

    const instLabel = asset.institution || 'Sem instituição';
    const prevInst = institutionTotals.get(instLabel) || 0;
    institutionTotals.set(instLabel, prevInst + current);
  }

  let monthDeposits = 0;
  let monthWithdrawals = 0;
  let monthDividends = 0;

  for (const mov of safeMovements) {
    if (selectedMonth && String(mov.occurredDate || '').slice(0, 7) !== selectedMonth) {
      continue;
    }
    const amt = sanitizeNonNegative(mov.amount);
    if (mov.movementType === 'deposit') monthDeposits += amt;
    if (mov.movementType === 'withdrawal') monthWithdrawals += amt;
    if (mov.movementType === 'dividend') monthDividends += amt;
  }

  const roundedCurrent = roundMoney(totalCurrentValue);
  const roundedInvested = roundMoney(totalInvested);
  const totalReturnAmount = roundMoney(roundedCurrent - roundedInvested);
  const totalReturnPct = computeReturnPct(totalReturnAmount, roundedInvested);

  const byClass = Array.from(classTotals.entries())
    .filter(([, value]) => value > 0)
    .map(([classId, value]) => {
      const meta = ASSET_CLASS_META[classId] || ASSET_CLASS_META.outros;
      return {
        id: classId,
        label: meta.label,
        color: meta.color,
        value: roundMoney(value),
        pct: computeSharePct(value, roundedCurrent),
      };
    })
    .sort((a, b) => b.value - a.value);

  const byInstitution = Array.from(institutionTotals.entries())
    .filter(([, value]) => value > 0)
    .map(([label, value]) => ({
      label,
      value: roundMoney(value),
      pct: computeSharePct(value, roundedCurrent),
    }))
    .sort((a, b) => b.value - a.value);

  return {
    count: safeInvestments.length,
    totalCurrentValue: roundedCurrent,
    totalInvested: roundedInvested,
    totalReturnAmount,
    totalReturnPct,
    monthDeposits: roundMoney(monthDeposits),
    monthWithdrawals: roundMoney(monthWithdrawals),
    monthDividends: roundMoney(monthDividends),
    byClass,
    byInstitution,
  };
}

/**
 * Compares current class allocation against target percentages and computes rebalancing guidance.
 */
export function calculateRebalancingSuggestions(
  portfolioSummary,
  targetAllocations = DEFAULT_ALLOCATION_TARGETS
) {
  const totalValue = sanitizeNonNegative(portfolioSummary?.totalCurrentValue);
  const currentByClass = new Map();
  for (const entry of resolveArray(portfolioSummary?.byClass)) {
    currentByClass.set(entry.id, entry);
  }

  const rows = [];
  let totalTargetPct = 0;

  for (const assetClass of ASSET_CLASSES) {
    const targetPct = sanitizePercent(targetAllocations?.[assetClass.id]);
    totalTargetPct += targetPct;
    const currentEntry = currentByClass.get(assetClass.id);
    const currentValue = sanitizeNonNegative(currentEntry?.value);
    const actualPct = computeSharePct(currentValue, totalValue);

    if (targetPct === 0 && currentValue === 0) continue;

    const deltaPct = roundMoney(actualPct - targetPct);
    const targetValue = roundMoney((totalValue * targetPct) / 100);
    const gapAmount = roundMoney(targetValue - currentValue);

    rows.push({
      id: assetClass.id,
      label: assetClass.label,
      color: assetClass.color,
      actualPct,
      targetPct,
      deltaPct,
      currentValue,
      targetValue,
      gapAmount,
      status: resolveRebalanceStatus(deltaPct),
    });
  }

  return {
    totalTargetPct: roundMoney(totalTargetPct),
    isTargetSumValid: Math.abs(totalTargetPct - 100) < 0.01,
    rows,
  };
}

function resolveValidAssetClass(rawClass) {
  if (VALID_ASSET_CLASSES.has(rawClass)) return rawClass;
  return 'renda_fixa';
}

function resolveValidLiquidity(rawLiquidity) {
  if (VALID_LIQUIDITY.has(rawLiquidity)) return rawLiquidity;
  return 'diaria';
}

function resolveValidMovementType(rawType) {
  if (VALID_MOVEMENT_TYPES.has(rawType)) return rawType;
  return 'deposit';
}

function resolveOptionalIsoDate(rawDate) {
  const trimmed = String(rawDate || '').trim().slice(0, 10);
  if (isValidIsoDate(trimmed)) return trimmed;
  return '';
}

function resolveRequiredIsoDate(rawDate) {
  const trimmed = String(rawDate || '').trim().slice(0, 10);
  if (isValidIsoDate(trimmed)) return trimmed;
  return toIsoDate(new Date());
}

function sanitizeNonNegative(raw) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return roundMoney(parsed);
}

function sanitizeQuantity(raw) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.round(parsed * 1e8) / 1e8;
}

function sanitizePercent(raw) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (parsed > 100) return 100;
  return roundMoney(parsed);
}

function computeRemainingRatio(previousCurrent, nextCurrent) {
  if (previousCurrent <= 0) return 0;
  return nextCurrent / previousCurrent;
}

function computeReturnPct(returnAmount, investedAmount) {
  if (investedAmount <= 0) return 0;
  return roundMoney((returnAmount / investedAmount) * 100);
}

function computeSharePct(part, total) {
  if (total <= 0) return 0;
  return roundMoney((part / total) * 100);
}

function resolveRebalanceStatus(deltaPct) {
  if (deltaPct <= -3) return 'underweight';
  if (deltaPct >= 3) return 'overweight';
  return 'balanced';
}

function resolveArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}
