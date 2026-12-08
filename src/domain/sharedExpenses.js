/**
 * Pure domain logic for Shared Household / Couple Expenses (e.g. 50/50 split).
 * Computes exact monthly settlement balance per partner.
 * Free of React and browser API dependencies.
 */

export function normalizeSharedExpense(raw) {
  const amount = sanitizePositiveMoney(raw?.amount ?? 0);
  const splitPercent = clampSplitPercent(
    raw?.splitPercent ?? raw?.split_percent ?? 50
  );
  const paidBy = normalizePaidBy(raw?.paidBy ?? raw?.paid_by);
  const status = normalizeSettledStatus(raw?.status);

  return {
    id: String(raw?.id || ''),
    description: String(raw?.description || 'Despesa compartilhada')
      .trim()
      .slice(0, 100),
    partnerName: String(raw?.partnerName ?? raw?.partner_name ?? 'Parceiro(a)')
      .trim()
      .slice(0, 60),
    amount,
    splitPercent,
    paidBy,
    occurredDate: normalizeIsoDate(raw?.occurredDate ?? raw?.occurred_date),
    status,
    createdAt: raw?.createdAt || raw?.created_at || new Date().toISOString(),
  };
}

/**
 * Computes net settlement balances for selectedMonth (YYYY-MM).
 * Positive netBalance => partner owes me; Negative => I owe partner.
 */
export function calculateSharedSettlement({
  sharedExpenses = [],
  selectedMonth,
}) {
  const monthItems = sharedExpenses.filter((item) =>
    String(item?.occurredDate || '').startsWith(selectedMonth)
  );

  let totalSharedVolume = 0;
  let overallNetBalance = 0;
  const byPartnerMap = new Map();

  for (const item of monthItems) {
    totalSharedVolume += item.amount;
    if (item.status === 'settled') continue;

    const partnerKey = item.partnerName || 'Parceiro(a)';
    const current = byPartnerMap.get(partnerKey) || {
      partnerName: partnerKey,
      totalShared: 0,
      netBalance: 0,
      openCount: 0,
    };

    const partnerShare = roundMoney(item.amount * ((100 - item.splitPercent) / 100));
    const myShare = roundMoney(item.amount * (item.splitPercent / 100));
    const delta = resolveSettlementDelta(item.paidBy, partnerShare, myShare);

    current.totalShared = roundMoney(current.totalShared + item.amount);
    current.netBalance = roundMoney(current.netBalance + delta);
    current.openCount += 1;
    byPartnerMap.set(partnerKey, current);

    overallNetBalance += delta;
  }

  return {
    monthItems,
    totalSharedVolume: roundMoney(totalSharedVolume),
    overallNetBalance: roundMoney(overallNetBalance),
    byPartner: Array.from(byPartnerMap.values()).sort(
      (a, b) => Math.abs(b.netBalance) - Math.abs(a.netBalance)
    ),
  };
}

function resolveSettlementDelta(paidBy, partnerShare, myShare) {
  if (paidBy === 'me') return partnerShare;
  return -myShare;
}

function normalizePaidBy(value) {
  if (value === 'partner') return 'partner';
  return 'me';
}

function normalizeSettledStatus(value) {
  if (value === 'settled') return 'settled';
  return 'open';
}

function clampSplitPercent(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num < 1) return 50;
  if (num > 99) return 99;
  return num;
}

function sanitizePositiveMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return roundMoney(num);
}

function normalizeIsoDate(raw) {
  const str = String(raw || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return new Date().toISOString().slice(0, 10);
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
