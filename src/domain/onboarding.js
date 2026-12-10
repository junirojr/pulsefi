/**
 * Pure domain helpers for post-signup onboarding flow and next-steps checklist.
 * Free of React and browser API dependencies.
 */

/**
 * Checks whether the user has any recorded financial data across all modules.
 */
export function hasAnyFinancialData(counts = {}) {
  if (!counts || typeof counts !== 'object') return false;

  const totalCount =
    Number(counts.subscriptionsCount || 0) +
    Number(counts.incomesCount || 0) +
    Number(counts.billsCount || 0) +
    Number(counts.transactionsCount || 0) +
    Number(counts.debtsCount || 0) +
    Number(counts.counterpartiesCount || 0) +
    Number(counts.goalsCount || 0) +
    Number(counts.investmentsCount || 0) +
    Number(counts.creditCardsCount || 0) +
    Number(counts.bankAccountsCount || 0);

  return totalCount > 0;
}

/**
 * Determines whether the focused post-signup guide should be displayed.
 * Keeps the screen visible while the 2-step inline wizard is active even after step 1 saves data.
 */
export function shouldShowFirstRunGuide({
  isAuthenticated,
  hasAnyData,
  isGuideDismissed,
  isWizardActive,
}) {
  if (isWizardActive) return true;
  if (!isAuthenticated) return false;
  if (hasAnyData) return false;
  if (isGuideDismissed) return false;
  return true;
}

/**
 * Builds the 3-item discrete checklist shown on the dashboard until completed or dismissed.
 */
export function buildNextStepsChecklist({
  hasIncome,
  hasCommitment,
  hasStatementOrTransaction,
}) {
  const items = [
    {
      id: 'income',
      label: 'Cadastrar renda do mês',
      completed: Boolean(hasIncome),
    },
    {
      id: 'commitment',
      label: 'Adicionar 1ª conta fixa ou assinatura',
      completed: Boolean(hasCommitment),
    },
    {
      id: 'statement',
      label: 'Importar extrato ou lançar gasto',
      completed: Boolean(hasStatementOrTransaction),
    },
  ];

  const completedCount = items.filter((item) => item.completed).length;
  const totalCount = items.length;

  return {
    items,
    completedCount,
    totalCount,
    isAllDone: completedCount === totalCount,
  };
}

/**
 * Extracts a clean first name or handle for greeting the authenticated user.
 */
export function resolveUserGreetingName(session) {
  if (!session || typeof session !== 'object') return '';

  const rawDisplayName = String(session.displayName || '').trim();
  if (rawDisplayName) {
    return rawDisplayName.split(/\s+/)[0];
  }

  const rawEmail = String(session.email || '').trim();
  if (rawEmail.includes('@')) {
    return rawEmail.split('@')[0].trim();
  }

  return '';
}
