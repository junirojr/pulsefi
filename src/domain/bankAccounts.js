/**
 * Pure domain logic for Bank Accounts & Cash Balances.
 * Contributes liquid cash to consolidated Net Worth and Emergency Fund.
 * Free of React and browser API dependencies.
 */

export const BANK_ACCOUNT_TYPES = [
  { id: 'checking', label: 'Conta Corrente' },
  { id: 'savings', label: 'Poupança / Caixinha' },
  { id: 'wallet', label: 'Carteira / Dinheiro' },
  { id: 'benefit', label: 'Vale / Benefício' },
];

export function normalizeBankAccount(raw) {
  const balance = sanitizeBalance(raw?.balance ?? 0);
  const type = normalizeAccountType(raw?.accountType ?? raw?.account_type);
  const includeInEmergency =
    raw?.includeInEmergency ??
    raw?.include_in_emergency ??
    type !== 'benefit';

  return {
    id: String(raw?.id || ''),
    name: String(raw?.name || 'Conta').trim().slice(0, 80),
    institution: String(raw?.institution || '').trim().slice(0, 60),
    accountType: type,
    balance,
    includeInEmergency: Boolean(includeInEmergency),
    updatedAt: raw?.updatedAt || raw?.updated_at || new Date().toISOString(),
  };
}

export function calculateBankAccountsSummary(accounts = []) {
  let totalBalance = 0;
  let liquidEmergencyCash = 0;

  for (const account of accounts) {
    const bal = Number(account?.balance) || 0;
    totalBalance += bal;
    if (account?.includeInEmergency && bal > 0) {
      liquidEmergencyCash += bal;
    }
  }

  return {
    count: accounts.length,
    totalBalance: roundMoney(totalBalance),
    liquidEmergencyCash: roundMoney(liquidEmergencyCash),
  };
}

function normalizeAccountType(rawType) {
  const validIds = BANK_ACCOUNT_TYPES.map((item) => item.id);
  if (validIds.includes(rawType)) return rawType;
  return 'checking';
}

function sanitizeBalance(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return roundMoney(num);
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
