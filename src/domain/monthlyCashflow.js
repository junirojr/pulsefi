import { FUNDING_SOURCES } from './constants';
import {
  convertToBRL,
  isValidIsoDate,
  toIsoDate,
} from './subscriptions';

const MAX_AMOUNT = 100000000;
const VALID_INCOME_STATUSES = new Set(['expected', 'received']);
const VALID_BILL_STATUSES = new Set(['pending', 'paid', 'overdue']);
const VALID_FUNDING_SOURCES = new Set(FUNDING_SOURCES);
const MONTH_KEY_PATTERN = /^\d{4}-\d{2}$/;

export function getCurrentMonthKey(referenceDate = new Date()) {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function shiftMonthKey(monthKey, deltaMonths) {
  const [year, month] = parseMonthKey(monthKey);
  const shifted = new Date(year, month - 1 + deltaMonths, 1);
  return getCurrentMonthKey(shifted);
}

export function parseMonthKey(monthKey) {
  if (typeof monthKey === 'string' && MONTH_KEY_PATTERN.test(monthKey)) {
    const [year, month] = monthKey.split('-').map(Number);
    return [year, month];
  }
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1];
}

export function generateClientUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const hex = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .slice(1);
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-a${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

export function normalizeExpectedIncome(rawRecord) {
  const fallbackDate = toIsoDate(new Date());
  const rawDate = rawRecord.expectedDate || rawRecord.expected_date;
  const rawSource = rawRecord.fundingSource || rawRecord.funding_source;
  const rawRecurring = rawRecord.isRecurring ?? rawRecord.is_recurring;
  const rawSettledId =
    rawRecord.settledTransactionId ?? rawRecord.settled_transaction_id ?? null;

  return {
    id: rawRecord.id || generateClientUuid(),
    description: String(rawRecord.description || '').trim().slice(0, 120),
    amount: sanitizePositiveAmount(rawRecord.amount),
    expectedDate: resolveCivilDate(rawDate, fallbackDate),
    fundingSource: resolveFundingSource(rawSource),
    status: resolveIncomeStatus(rawRecord.status),
    isRecurring: Boolean(rawRecurring),
    settledTransactionId: rawSettledId,
  };
}

export function normalizePayableBill(rawRecord) {
  const fallbackDate = toIsoDate(new Date());
  const rawDate = rawRecord.dueDate || rawRecord.due_date;
  const rawCardMeta = rawRecord.cardMeta ?? rawRecord.card_meta ?? '';
  const rawRecurring = rawRecord.isRecurring ?? rawRecord.is_recurring;
  const rawSettledId =
    rawRecord.settledTransactionId ?? rawRecord.settled_transaction_id ?? null;

  return {
    id: rawRecord.id || generateClientUuid(),
    name: String(rawRecord.name || '').trim().slice(0, 120),
    amount: sanitizePositiveAmount(rawRecord.amount),
    dueDate: resolveCivilDate(rawDate, fallbackDate),
    category: resolveBillCategory(rawRecord.category),
    cardMeta: String(rawCardMeta || '').trim().slice(0, 80),
    status: resolveBillStatus(rawRecord.status),
    isRecurring: Boolean(rawRecurring),
    notes: String(rawRecord.notes || '').trim().slice(0, 500),
    settledTransactionId: rawSettledId,
  };
}

export function resolveEffectiveBillStatus(bill, todayIso = toIsoDate(new Date())) {
  if (bill.status === 'paid') return 'paid';
  if (isValidIsoDate(bill.dueDate) && bill.dueDate < todayIso) return 'overdue';
  return 'pending';
}

export function filterIncomesByMonth(incomes, targetMonth) {
  return incomes
    .filter(
      (income) =>
        isValidIsoDate(income.expectedDate) &&
        income.expectedDate.slice(0, 7) === targetMonth
    )
    .sort((first, second) => first.expectedDate.localeCompare(second.expectedDate));
}

export function filterBillsByMonth(bills, targetMonth, todayIso = toIsoDate(new Date())) {
  return bills
    .filter(
      (bill) =>
        isValidIsoDate(bill.dueDate) && bill.dueDate.slice(0, 7) === targetMonth
    )
    .map((bill) => ({
      ...bill,
      effectiveStatus: resolveEffectiveBillStatus(bill, todayIso),
    }))
    .sort((first, second) => {
      const priorityDelta =
        resolveBillSortWeight(first.effectiveStatus) -
        resolveBillSortWeight(second.effectiveStatus);
      if (priorityDelta !== 0) return priorityDelta;
      return first.dueDate.localeCompare(second.dueDate);
    });
}

/**
 * Computes active subscriptions charged in the selected month (cash basis).
 * - Excludes paused subscriptions.
 * - Annual subscriptions are included ONLY in their actual billing month (no /12 split).
 */
export function selectSubscriptionsForMonth(subscriptions, targetMonth, usdRate) {
  const [, targetMonthNumber] = parseMonthKey(targetMonth);
  const matched = [];

  for (const subscription of subscriptions) {
    if (subscription.status === 'paused') continue;

    if (subscription.cycle === 'annual') {
      if (!isValidIsoDate(subscription.dueDate)) continue;
      const dueMonthNumber = Number(subscription.dueDate.slice(5, 7));
      if (dueMonthNumber !== targetMonthNumber) continue;
    }

    const brlCharge = convertToBRL(
      subscription.price,
      subscription.currency,
      usdRate
    );
    matched.push({
      ...subscription,
      brlCharge: roundMoney(brlCharge),
    });
  }

  return matched;
}

/**
 * Core Wave 1 formula: Projected Surplus ("Sobra Prevista") for a given YYYY-MM month.
 */
export function calculateMonthlySurplus({
  expectedIncomes,
  payableBills,
  subscriptions,
  transactions = [],
  debtInstallments = [],
  debts = [],
  targetMonth,
  usdRate,
  todayIso = toIsoDate(new Date()),
}) {
  const monthIncomes = filterIncomesByMonth(expectedIncomes, targetMonth);
  const monthBills = filterBillsByMonth(payableBills, targetMonth, todayIso);
  const monthSubscriptions = selectSubscriptionsForMonth(
    subscriptions,
    targetMonth,
    usdRate
  );

  const debtDirectionById = buildDebtDirectionMap(debts);

  let totalExpectedIncome = 0;
  let receivedIncome = 0;
  let pendingIncome = 0;

  for (const income of monthIncomes) {
    totalExpectedIncome += income.amount;
    if (income.status === 'received') {
      receivedIncome += income.amount;
      continue;
    }
    if (!income.settledTransactionId) {
      pendingIncome += income.amount;
    }
  }

  let totalPayableBills = 0;
  let paidBills = 0;
  let pendingBills = 0;
  let overdueCount = 0;

  for (const bill of monthBills) {
    totalPayableBills += bill.amount;
    if (bill.effectiveStatus === 'paid') {
      paidBills += bill.amount;
      continue;
    }
    if (bill.effectiveStatus === 'overdue') {
      overdueCount += 1;
    }
    if (!bill.settledTransactionId) {
      pendingBills += bill.amount;
    }
  }

  // Wave 3: Formal "owe" debt installments due in targetMonth enter commitments.
  let totalDebtInstallments = 0;
  let paidDebtInstallments = 0;
  let pendingDebtInstallments = 0;
  let debtInstallmentCount = 0;
  let overdueDebtInstallmentCount = 0;

  for (const installment of debtInstallments) {
    if (!isValidIsoDate(installment.dueDate)) continue;
    if (installment.dueDate.slice(0, 7) !== targetMonth) continue;

    const direction = resolveInstallmentDirection(installment, debtDirectionById);
    if (direction === 'owed') continue;

    const amount = Number(installment.amount) || 0;
    totalDebtInstallments += amount;
    debtInstallmentCount += 1;

    if (installment.status === 'paid') {
      paidDebtInstallments += amount;
      continue;
    }
    if (installment.dueDate < todayIso) {
      overdueDebtInstallmentCount += 1;
    }
    if (!installment.settledTransactionId) {
      pendingDebtInstallments += amount;
    }
  }

  // Wave 2 + Wave 3 Anti-Double-Counting Rule:
  // Only count realized transactions NOT already linked to a PayableBill,
  // ExpectedIncome, or formal DebtInstallment.
  let unlinkedExpenses = 0;
  let unlinkedIncomes = 0;
  for (const tx of transactions) {
    if (!isValidIsoDate(tx.occurredDate)) continue;
    if (tx.occurredDate.slice(0, 7) !== targetMonth) continue;
    const isLinkedCommitmentExpense = Boolean(
      tx.payableBillId || tx.debtInstallmentId
    );
    if (tx.type === 'expense' && !isLinkedCommitmentExpense) {
      unlinkedExpenses += Number(tx.amount) || 0;
      continue;
    }
    if (tx.type === 'income' && !tx.expectedIncomeId) {
      unlinkedIncomes += Number(tx.amount) || 0;
    }
  }

  const totalActiveSubscriptions = monthSubscriptions.reduce(
    (sum, subscription) => sum + subscription.brlCharge,
    0
  );

  const combinedIncome = totalExpectedIncome + unlinkedIncomes;
  const totalCommitments =
    totalActiveSubscriptions +
    totalPayableBills +
    totalDebtInstallments +
    unlinkedExpenses;
  const projectedSurplus = combinedIncome - totalCommitments;
  const marginRatio = computeMarginRatio(projectedSurplus, combinedIncome);
  const surplusTone = resolveSurplusTone(
    combinedIncome,
    projectedSurplus,
    marginRatio
  );

  return {
    targetMonth,
    totalExpectedIncome: roundMoney(combinedIncome),
    receivedIncome: roundMoney(receivedIncome + unlinkedIncomes),
    pendingIncome: roundMoney(pendingIncome),
    unlinkedIncomes: roundMoney(unlinkedIncomes),
    totalActiveSubscriptions: roundMoney(totalActiveSubscriptions),
    totalPayableBills: roundMoney(totalPayableBills),
    totalDebtInstallments: roundMoney(totalDebtInstallments),
    paidDebtInstallments: roundMoney(paidDebtInstallments),
    pendingDebtInstallments: roundMoney(pendingDebtInstallments),
    debtInstallmentCount,
    overdueDebtInstallmentCount,
    unlinkedExpenses: roundMoney(unlinkedExpenses),
    paidBills: roundMoney(paidBills),
    pendingBills: roundMoney(pendingBills),
    overdueCount: overdueCount + overdueDebtInstallmentCount,
    totalCommitments: roundMoney(totalCommitments),
    projectedSurplus: roundMoney(projectedSurplus),
    marginRatio,
    marginPercent: resolveMarginPercent(marginRatio),
    surplusTone,
    incomeCount: monthIncomes.length,
    billCount: monthBills.length,
    subscriptionCount: monthSubscriptions.length,
  };
}

/**
 * Clones recurring incomes and payable bills from sourceMonth into targetMonth,
 * clamping invalid month-end days (e.g., day 31 -> Feb 28/29) and resetting statuses.
 */
export function cloneRecurringItemsForMonth({
  expectedIncomes,
  payableBills,
  sourceMonth,
  targetMonth,
}) {
  const [targetYear, targetMonthNumber] = parseMonthKey(targetMonth);
  const daysInTargetMonth = new Date(targetYear, targetMonthNumber, 0).getDate();

  const clonedIncomes = filterIncomesByMonth(expectedIncomes, sourceMonth)
    .filter((income) => income.isRecurring)
    .map((income) => {
      const sourceDay = Number(income.expectedDate.slice(8, 10));
      const clampedDay = String(Math.min(sourceDay, daysInTargetMonth)).padStart(
        2,
        '0'
      );
      return normalizeExpectedIncome({
        ...income,
        id: generateClientUuid(),
        expectedDate: `${targetMonth}-${clampedDay}`,
        status: 'expected',
        settledTransactionId: null,
      });
    });

  const clonedBills = filterBillsByMonth(payableBills, sourceMonth)
    .filter((bill) => bill.isRecurring)
    .map((bill) => {
      const sourceDay = Number(bill.dueDate.slice(8, 10));
      const clampedDay = String(Math.min(sourceDay, daysInTargetMonth)).padStart(
        2,
        '0'
      );
      return normalizePayableBill({
        ...bill,
        id: generateClientUuid(),
        dueDate: `${targetMonth}-${clampedDay}`,
        status: 'pending',
        settledTransactionId: null,
      });
    });

  return {
    clonedIncomes,
    clonedBills,
  };
}

/**
 * Builds a unified calendar month combining Subscriptions, Payable Bills, and Expected Incomes
 * with per-day net cashflow totals.
 */
export function buildUnifiedCalendarMonth({
  subscriptions,
  payableBills,
  expectedIncomes,
  year,
  monthIndex,
  usdRate,
  todayIso = toIsoDate(new Date()),
}) {
  const targetMonth = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const leadingEmptyDays = firstDayOfMonth.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const eventsByDay = new Map();

  const appendDayEvent = (dayNumber, eventItem) => {
    const existing = eventsByDay.get(dayNumber) || [];
    existing.push(eventItem);
    eventsByDay.set(dayNumber, existing);
  };

  const monthSubscriptions = selectSubscriptionsForMonth(
    subscriptions,
    targetMonth,
    usdRate
  );
  for (const subscription of monthSubscriptions) {
    if (!isValidIsoDate(subscription.dueDate)) continue;
    const dueDay = Number(subscription.dueDate.slice(8, 10));
    const clampedDay = Math.min(dueDay, daysInMonth);
    appendDayEvent(clampedDay, {
      id: `sub_${subscription.id}`,
      kind: 'subscription',
      title: subscription.name,
      subtitle: `${subscription.cardMeta} • ${subscription.category}`,
      amountBrl: subscription.brlCharge,
      signedAmountBrl: -subscription.brlCharge,
      status: subscription.status,
      raw: subscription,
    });
  }

  const monthBills = filterBillsByMonth(payableBills, targetMonth, todayIso);
  for (const bill of monthBills) {
    const dueDay = Number(bill.dueDate.slice(8, 10));
    const clampedDay = Math.min(dueDay, daysInMonth);
    appendDayEvent(clampedDay, {
      id: `bill_${bill.id}`,
      kind: 'bill',
      title: bill.name,
      subtitle: buildBillSubtitle(bill),
      amountBrl: bill.amount,
      signedAmountBrl: -bill.amount,
      status: bill.effectiveStatus,
      raw: bill,
    });
  }

  const monthIncomes = filterIncomesByMonth(expectedIncomes, targetMonth);
  for (const income of monthIncomes) {
    const expectedDay = Number(income.expectedDate.slice(8, 10));
    const clampedDay = Math.min(expectedDay, daysInMonth);
    appendDayEvent(clampedDay, {
      id: `inc_${income.id}`,
      kind: 'income',
      title: income.description,
      subtitle: income.fundingSource,
      amountBrl: income.amount,
      signedAmountBrl: income.amount,
      status: income.status,
      raw: income,
    });
  }

  const days = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const events = eventsByDay.get(day) || [];
    let incomeTotalBrl = 0;
    let expenseTotalBrl = 0;

    for (const item of events) {
      if (item.kind === 'income') {
        incomeTotalBrl += item.amountBrl;
        continue;
      }
      expenseTotalBrl += item.amountBrl;
    }

    const isoDate = `${targetMonth}-${String(day).padStart(2, '0')}`;
    days.push({
      day,
      isoDate,
      events,
      incomeTotalBrl: roundMoney(incomeTotalBrl),
      expenseTotalBrl: roundMoney(expenseTotalBrl),
      netBrl: roundMoney(incomeTotalBrl - expenseTotalBrl),
    });
  }

  return {
    year,
    monthIndex,
    targetMonth,
    leadingEmptyDays,
    daysInMonth,
    days,
  };
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function sanitizePositiveAmount(rawAmount) {
  const parsed = Number(rawAmount);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (parsed > MAX_AMOUNT) return MAX_AMOUNT;
  return roundMoney(parsed);
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function resolveCivilDate(candidateDate, fallbackDate) {
  if (isValidIsoDate(candidateDate)) return candidateDate;
  return fallbackDate;
}

function resolveFundingSource(rawSource) {
  if (VALID_FUNDING_SOURCES.has(rawSource)) return rawSource;
  return 'Salário';
}

function resolveIncomeStatus(rawStatus) {
  if (VALID_INCOME_STATUSES.has(rawStatus)) return rawStatus;
  return 'expected';
}

function resolveBillStatus(rawStatus) {
  if (VALID_BILL_STATUSES.has(rawStatus)) return rawStatus;
  return 'pending';
}

function resolveBillCategory(rawCategory) {
  if (typeof rawCategory !== 'string') return 'Outros';
  const trimmed = rawCategory.trim().slice(0, 60);
  if (!trimmed) return 'Outros';
  return trimmed;
}

function resolveBillSortWeight(effectiveStatus) {
  if (effectiveStatus === 'overdue') return 0;
  if (effectiveStatus === 'pending') return 1;
  return 2;
}

function computeMarginRatio(projectedSurplus, totalExpectedIncome) {
  if (totalExpectedIncome <= 0) return null;
  return projectedSurplus / totalExpectedIncome;
}

function resolveMarginPercent(marginRatio) {
  if (marginRatio === null) return null;
  return Math.round(marginRatio * 100);
}

function resolveSurplusTone(totalExpectedIncome, projectedSurplus, marginRatio) {
  if (totalExpectedIncome <= 0) return 'no_income';
  if (projectedSurplus < 0) return 'deficit';
  if (marginRatio !== null && marginRatio < 0.15) return 'tight';
  return 'healthy';
}

function buildBillSubtitle(bill) {
  if (bill.cardMeta) return `${bill.cardMeta} • ${bill.category}`;
  return bill.category;
}

function buildDebtDirectionMap(debts) {
  const map = new Map();
  if (!Array.isArray(debts)) return map;
  for (const debt of debts) {
    map.set(debt.id, debt.direction || 'owe');
  }
  return map;
}

function resolveInstallmentDirection(installment, debtDirectionById) {
  if (debtDirectionById.has(installment.debtId)) {
    return debtDirectionById.get(installment.debtId);
  }
  if (installment.direction) return installment.direction;
  return 'owe';
}
