/**
 * Pure domain logic for Month-over-Month category spending comparison
 * and anomaly/savings alerts.
 * Free of React and browser API dependencies.
 */

export function calculateMonthOverMonthComparison({
  transactions = [],
  selectedMonth,
}) {
  const previousMonth = stepMonthIso(selectedMonth, -1);
  const currentByCat = new Map();
  const previousByCat = new Map();
  let currentTotal = 0;
  let previousTotal = 0;

  for (const tx of transactions) {
    if (tx?.type !== 'expense') continue;
    const txMonth = String(tx?.occurredDate || '').slice(0, 7);
    const amount = Number(tx?.amount) || 0;
    const category = String(tx?.category || 'Outros');

    if (txMonth === selectedMonth) {
      currentTotal += amount;
      currentByCat.set(category, (currentByCat.get(category) || 0) + amount);
      continue;
    }
    if (txMonth === previousMonth) {
      previousTotal += amount;
      previousByCat.set(category, (previousByCat.get(category) || 0) + amount);
    }
  }

  const allCategories = new Set([
    ...currentByCat.keys(),
    ...previousByCat.keys(),
  ]);

  const deltas = [];
  for (const category of allCategories) {
    const currentAmount = roundMoney(currentByCat.get(category) || 0);
    const previousAmount = roundMoney(previousByCat.get(category) || 0);
    const diff = roundMoney(currentAmount - previousAmount);
    if (Math.abs(diff) < 1) continue;

    const percentChange = computePercentChange(currentAmount, previousAmount);
    deltas.push({
      category,
      currentAmount,
      previousAmount,
      diff,
      percentChange,
      direction: resolveDeltaDirection(diff),
    });
  }

  const topIncreases = deltas
    .filter((item) => item.diff > 0)
    .sort((a, b) => b.diff - a.diff)
    .slice(0, 3);

  const topSavings = deltas
    .filter((item) => item.diff < 0)
    .sort((a, b) => a.diff - b.diff)
    .slice(0, 3);

  const overallDiff = roundMoney(currentTotal - previousTotal);
  const overallPercent = computePercentChange(currentTotal, previousTotal);

  return {
    selectedMonth,
    previousMonth,
    hasComparisonData: currentTotal > 0 && previousTotal > 0,
    currentTotal: roundMoney(currentTotal),
    previousTotal: roundMoney(previousTotal),
    overallDiff,
    overallPercent,
    topIncreases,
    topSavings,
  };
}

function stepMonthIso(yearMonth, deltaMonths) {
  const match = String(yearMonth || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return '';
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1 + deltaMonths, 1)
  );
  return date.toISOString().slice(0, 7);
}

function computePercentChange(current, previous) {
  if (previous <= 0) {
    if (current > 0) return 100;
    return 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function resolveDeltaDirection(diff) {
  if (diff > 0) return 'up';
  if (diff < 0) return 'down';
  return 'flat';
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
