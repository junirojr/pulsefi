/**
 * Pure domain logic for monthly category budget envelopes (spending ceilings).
 * Free of React and browser API dependencies.
 */

export function normalizeCategoryBudget(raw) {
  const limit = Number(raw?.monthlyLimit ?? raw?.monthly_limit ?? raw?.limit ?? 0);
  return {
    id: String(raw?.id || ''),
    category: String(raw?.category || 'Outros').trim().slice(0, 60),
    monthlyLimit: sanitizeLimit(limit),
    updatedAt: raw?.updatedAt || raw?.updated_at || new Date().toISOString(),
  };
}

/**
 * Evaluates actual spending in selectedMonth against configured category ceilings.
 * Considers ledger expenses in selectedMonth plus unpaid/paid bills not already
 * represented in the ledger via settledTransactionId.
 */
export function calculateCategoryBudgetUsage({
  budgets = [],
  transactions = [],
  payableBills = [],
  selectedMonth,
}) {
  const spentByCategory = new Map();

  for (const tx of transactions) {
    if (tx?.type !== 'expense') continue;
    if (!String(tx?.occurredDate || '').startsWith(selectedMonth)) continue;
    const cat = String(tx?.category || 'Outros');
    spentByCategory.set(cat, (spentByCategory.get(cat) || 0) + (Number(tx.amount) || 0));
  }

  for (const bill of payableBills) {
    if (!String(bill?.dueDate || '').startsWith(selectedMonth)) continue;
    if (bill?.settledTransactionId) continue;
    const cat = String(bill?.category || 'Outros');
    spentByCategory.set(cat, (spentByCategory.get(cat) || 0) + (Number(bill.amount) || 0));
  }

  const items = [];
  let totalLimit = 0;
  let totalSpentOnBudgeted = 0;
  let exceededCount = 0;
  let warningCount = 0;

  for (const budget of budgets) {
    if (budget.monthlyLimit <= 0) continue;
    const spent = roundMoney(spentByCategory.get(budget.category) || 0);
    const remaining = roundMoney(budget.monthlyLimit - spent);
    const percent = Math.round((spent / budget.monthlyLimit) * 1000) / 10;
    const status = resolveBudgetStatus(percent);

    if (status === 'exceeded') {
      exceededCount += 1;
    }
    if (status === 'warning') {
      warningCount += 1;
    }

    totalLimit += budget.monthlyLimit;
    totalSpentOnBudgeted += spent;

    items.push({
      id: budget.id,
      category: budget.category,
      monthlyLimit: budget.monthlyLimit,
      spent,
      remaining,
      percent,
      status,
    });
  }

  items.sort((a, b) => b.percent - a.percent);

  return {
    items,
    totalLimit: roundMoney(totalLimit),
    totalSpentOnBudgeted: roundMoney(totalSpentOnBudgeted),
    exceededCount,
    warningCount,
  };
}

function sanitizeLimit(value) {
  if (!Number.isFinite(value) || value < 0) return 0;
  return roundMoney(value);
}

function resolveBudgetStatus(percent) {
  if (percent >= 100) return 'exceeded';
  if (percent >= 80) return 'warning';
  return 'ok';
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
