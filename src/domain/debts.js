import { generateClientUuid, parseMonthKey } from './monthlyCashflow';
import { isValidIsoDate, toIsoDate } from './subscriptions';

const MAX_DEBT_AMOUNT = 100000000;
const MAX_INSTALLMENTS_COUNT = 360;
const VALID_DEBT_KINDS = new Set(['formal', 'informal']);
const VALID_DEBT_DIRECTIONS = new Set(['owe', 'owed']);
const VALID_INSTALLMENT_STATUSES = new Set(['pending', 'paid']);
const VALID_DEBT_ENTRY_TYPES = new Set(['charge', 'payment']);

export function normalizeCounterparty(rawRecord) {
  const rawPhoneOrPix = rawRecord.phoneOrPix ?? rawRecord.phone_or_pix ?? '';

  return {
    id: rawRecord.id || generateClientUuid(),
    name: String(rawRecord.name || '').trim().slice(0, 120),
    phoneOrPix: String(rawPhoneOrPix || '').trim().slice(0, 120),
    notes: String(rawRecord.notes || '').trim().slice(0, 500),
  };
}

export function normalizeDebt(rawRecord) {
  const fallbackDate = toIsoDate(new Date());
  const rawCounterpartyId =
    rawRecord.counterpartyId ?? rawRecord.counterparty_id ?? '';
  const rawTotalAmount = rawRecord.totalAmount ?? rawRecord.total_amount ?? 0;
  const rawInstallmentsCount =
    rawRecord.installmentsCount ?? rawRecord.installments_count ?? 1;
  const rawFirstDueDate = rawRecord.firstDueDate || rawRecord.first_due_date;
  const kind = resolveDebtKind(rawRecord.kind);

  return {
    id: rawRecord.id || generateClientUuid(),
    counterpartyId: String(rawCounterpartyId || '').trim(),
    kind,
    direction: resolveDebtDirection(rawRecord.direction),
    title: String(rawRecord.title || '').trim().slice(0, 120),
    totalAmount: sanitizeNonNegativeAmount(rawTotalAmount),
    installmentsCount: resolveInstallmentsCount(kind, rawInstallmentsCount),
    firstDueDate: resolveCivilDate(rawFirstDueDate, fallbackDate),
    notes: String(rawRecord.notes || '').trim().slice(0, 500),
  };
}

export function normalizeDebtInstallment(rawRecord) {
  const fallbackDate = toIsoDate(new Date());
  const rawDebtId = rawRecord.debtId ?? rawRecord.debt_id ?? '';
  const rawNumber =
    rawRecord.installmentNumber ?? rawRecord.installment_number ?? 1;
  const rawTotal =
    rawRecord.totalInstallments ?? rawRecord.total_installments ?? rawNumber;
  const rawDueDate = rawRecord.dueDate || rawRecord.due_date;
  const rawPaidAt = rawRecord.paidAt ?? rawRecord.paid_at ?? null;
  const rawSettledId =
    rawRecord.settledTransactionId ?? rawRecord.settled_transaction_id ?? null;

  const installmentNumber = sanitizePositiveInt(rawNumber, 1, MAX_INSTALLMENTS_COUNT);
  const totalInstallments = sanitizePositiveInt(
    rawTotal,
    installmentNumber,
    MAX_INSTALLMENTS_COUNT
  );
  const status = resolveInstallmentStatus(rawRecord.status);

  return {
    id: rawRecord.id || generateClientUuid(),
    debtId: String(rawDebtId || '').trim(),
    installmentNumber,
    totalInstallments: Math.max(installmentNumber, totalInstallments),
    amount: sanitizePositiveAmount(rawRecord.amount),
    dueDate: resolveCivilDate(rawDueDate, fallbackDate),
    status,
    paidAt: resolveOptionalPaidDate(status, rawPaidAt),
    settledTransactionId: rawSettledId,
  };
}

export function normalizeDebtEntry(rawRecord) {
  const fallbackDate = toIsoDate(new Date());
  const rawDebtId = rawRecord.debtId ?? rawRecord.debt_id ?? '';
  const rawEntryType = rawRecord.entryType ?? rawRecord.entry_type;
  const rawOccurredDate = rawRecord.occurredDate || rawRecord.occurred_date;
  const rawSettledId =
    rawRecord.settledTransactionId ?? rawRecord.settled_transaction_id ?? null;

  return {
    id: rawRecord.id || generateClientUuid(),
    debtId: String(rawDebtId || '').trim(),
    entryType: resolveDebtEntryType(rawEntryType),
    amount: sanitizePositiveAmount(rawRecord.amount),
    occurredDate: resolveCivilDate(rawOccurredDate, fallbackDate),
    notes: String(rawRecord.notes || '').trim().slice(0, 500),
    settledTransactionId: rawSettledId,
  };
}

/**
 * Generates monthly installments for a formal debt, clamping month-end days
 * (e.g., Jan 31 -> Feb 28/29 -> Mar 31) and absorbing rounding cents in the final installment.
 */
export function generateFormalInstallments({
  debtId,
  totalAmount,
  installmentsCount,
  firstDueDate,
}) {
  const sanitizedTotal = sanitizePositiveAmount(totalAmount);
  const count = sanitizePositiveInt(installmentsCount, 1, MAX_INSTALLMENTS_COUNT);
  if (sanitizedTotal <= 0 || count <= 0) return [];

  const anchorDate = resolveCivilDate(firstDueDate, toIsoDate(new Date()));
  const anchorYear = Number(anchorDate.slice(0, 4));
  const anchorMonth = Number(anchorDate.slice(5, 7));
  const anchorDay = Number(anchorDate.slice(8, 10));

  const totalCents = Math.round(sanitizedTotal * 100);
  const baseCents = Math.floor(totalCents / count);
  const remainderCents = totalCents - baseCents * count;

  const installments = [];
  for (let index = 0; index < count; index += 1) {
    const dueDate = buildClampedMonthlyDate(
      anchorYear,
      anchorMonth,
      anchorDay,
      index
    );
    const installmentCents = resolveInstallmentCents(
      index,
      count,
      baseCents,
      remainderCents
    );

    installments.push(
      normalizeDebtInstallment({
        id: generateClientUuid(),
        debtId,
        installmentNumber: index + 1,
        totalInstallments: count,
        amount: roundMoney(installmentCents / 100),
        dueDate,
        status: 'pending',
        paidAt: null,
        settledTransactionId: null,
      })
    );
  }

  return installments;
}

export function resolveEffectiveInstallmentStatus(
  installment,
  todayIso = toIsoDate(new Date())
) {
  if (installment.status === 'paid') return 'paid';
  if (isValidIsoDate(installment.dueDate) && installment.dueDate < todayIso) {
    return 'overdue';
  }
  return 'pending';
}

export function filterInstallmentsByMonth(
  installments,
  debts,
  targetMonth,
  todayIso = toIsoDate(new Date())
) {
  const debtById = new Map();
  for (const debt of debts) {
    debtById.set(debt.id, debt);
  }

  return installments
    .filter(
      (item) =>
        isValidIsoDate(item.dueDate) && item.dueDate.slice(0, 7) === targetMonth
    )
    .map((item) => {
      const parentDebt = debtById.get(item.debtId) || null;
      return {
        ...item,
        debt: parentDebt,
        direction: resolveParentDirection(parentDebt),
        effectiveStatus: resolveEffectiveInstallmentStatus(item, todayIso),
      };
    })
    .sort((first, second) => {
      const weightDelta =
        resolveInstallmentSortWeight(first.effectiveStatus) -
        resolveInstallmentSortWeight(second.effectiveStatus);
      if (weightDelta !== 0) return weightDelta;
      const dateDelta = first.dueDate.localeCompare(second.dueDate);
      if (dateDelta !== 0) return dateDelta;
      return first.installmentNumber - second.installmentNumber;
    });
}

export function calculateFormalDebtProgress(installments) {
  let totalAmount = 0;
  let paidAmount = 0;
  let remainingAmount = 0;
  let paidCount = 0;
  let nextPendingInstallment = null;

  const sorted = [...installments].sort(
    (first, second) => first.installmentNumber - second.installmentNumber
  );

  for (const item of sorted) {
    totalAmount += item.amount;
    if (item.status === 'paid') {
      paidAmount += item.amount;
      paidCount += 1;
      continue;
    }
    remainingAmount += item.amount;
    if (!nextPendingInstallment) {
      nextPendingInstallment = item;
    }
  }

  const totalCount = sorted.length;
  const isSettled = totalCount > 0 && paidCount === totalCount;

  return {
    totalAmount: roundMoney(totalAmount),
    paidAmount: roundMoney(paidAmount),
    remainingAmount: roundMoney(remainingAmount),
    paidCount,
    totalCount,
    nextPendingInstallment,
    isSettled,
  };
}

/**
 * Computes open balance for an informal debt: sum(charges) - sum(payments).
 */
export function calculateInformalDebtBalance(entries) {
  let totalCharged = 0;
  let totalPaid = 0;

  for (const entry of entries) {
    if (entry.entryType === 'payment') {
      totalPaid += entry.amount;
      continue;
    }
    totalCharged += entry.amount;
  }

  const rawBalance = roundMoney(totalCharged - totalPaid);
  const openBalance = Math.max(0, rawBalance);
  const overpaidAmount = Math.max(0, roundMoney(-rawBalance));
  const isSettled = totalCharged > 0 && rawBalance <= 0;

  return {
    totalCharged: roundMoney(totalCharged),
    totalPaid: roundMoney(totalPaid),
    rawBalance,
    openBalance,
    overpaidAmount,
    isSettled,
  };
}

/**
 * Consolidates open "I owe" and "Owed to me" balances per counterparty and globally.
 */
export function calculateCounterpartyBalances({
  counterparties,
  debts,
  debtInstallments,
  debtEntries,
}) {
  const installmentsByDebt = groupByDebtId(debtInstallments);
  const entriesByDebt = groupByDebtId(debtEntries);

  const summaryMap = new Map();
  for (const person of counterparties) {
    summaryMap.set(person.id, {
      counterparty: person,
      totalOwe: 0,
      totalOwed: 0,
      netBalance: 0,
      debtCount: 0,
      openDebtCount: 0,
    });
  }

  for (const debt of debts) {
    const entry = summaryMap.get(debt.counterpartyId);
    if (!entry) continue;

    entry.debtCount += 1;
    const openAmount = resolveOpenDebtAmount(
      debt,
      installmentsByDebt.get(debt.id) || [],
      entriesByDebt.get(debt.id) || []
    );

    if (openAmount > 0) {
      entry.openDebtCount += 1;
    }

    if (debt.direction === 'owed') {
      entry.totalOwed += openAmount;
      continue;
    }
    entry.totalOwe += openAmount;
  }

  let globalOwe = 0;
  let globalOwed = 0;
  let totalOpenDebts = 0;

  const byCounterparty = Array.from(summaryMap.values())
    .map((item) => {
      const totalOwe = roundMoney(item.totalOwe);
      const totalOwed = roundMoney(item.totalOwed);
      const netBalance = roundMoney(totalOwed - totalOwe);

      globalOwe += totalOwe;
      globalOwed += totalOwed;
      totalOpenDebts += item.openDebtCount;

      return {
        ...item,
        totalOwe,
        totalOwed,
        netBalance,
      };
    })
    .sort((first, second) => {
      const firstExposure = Math.max(first.totalOwe, first.totalOwed);
      const secondExposure = Math.max(second.totalOwe, second.totalOwed);
      if (secondExposure !== firstExposure) return secondExposure - firstExposure;
      return first.counterparty.name.localeCompare(second.counterparty.name);
    });

  return {
    byCounterparty,
    overall: {
      totalOwe: roundMoney(globalOwe),
      totalOwed: roundMoney(globalOwed),
      netBalance: roundMoney(globalOwed - globalOwe),
      openDebtCount: totalOpenDebts,
      counterpartyCount: counterparties.length,
    },
  };
}

export function buildInstallmentTransactionDraft({
  installment,
  debt,
  counterparty,
  paidDate,
}) {
  const isOwedToMe = debt.direction === 'owed';
  const type = resolveSettledTransactionType(isOwedToMe);
  const personName = resolveCounterpartyDisplayName(counterparty);
  const label = `${debt.title} (${installment.installmentNumber}/${installment.totalInstallments}) — ${personName}`;

  return {
    type,
    description: label.slice(0, 120),
    amount: installment.amount,
    occurredDate: resolveCivilDate(
      paidDate,
      installment.dueDate || toIsoDate(new Date())
    ),
    category: 'Outros',
    accountName: 'Conta Principal',
    fundingSource: resolveSettledFundingSource(isOwedToMe),
    debtInstallmentId: installment.id,
    notes: `Parcela ${installment.installmentNumber}/${installment.totalInstallments} (${personName})`,
  };
}

export function buildInformalEntryTransactionDraft({
  entry,
  debt,
  counterparty,
}) {
  const isOwedToMe = debt.direction === 'owed';
  const type = resolveSettledTransactionType(isOwedToMe);
  const personName = resolveCounterpartyDisplayName(counterparty);
  const label = `Pagamento: ${debt.title} — ${personName}`;

  return {
    type,
    description: label.slice(0, 120),
    amount: entry.amount,
    occurredDate: entry.occurredDate,
    category: 'Outros',
    accountName: 'Conta Principal',
    fundingSource: resolveSettledFundingSource(isOwedToMe),
    debtEntryId: entry.id,
    notes: entry.notes || `Dívida informal com ${personName}`,
  };
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function buildClampedMonthlyDate(anchorYear, anchorMonth, anchorDay, monthOffset) {
  const targetStart = new Date(anchorYear, anchorMonth - 1 + monthOffset, 1);
  const targetYear = targetStart.getFullYear();
  const targetMonthNumber = targetStart.getMonth() + 1;
  const daysInTargetMonth = new Date(targetYear, targetMonthNumber, 0).getDate();
  const clampedDay = Math.min(anchorDay, daysInTargetMonth);
  const monthString = String(targetMonthNumber).padStart(2, '0');
  const dayString = String(clampedDay).padStart(2, '0');
  return `${targetYear}-${monthString}-${dayString}`;
}

function resolveInstallmentCents(index, count, baseCents, remainderCents) {
  if (index === count - 1) return baseCents + remainderCents;
  return baseCents;
}

function resolveOpenDebtAmount(debt, installments, entries) {
  if (debt.kind === 'informal') {
    return calculateInformalDebtBalance(entries).openBalance;
  }
  return calculateFormalDebtProgress(installments).remainingAmount;
}

function groupByDebtId(records) {
  const map = new Map();
  for (const record of records) {
    const existing = map.get(record.debtId) || [];
    existing.push(record);
    map.set(record.debtId, existing);
  }
  return map;
}

function resolveDebtKind(rawKind) {
  if (VALID_DEBT_KINDS.has(rawKind)) return rawKind;
  return 'formal';
}

function resolveDebtDirection(rawDirection) {
  if (VALID_DEBT_DIRECTIONS.has(rawDirection)) return rawDirection;
  return 'owe';
}

function resolveInstallmentStatus(rawStatus) {
  if (VALID_INSTALLMENT_STATUSES.has(rawStatus)) return rawStatus;
  return 'pending';
}

function resolveDebtEntryType(rawEntryType) {
  if (VALID_DEBT_ENTRY_TYPES.has(rawEntryType)) return rawEntryType;
  return 'charge';
}

function resolveInstallmentsCount(kind, rawCount) {
  if (kind === 'informal') return 1;
  return sanitizePositiveInt(rawCount, 1, MAX_INSTALLMENTS_COUNT);
}

function resolveOptionalPaidDate(status, rawPaidAt) {
  if (status !== 'paid') return null;
  if (isValidIsoDate(rawPaidAt)) return rawPaidAt;
  return null;
}

function resolveParentDirection(parentDebt) {
  if (parentDebt) return parentDebt.direction;
  return 'owe';
}

function resolveInstallmentSortWeight(effectiveStatus) {
  if (effectiveStatus === 'overdue') return 0;
  if (effectiveStatus === 'pending') return 1;
  return 2;
}

function resolveSettledTransactionType(isOwedToMe) {
  if (isOwedToMe) return 'income';
  return 'expense';
}

function resolveSettledFundingSource(isOwedToMe) {
  if (isOwedToMe) return 'Outros';
  return '';
}

function resolveCounterpartyDisplayName(counterparty) {
  if (counterparty && counterparty.name) return counterparty.name;
  return 'Pessoa';
}

function sanitizePositiveAmount(rawAmount) {
  const parsed = Number(rawAmount);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (parsed > MAX_DEBT_AMOUNT) return MAX_DEBT_AMOUNT;
  return roundMoney(parsed);
}

function sanitizeNonNegativeAmount(rawAmount) {
  const parsed = Number(rawAmount);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (parsed > MAX_DEBT_AMOUNT) return MAX_DEBT_AMOUNT;
  return roundMoney(parsed);
}

function sanitizePositiveInt(rawValue, fallbackValue, maxValue) {
  const parsed = Math.trunc(Number(rawValue));
  if (!Number.isFinite(parsed) || parsed < 1) return fallbackValue;
  if (parsed > maxValue) return maxValue;
  return parsed;
}

function resolveCivilDate(candidateDate, fallbackDate) {
  if (isValidIsoDate(candidateDate)) return candidateDate;
  return fallbackDate;
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

export { parseMonthKey };
