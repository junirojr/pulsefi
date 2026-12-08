/**
 * Pure domain logic for Emergency Fund Thermometer (runway in months).
 * Compares liquid cash + liquid fixed-income investments against real monthly burn.
 * Free of React and browser API dependencies.
 */

const LIQUID_INVESTMENT_CLASSES = new Set(['renda_fixa', 'caixa']);

export function calculateEmergencyFundMetrics({
  bankAccounts = [],
  investments = [],
  transactions = [],
  payableBills = [],
  monthlySubscriptionsBrl = 0,
  selectedMonth,
  targetMonths = 6,
}) {
  const safeTargetMonths = clampTargetMonths(targetMonths);

  let liquidCash = 0;
  for (const account of bankAccounts) {
    if (!account?.includeInEmergency) continue;
    const bal = Number(account?.balance) || 0;
    if (bal > 0) liquidCash += bal;
  }

  let liquidInvestments = 0;
  for (const asset of investments) {
    if (!LIQUID_INVESTMENT_CLASSES.has(asset?.assetClass)) continue;
    const val = Number(asset?.currentValue) || 0;
    if (val > 0) liquidInvestments += val;
  }

  const totalReserve = roundMoney(liquidCash + liquidInvestments);
  const monthlyBurn = estimateMonthlyLivingCost({
    transactions,
    payableBills,
    monthlySubscriptionsBrl,
    selectedMonth,
  });

  const targetAmount = roundMoney(monthlyBurn * safeTargetMonths);
  const monthsCovered = computeMonthsCovered(totalReserve, monthlyBurn);
  const progressPercent = computeProgressPercent(totalReserve, targetAmount);
  const shortfall = roundMoney(Math.max(0, targetAmount - totalReserve));

  return {
    targetMonths: safeTargetMonths,
    liquidCash: roundMoney(liquidCash),
    liquidInvestments: roundMoney(liquidInvestments),
    totalReserve,
    monthlyBurn,
    targetAmount,
    monthsCovered,
    progressPercent,
    shortfall,
    status: resolveEmergencyStatus(monthsCovered, safeTargetMonths),
  };
}

function estimateMonthlyLivingCost({
  transactions,
  payableBills,
  monthlySubscriptionsBrl,
  selectedMonth,
}) {
  const monthlyTotals = new Map();
  for (const tx of transactions) {
    if (tx?.type !== 'expense') continue;
    const month = String(tx?.occurredDate || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    monthlyTotals.set(
      month,
      (monthlyTotals.get(month) || 0) + (Number(tx.amount) || 0)
    );
  }

  const recentMonths = Array.from(monthlyTotals.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 3);

  if (recentMonths.length > 0) {
    const sum = recentMonths.reduce((acc, entry) => acc + entry[1], 0);
    return roundMoney(sum / recentMonths.length);
  }

  let plannedBills = 0;
  for (const bill of payableBills) {
    if (String(bill?.dueDate || '').startsWith(selectedMonth)) {
      plannedBills += Number(bill?.amount) || 0;
    }
  }

  return roundMoney(plannedBills + (Number(monthlySubscriptionsBrl) || 0));
}

function clampTargetMonths(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num < 1) return 6;
  if (num > 24) return 24;
  return num;
}

function computeMonthsCovered(reserve, monthlyBurn) {
  if (monthlyBurn <= 0) return 0;
  return Math.round((reserve / monthlyBurn) * 10) / 10;
}

function computeProgressPercent(reserve, targetAmount) {
  if (targetAmount <= 0) return 0;
  return Math.min(100, Math.round((reserve / targetAmount) * 1000) / 10);
}

function resolveEmergencyStatus(monthsCovered, targetMonths) {
  if (monthsCovered >= targetMonths) return 'secure';
  if (monthsCovered >= targetMonths * 0.5) return 'building';
  return 'vulnerable';
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
