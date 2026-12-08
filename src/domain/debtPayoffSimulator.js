/**
 * Pure domain debt payoff simulator supporting Snowball (smallest balance first)
 * and Avalanche (highest monthly weight / installment first) strategies.
 * Free of React and browser API dependencies.
 */

const MAX_SIMULATION_MONTHS = 180;

/**
 * Simulates baseline vs. accelerated payoff for active formal/informal debts.
 */
export function simulateDebtPayoff({
  debts = [],
  debtInstallments = [],
  debtEntries = [],
  extraMonthlyPayment = 0,
  strategy = 'snowball',
  startDateIso = new Date().toISOString().slice(0, 10),
}) {
  const safeExtra = sanitizePositive(extraMonthlyPayment);
  const activeDebts = buildActiveDebtSnapshots(debts, debtInstallments, debtEntries);

  if (activeDebts.length === 0) {
    return {
      hasActiveDebts: false,
      totalRemainingBalance: 0,
      monthlyMinimumTotal: 0,
      baselineMonths: 0,
      acceleratedMonths: 0,
      monthsSaved: 0,
      baselinePayoffDate: '',
      acceleratedPayoffDate: '',
      payoffOrder: [],
    };
  }

  const totalRemainingBalance = roundMoney(
    activeDebts.reduce((sum, item) => sum + item.balance, 0)
  );
  const monthlyMinimumTotal = roundMoney(
    activeDebts.reduce((sum, item) => sum + item.monthlyPayment, 0)
  );

  const baseline = runMonthlySimulation(activeDebts, 0, strategy);
  const accelerated = runMonthlySimulation(activeDebts, safeExtra, strategy);

  return {
    hasActiveDebts: true,
    totalRemainingBalance,
    monthlyMinimumTotal,
    baselineMonths: baseline.months,
    acceleratedMonths: accelerated.months,
    monthsSaved: Math.max(0, baseline.months - accelerated.months),
    baselinePayoffDate: addMonthsIso(startDateIso, baseline.months),
    acceleratedPayoffDate: addMonthsIso(startDateIso, accelerated.months),
    payoffOrder: accelerated.payoffOrder.map((entry) => ({
      ...entry,
      payoffDate: addMonthsIso(startDateIso, entry.paidOffAtMonth),
    })),
  };
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function buildActiveDebtSnapshots(debts, debtInstallments, debtEntries) {
  const installmentsByDebt = new Map();
  for (const inst of debtInstallments) {
    if (inst?.status === 'paid') continue;
    const list = installmentsByDebt.get(inst.debtId) || [];
    list.push(inst);
    installmentsByDebt.set(inst.debtId, list);
  }

  const entriesByDebt = new Map();
  for (const entry of debtEntries) {
    const list = entriesByDebt.get(entry.debtId) || [];
    list.push(entry);
    entriesByDebt.set(entry.debtId, list);
  }

  const snapshots = [];
  for (const debt of debts) {
    if (debt?.direction !== 'owe') continue;

    if (debt.kind === 'formal') {
      const pending = installmentsByDebt.get(debt.id) || [];
      if (pending.length === 0) continue;
      const balance = roundMoney(
        pending.reduce((sum, inst) => sum + (Number(inst.amount) || 0), 0)
      );
      if (balance <= 0) continue;
      const avgInstallment = roundMoney(balance / pending.length);
      snapshots.push({
        id: debt.id,
        title: debt.title,
        balance,
        monthlyPayment: Math.max(1, avgInstallment),
        remainingInstallments: pending.length,
      });
      continue;
    }

    const entries = entriesByDebt.get(debt.id) || [];
    let balance = 0;
    for (const entry of entries) {
      const amount = Number(entry.amount) || 0;
      if (entry.entryType === 'payment') {
        balance -= amount;
        continue;
      }
      balance += amount;
    }
    if (balance <= 0) continue;

    snapshots.push({
      id: debt.id,
      title: debt.title,
      balance: roundMoney(balance),
      monthlyPayment: roundMoney(Math.max(50, balance / 12)),
      remainingInstallments: 12,
    });
  }

  return snapshots;
}

function runMonthlySimulation(initialDebts, extraMonthly, strategy) {
  const working = initialDebts.map((item) => ({
    ...item,
    remaining: item.balance,
    paidOffAtMonth: 0,
  }));

  let month = 0;
  let freedMinimums = 0;
  const payoffOrder = [];

  while (hasRemainingBalance(working) && month < MAX_SIMULATION_MONTHS) {
    month += 1;

    for (const debt of working) {
      if (debt.remaining <= 0) continue;
      const payment = Math.min(debt.remaining, debt.monthlyPayment);
      debt.remaining = roundMoney(debt.remaining - payment);
      if (debt.remaining <= 0.01) {
        debt.remaining = 0;
        debt.paidOffAtMonth = month;
        freedMinimums += debt.monthlyPayment;
        payoffOrder.push({
          id: debt.id,
          title: debt.title,
          originalBalance: debt.balance,
          paidOffAtMonth: month,
        });
      }
    }

    let snowballPool = roundMoney(extraMonthly + freedMinimums);
    if (snowballPool <= 0) continue;

    const prioritized = sortTargetsByStrategy(working, strategy);
    for (const target of prioritized) {
      if (snowballPool <= 0) break;
      if (target.remaining <= 0) continue;
      const extraPayment = Math.min(target.remaining, snowballPool);
      target.remaining = roundMoney(target.remaining - extraPayment);
      snowballPool = roundMoney(snowballPool - extraPayment);
      if (target.remaining <= 0.01) {
        target.remaining = 0;
        target.paidOffAtMonth = month;
        freedMinimums += target.monthlyPayment;
        payoffOrder.push({
          id: target.id,
          title: target.title,
          originalBalance: target.balance,
          paidOffAtMonth: month,
        });
      }
    }
  }

  return { months: month, payoffOrder };
}

function sortTargetsByStrategy(debts, strategy) {
  const active = debts.filter((item) => item.remaining > 0);
  if (strategy === 'avalanche') {
    return active.sort((a, b) => b.monthlyPayment - a.monthlyPayment);
  }
  return active.sort((a, b) => a.remaining - b.remaining);
}

function hasRemainingBalance(debts) {
  return debts.some((item) => item.remaining > 0.01);
}

function addMonthsIso(baseIso, monthsToAdd) {
  const base = new Date(`${String(baseIso).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) return '';
  base.setUTCMonth(base.getUTCMonth() + monthsToAdd);
  return base.toISOString().slice(0, 7);
}

function sanitizePositive(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return roundMoney(num);
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
