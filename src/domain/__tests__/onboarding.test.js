import { describe, expect, it } from 'vitest';
import {
  buildNextStepsChecklist,
  hasAnyFinancialData,
  resolveUserGreetingName,
  shouldShowFirstRunGuide,
} from '../onboarding';

describe('hasAnyFinancialData', () => {
  it('returns false when all counts are zero or omitted', () => {
    expect(hasAnyFinancialData()).toBe(false);
    expect(
      hasAnyFinancialData({
        subscriptionsCount: 0,
        incomesCount: 0,
        billsCount: 0,
        transactionsCount: 0,
        debtsCount: 0,
        counterpartiesCount: 0,
        goalsCount: 0,
        investmentsCount: 0,
        creditCardsCount: 0,
        bankAccountsCount: 0,
      })
    ).toBe(false);
  });

  it('returns true when any module has at least one item', () => {
    expect(hasAnyFinancialData({ investmentsCount: 1 })).toBe(true);
    expect(hasAnyFinancialData({ creditCardsCount: 1 })).toBe(true);
    expect(hasAnyFinancialData({ bankAccountsCount: 1 })).toBe(true);
    expect(hasAnyFinancialData({ incomesCount: 1 })).toBe(true);
  });
});

describe('shouldShowFirstRunGuide', () => {
  it('returns true for authenticated user with no data and not dismissed', () => {
    expect(
      shouldShowFirstRunGuide({
        isAuthenticated: true,
        hasAnyData: false,
        isGuideDismissed: false,
        isWizardActive: false,
      })
    ).toBe(true);
  });

  it('returns false for unauthenticated users when wizard is not active', () => {
    expect(
      shouldShowFirstRunGuide({
        isAuthenticated: false,
        hasAnyData: false,
        isGuideDismissed: false,
        isWizardActive: false,
      })
    ).toBe(false);
  });

  it('returns false when user already has data or dismissed the guide', () => {
    expect(
      shouldShowFirstRunGuide({
        isAuthenticated: true,
        hasAnyData: true,
        isGuideDismissed: false,
        isWizardActive: false,
      })
    ).toBe(false);

    expect(
      shouldShowFirstRunGuide({
        isAuthenticated: true,
        hasAnyData: false,
        isGuideDismissed: true,
        isWizardActive: false,
      })
    ).toBe(false);
  });

  it('stays true while wizard is active even after step 1 saves data', () => {
    expect(
      shouldShowFirstRunGuide({
        isAuthenticated: true,
        hasAnyData: true,
        isGuideDismissed: false,
        isWizardActive: true,
      })
    ).toBe(true);
  });
});

describe('buildNextStepsChecklist', () => {
  it('computes progress counts and isAllDone accurately', () => {
    const empty = buildNextStepsChecklist({
      hasIncome: false,
      hasCommitment: false,
      hasStatementOrTransaction: false,
    });
    expect(empty.completedCount).toBe(0);
    expect(empty.totalCount).toBe(3);
    expect(empty.isAllDone).toBe(false);
    expect(empty.items.map((item) => item.id)).toEqual([
      'income',
      'commitment',
      'statement',
    ]);

    const partial = buildNextStepsChecklist({
      hasIncome: true,
      hasCommitment: true,
      hasStatementOrTransaction: false,
    });
    expect(partial.completedCount).toBe(2);
    expect(partial.isAllDone).toBe(false);
    expect(partial.items[0].completed).toBe(true);
    expect(partial.items[1].completed).toBe(true);
    expect(partial.items[2].completed).toBe(false);

    const complete = buildNextStepsChecklist({
      hasIncome: true,
      hasCommitment: true,
      hasStatementOrTransaction: true,
    });
    expect(complete.completedCount).toBe(3);
    expect(complete.isAllDone).toBe(true);
  });
});

describe('resolveUserGreetingName', () => {
  it('extracts first word from displayName when present', () => {
    expect(
      resolveUserGreetingName({
        displayName: 'Manoel Sousa',
        email: 'manoel@example.com',
      })
    ).toBe('Manoel');
  });

  it('falls back to email prefix when displayName is missing', () => {
    expect(resolveUserGreetingName({ email: 'ana.silva@example.com' })).toBe(
      'ana.silva'
    );
  });

  it('returns empty string when session has no name or email', () => {
    expect(resolveUserGreetingName(null)).toBe('');
    expect(resolveUserGreetingName({})).toBe('');
  });
});
