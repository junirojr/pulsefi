/**
 * Pure domain logic for automatic reconciliation between imported/recorded
 * ledger expenses and open payable bills or debt installments.
 * Free of React and browser API dependencies.
 */

const AMOUNT_TOLERANCE_RATIO = 0.02;

/**
 * Finds candidate matches linking unlinked expense transactions in selectedMonth
 * to pending payable bills or pending debt installments.
 */
export function findReconciliationMatches({
  transactions = [],
  payableBills = [],
  debts = [],
  debtInstallments = [],
  selectedMonth,
}) {
  const linkedTxIds = new Set();
  for (const bill of payableBills) {
    if (bill?.settledTransactionId) linkedTxIds.add(bill.settledTransactionId);
  }
  for (const inst of debtInstallments) {
    if (inst?.settledTransactionId) linkedTxIds.add(inst.settledTransactionId);
  }

  const candidateExpenses = transactions.filter(
    (tx) =>
      tx?.type === 'expense' &&
      String(tx?.occurredDate || '').startsWith(selectedMonth) &&
      !linkedTxIds.has(tx.id)
  );

  if (candidateExpenses.length === 0) return [];

  const debtMap = new Map();
  for (const debt of debts) {
    debtMap.set(debt.id, debt);
  }

  const matches = [];
  const usedTxIds = new Set();

  for (const bill of payableBills) {
    if (bill?.status === 'paid') continue;
    if (!String(bill?.dueDate || '').startsWith(selectedMonth)) continue;

    const bestTx = findBestMatchingTransaction(
      {
        label: bill.name,
        amount: Number(bill.amount) || 0,
        dueDate: bill.dueDate,
      },
      candidateExpenses,
      usedTxIds
    );
    if (!bestTx) continue;

    usedTxIds.add(bestTx.transaction.id);
    matches.push({
      id: `rec_bill_${bill.id}_${bestTx.transaction.id}`,
      targetKind: 'bill',
      targetId: bill.id,
      targetLabel: bill.name,
      targetAmount: Number(bill.amount) || 0,
      targetDueDate: bill.dueDate,
      bill,
      transaction: bestTx.transaction,
      confidence: bestTx.confidence,
    });
  }

  for (const inst of debtInstallments) {
    if (inst?.status === 'paid') continue;
    if (!String(inst?.dueDate || '').startsWith(selectedMonth)) continue;

    const parentDebt = debtMap.get(inst.debtId);
    if (!parentDebt || parentDebt.direction !== 'owe') continue;

    const bestTx = findBestMatchingTransaction(
      {
        label: parentDebt.title,
        amount: Number(inst.amount) || 0,
        dueDate: inst.dueDate,
      },
      candidateExpenses,
      usedTxIds
    );
    if (!bestTx) continue;

    usedTxIds.add(bestTx.transaction.id);
    matches.push({
      id: `rec_inst_${inst.id}_${bestTx.transaction.id}`,
      targetKind: 'installment',
      targetId: inst.id,
      targetLabel: `${parentDebt.title} (${inst.installmentNumber}/${inst.totalInstallments})`,
      targetAmount: Number(inst.amount) || 0,
      targetDueDate: inst.dueDate,
      installment: inst,
      debt: parentDebt,
      transaction: bestTx.transaction,
      confidence: bestTx.confidence,
    });
  }

  return matches.sort((a, b) => b.confidence - a.confidence);
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function findBestMatchingTransaction(target, expenses, usedTxIds) {
  if (target.amount <= 0) return null;

  const targetTokens = tokenizeLabel(target.label);
  let best = null;

  for (const tx of expenses) {
    if (usedTxIds.has(tx.id)) continue;

    const txAmount = Math.abs(Number(tx.amount) || 0);
    const diffRatio = Math.abs(txAmount - target.amount) / target.amount;
    if (diffRatio > AMOUNT_TOLERANCE_RATIO) continue;

    const txTokens = tokenizeLabel(tx.description);
    const overlap = computeTokenOverlap(targetTokens, txTokens);
    const isExactCents = Math.round(txAmount * 100) === Math.round(target.amount * 100);
    const dayDistance = computeDayDistance(target.dueDate, tx.occurredDate);

    if (!isExactCents && overlap === 0) continue;
    if (overlap === 0 && dayDistance > 5) continue;

    const confidence = computeMatchConfidence(isExactCents, overlap, dayDistance);
    if (confidence < 60) continue;

    if (!best || confidence > best.confidence) {
      best = { transaction: tx, confidence };
    }
  }

  return best;
}

function computeMatchConfidence(isExactCents, overlap, dayDistance) {
  let score = 0;
  if (isExactCents) score += 55;
  if (!isExactCents) score += 35;
  if (overlap > 0) score += Math.min(35, Math.round(overlap * 45));
  if (dayDistance <= 3) score += 10;
  if (dayDistance > 3 && dayDistance <= 7) score += 5;
  return Math.min(100, score);
}

function tokenizeLabel(text) {
  const clean = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
  return new Set(clean.split(/\s+/).filter((word) => word.length >= 3));
}

function computeTokenOverlap(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  return shared / Math.min(setA.size, setB.size);
}

function computeDayDistance(isoA, isoB) {
  const timeA = Date.parse(`${String(isoA || '').slice(0, 10)}T12:00:00Z`);
  const timeB = Date.parse(`${String(isoB || '').slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(timeA) || !Number.isFinite(timeB)) return 30;
  return Math.round(Math.abs(timeA - timeB) / 86_400_000);
}
