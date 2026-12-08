import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildCreditCardsOverview,
  calculateBillingCycleWindow,
  normalizeCreditCard,
} from '../creditCards';
import {
  calculateCategoryBudgetUsage,
  normalizeCategoryBudget,
} from '../categoryBudgets';
import { simulateDebtPayoff } from '../debtPayoffSimulator';
import { buildImportPreviewRows } from '../statementImport';
import {
  getSyncStatusSnapshot,
  resetSyncStatusStore,
  retryPendingSyncOperations,
  trackSyncOperation,
} from '../../services/syncStatusStore';

describe('Wave 8: Credit Cards, Category Budgets, Debt Simulator, Fuzzy Dedup & Sync Queue', () => {
  beforeEach(() => {
    resetSyncStatusStore();
  });

  it('computes billing cycle window and aggregates ledger + subscriptions per card', () => {
    const windowRange = calculateBillingCycleWindow('2026-12', 10);
    expect(windowRange).toEqual({
      startDate: '2026-11-11',
      endDate: '2026-12-10',
    });

    const card = normalizeCreditCard({
      id: 'c1',
      name: 'Nubank',
      brand: 'Mastercard',
      lastFour: '4242',
      creditLimit: 5000,
      closingDay: 10,
      dueDay: 17,
    });

    const overview = buildCreditCardsOverview({
      cards: [card],
      selectedMonth: '2026-12',
      transactions: [
        {
          type: 'expense',
          amount: 1200,
          occurredDate: '2026-11-25',
          accountName: 'Nubank',
        },
        {
          type: 'expense',
          amount: 500,
          occurredDate: '2026-12-15',
          accountName: 'Nubank',
        },
      ],
      subscriptions: [
        {
          price: 100,
          currency: 'BRL',
          cycle: 'monthly',
          status: 'active',
          paymentMethod: 'Mastercard •• 4242',
        },
      ],
      usdRate: 5.8,
    });

    expect(overview.totalUsed).toBe(1300);
    expect(overview.totalAvailable).toBe(3700);
    expect(overview.summariesById.get('c1').utilizationPercent).toBe(26);
  });

  it('evaluates category budget ceilings and flags warning/exceeded statuses', () => {
    const budgets = [
      normalizeCategoryBudget({ id: 'b1', category: 'Alimentação', monthlyLimit: 500 }),
      normalizeCategoryBudget({ id: 'b2', category: 'Transporte', monthlyLimit: 400 }),
    ];

    const usage = calculateCategoryBudgetUsage({
      budgets,
      selectedMonth: '2026-12',
      transactions: [
        { type: 'expense', category: 'Alimentação', amount: 550, occurredDate: '2026-12-05' },
        { type: 'expense', category: 'Transporte', amount: 340, occurredDate: '2026-12-07' },
      ],
      payableBills: [
        { category: 'Transporte', amount: 50, dueDate: '2026-12-10', settledTransactionId: 'tx-already' },
      ],
    });

    expect(usage.exceededCount).toBe(1);
    expect(usage.warningCount).toBe(1);
    expect(usage.items[0].category).toBe('Alimentação');
    expect(usage.items[0].status).toBe('exceeded');
    expect(usage.items[1].status).toBe('warning');
  });

  it('simulates accelerated debt payoff and calculates months saved', () => {
    const debts = [
      { id: 'd1', title: 'Celular', direction: 'owe', kind: 'formal' },
      { id: 'd2', title: 'Nubank', direction: 'owe', kind: 'formal' },
    ];
    const installments = [
      ...Array.from({ length: 5 }, (_, i) => ({
        debtId: 'd1',
        amount: 210,
        status: 'pending',
        installmentNumber: i + 1,
      })),
      ...Array.from({ length: 11 }, (_, i) => ({
        debtId: 'd2',
        amount: 170,
        status: 'pending',
        installmentNumber: i + 1,
      })),
    ];

    const result = simulateDebtPayoff({
      debts,
      debtInstallments: installments,
      extraMonthlyPayment: 300,
      strategy: 'snowball',
      startDateIso: '2026-12-01',
    });

    expect(result.hasActiveDebts).toBe(true);
    expect(result.baselineMonths).toBeGreaterThan(result.acceleratedMonths);
    expect(result.monthsSaved).toBeGreaterThan(0);
    expect(result.payoffOrder).toHaveLength(2);
  });

  it('detects fuzzy duplicates on overlapping ±1 day bank statements', () => {
    const existingTransactions = [
      {
        id: 't1',
        type: 'expense',
        description: 'Supermercado Extra Paulista',
        amount: 145.5,
        occurredDate: '2026-12-05',
        importHash: 'imp_different_hash',
      },
    ];

    const preview = buildImportPreviewRows({
      rows: [
        ['06/12/2026', 'SUPERMERCADO EXTRA PAULISTA LTDA', '-145,50'],
        ['06/12/2026', 'Padaria Doce Pao', '-22,00'],
      ],
      mapping: {
        dateIndex: 0,
        descriptionIndex: 1,
        amountIndex: 2,
        typeIndex: -1,
        categoryIndex: -1,
        accountIndex: -1,
        signMode: 'signed',
      },
      existingTransactions,
    });

    expect(preview.duplicateCount).toBe(1);
    expect(preview.validCount).toBe(1);
    expect(preview.rows[0].status).toBe('duplicate');
  });

  it('captures failed sync writes and clears them after retry succeeds', async () => {
    let shouldFail = true;
    await trackSyncOperation(
      'cartão teste',
      async () => {
        if (shouldFail) throw new Error('Network offline');
        return 'ok';
      },
      'card_test'
    );

    expect(getSyncStatusSnapshot().pendingCount).toBe(1);
    expect(getSyncStatusSnapshot().state).toBe('error');

    shouldFail = false;
    const retryResult = await retryPendingSyncOperations();
    expect(retryResult).toEqual({ retried: 1, remaining: 0 });
    expect(getSyncStatusSnapshot().pendingCount).toBe(0);
    expect(getSyncStatusSnapshot().state).toBe('idle');
  });
});
