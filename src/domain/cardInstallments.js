/**
 * Pure domain logic for Credit Card Installment Purchases (e.g. 10x R$ 350).
 * Projects installment amounts into monthly invoices and 12-month cashflow.
 * Free of React and browser API dependencies.
 */

export function normalizeCardInstallment(raw) {
  const installmentsCount = clampInstallmentsCount(
    raw?.installmentsCount ?? raw?.installments_count ?? 2
  );
  const totalAmount = sanitizePositiveMoney(
    raw?.totalAmount ?? raw?.total_amount ?? 0
  );
  const installmentAmount = roundMoney(totalAmount / installmentsCount);

  return {
    id: String(raw?.id || ''),
    cardId: String(raw?.cardId ?? raw?.card_id ?? ''),
    description: String(raw?.description || 'Compra parcelada').trim().slice(0, 100),
    category: String(raw?.category || 'Outros').trim().slice(0, 60),
    totalAmount,
    installmentsCount,
    installmentAmount,
    firstBillingMonth: normalizeYearMonth(
      raw?.firstBillingMonth ?? raw?.first_billing_month
    ),
    createdAt: raw?.createdAt || raw?.created_at || new Date().toISOString(),
  };
}

/**
 * Returns the installment slice active in targetMonth (YYYY-MM), or null if
 * the purchase has not started yet or is already fully paid off.
 */
export function resolveInstallmentForMonth(purchase, targetMonth) {
  const offset = diffMonths(purchase.firstBillingMonth, targetMonth);
  if (offset < 0) return null;
  if (offset >= purchase.installmentsCount) return null;

  const currentNumber = offset + 1;
  const remainingInstallments = purchase.installmentsCount - currentNumber;
  const remainingBalance = roundMoney(
    remainingInstallments * purchase.installmentAmount
  );

  return {
    purchaseId: purchase.id,
    cardId: purchase.cardId,
    description: purchase.description,
    category: purchase.category,
    installmentNumber: currentNumber,
    installmentsCount: purchase.installmentsCount,
    amount: purchase.installmentAmount,
    remainingInstallments,
    remainingBalance,
  };
}

/**
 * Computes active installment purchases and totals for a given month (YYYY-MM),
 * optionally scoped to a specific cardId.
 */
export function calculateCardInstallmentsForMonth({
  purchases = [],
  targetMonth,
  cardId = null,
}) {
  const activeSlices = [];
  let totalAmount = 0;

  for (const purchase of purchases) {
    if (cardId && purchase.cardId !== cardId) continue;
    const slice = resolveInstallmentForMonth(purchase, targetMonth);
    if (!slice) continue;
    activeSlices.push(slice);
    totalAmount += slice.amount;
  }

  return {
    items: activeSlices,
    totalAmount: roundMoney(totalAmount),
  };
}

/**
 * Computes remaining future commitment across all active card installment purchases.
 */
export function calculateTotalFutureCardCommitments(purchases = [], currentMonth) {
  let total = 0;
  for (const purchase of purchases) {
    const offset = diffMonths(purchase.firstBillingMonth, currentMonth);
    if (offset >= purchase.installmentsCount) continue;
    const paidBefore = Math.max(0, offset);
    const remainingCount = purchase.installmentsCount - paidBefore;
    total += remainingCount * purchase.installmentAmount;
  }
  return roundMoney(total);
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function clampInstallmentsCount(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num < 2) return 2;
  if (num > 48) return 48;
  return num;
}

function sanitizePositiveMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return roundMoney(num);
}

function normalizeYearMonth(raw) {
  const str = String(raw || '').slice(0, 7);
  if (/^\d{4}-\d{2}$/.test(str)) return str;
  return new Date().toISOString().slice(0, 7);
}

function diffMonths(startYm, targetYm) {
  const startMatch = String(startYm || '').match(/^(\d{4})-(\d{2})$/);
  const targetMatch = String(targetYm || '').match(/^(\d{4})-(\d{2})$/);
  if (!startMatch || !targetMatch) return -1;

  const startTotal = Number(startMatch[1]) * 12 + (Number(startMatch[2]) - 1);
  const targetTotal = Number(targetMatch[1]) * 12 + (Number(targetMatch[2]) - 1);
  return targetTotal - startTotal;
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
