import { describe, it, expect } from 'vitest';
import {
  calculateMonthlyLedgerMetrics,
  calculatePlannedVsActualByCategory,
  filterTransactionsByMonth,
  normalizeTransaction,
} from '../ledger';
import {
  calculateMonthlySurplus,
  normalizeExpectedIncome,
  normalizePayableBill,
} from '../monthlyCashflow';
import { normalizeSubscription } from '../subscriptions';

describe('Wave 2 — Retrospective Ledger & Anti-Double-Counting Rule', () => {
  const incomes = [
    normalizeExpectedIncome({
      id: 'inc-salary',
      description: 'Salário',
      amount: 8000,
      expectedDate: '2026-05-05',
      status: 'received',
    }),
  ];

  const bills = [
    normalizePayableBill({
      id: 'bill-rent',
      name: 'Aluguel',
      amount: 2500,
      dueDate: '2026-05-10',
      category: 'Moradia',
      status: 'paid',
    }),
  ];

  const transactions = [
    // Linked to expected income -> MUST NOT be double-counted in Sobra Prevista
    normalizeTransaction({
      id: 'tx-salary-linked',
      type: 'income',
      description: 'Salário',
      amount: 8000,
      occurredDate: '2026-05-05',
      category: 'Outros',
      accountName: 'Nubank',
      expectedIncomeId: 'inc-salary',
    }),
    // Linked to payable bill -> MUST NOT be double-counted in Sobra Prevista
    normalizeTransaction({
      id: 'tx-rent-linked',
      type: 'expense',
      description: 'Aluguel',
      amount: 2500,
      occurredDate: '2026-05-10',
      category: 'Moradia',
      accountName: 'Nubank',
      payableBillId: 'bill-rent',
    }),
    // Unlinked ad-hoc expense -> MUST reduce Sobra Prevista
    normalizeTransaction({
      id: 'tx-grocery',
      type: 'expense',
      description: 'Supermercado',
      amount: 600,
      occurredDate: '2026-05-12',
      category: 'Alimentação',
      accountName: 'Inter',
    }),
    // Unlinked ad-hoc income -> MUST increase Sobra Prevista
    normalizeTransaction({
      id: 'tx-bonus',
      type: 'income',
      description: 'Reembolso',
      amount: 200,
      occurredDate: '2026-05-14',
      category: 'Outros',
      accountName: 'Inter',
    }),
  ];

  it('prevents double-counting linked bill/income transactions while including unlinked ad-hoc entries in Sobra Prevista', () => {
    const summary = calculateMonthlySurplus({
      expectedIncomes: incomes,
      payableBills: bills,
      subscriptions: [],
      transactions,
      targetMonth: '2026-05',
      usdRate: 5.8,
    });

    // Income = 8000 (planned) + 200 (unlinked bonus) = 8200 (NOT 16200!)
    expect(summary.totalExpectedIncome).toBe(8200);
    // Commitments = 2500 (bill) + 600 (unlinked grocery) = 3100 (NOT 5600!)
    expect(summary.totalCommitments).toBe(3100);
    expect(summary.unlinkedExpenses).toBe(600);
    expect(summary.unlinkedIncomes).toBe(200);
    expect(summary.projectedSurplus).toBe(5100);
  });

  it('computes monthly ledger totals, account breakdown, and search filters', () => {
    const metrics = calculateMonthlyLedgerMetrics(transactions, '2026-05');
    expect(metrics.totalIncome).toBe(8200);
    expect(metrics.totalExpense).toBe(3100);
    expect(metrics.netBalance).toBe(5100);
    expect(metrics.byAccount).toHaveLength(2);
    expect(metrics.byAccount[0].label).toBe('Nubank');
    expect(metrics.byAccount[0].expense).toBe(2500);

    const searchFiltered = filterTransactionsByMonth(transactions, '2026-05', {
      query: 'mercado',
    });
    expect(searchFiltered).toHaveLength(1);
    expect(searchFiltered[0].description).toBe('Supermercado');
  });

  it('calculates Planned vs Actual comparison by category', () => {
    const subs = [
      normalizeSubscription({
        name: 'Netflix',
        price: 50,
        currency: 'BRL',
        cycle: 'monthly',
        category: 'Streaming',
        dueDate: '2026-05-15',
      }),
    ];

    const comparison = calculatePlannedVsActualByCategory({
      subscriptions: subs,
      payableBills: bills,
      transactions,
      targetMonth: '2026-05',
      usdRate: 5.8,
    });

    const moradia = comparison.find((entry) => entry.category === 'Moradia');
    expect(moradia.planned).toBe(2500);
    expect(moradia.actual).toBe(2500);
    expect(moradia.variance).toBe(0);

    const alimentacao = comparison.find((entry) => entry.category === 'Alimentação');
    expect(alimentacao.planned).toBe(0);
    expect(alimentacao.actual).toBe(600);
    expect(alimentacao.variance).toBe(600);
  });
});
