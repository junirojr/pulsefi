import { describe, it, expect } from 'vitest';
import {
  buildUnifiedCalendarMonth,
  calculateMonthlySurplus,
  cloneRecurringItemsForMonth,
  normalizeExpectedIncome,
  normalizePayableBill,
  resolveEffectiveBillStatus,
} from '../monthlyCashflow';
import { normalizeSubscription } from '../subscriptions';

describe('Wave 1 — Monthly Cashflow & Projected Surplus (Sobra Prevista)', () => {
  const incomes = [
    normalizeExpectedIncome({
      id: 'inc-1',
      description: 'Salário',
      amount: 8000,
      expectedDate: '2026-05-05',
      fundingSource: 'Salário',
      status: 'received',
      isRecurring: true,
    }),
    normalizeExpectedIncome({
      id: 'inc-2',
      description: 'Freelance',
      amount: 2000,
      expectedDate: '2026-05-20',
      fundingSource: 'Freelance',
      status: 'expected',
      isRecurring: false,
    }),
    normalizeExpectedIncome({
      id: 'inc-other-month',
      description: 'Salário Junho',
      amount: 8000,
      expectedDate: '2026-06-05',
      fundingSource: 'Salário',
      status: 'expected',
      isRecurring: true,
    }),
  ];

  const bills = [
    normalizePayableBill({
      id: 'bill-1',
      name: 'Aluguel',
      amount: 2500,
      dueDate: '2026-05-10',
      category: 'Outros',
      status: 'paid',
      isRecurring: true,
    }),
    normalizePayableBill({
      id: 'bill-2',
      name: 'Energia',
      amount: 350,
      dueDate: '2026-05-01',
      category: 'Outros',
      status: 'pending',
      isRecurring: true,
    }),
  ];

  const subscriptions = [
    normalizeSubscription({
      id: 'sub-monthly-usd',
      name: 'ChatGPT Plus',
      price: 20,
      currency: 'USD',
      cycle: 'monthly',
      dueDate: '2026-05-10',
      status: 'active',
    }),
    normalizeSubscription({
      id: 'sub-annual-same-month',
      name: 'Alura',
      price: 1200,
      currency: 'BRL',
      cycle: 'annual',
      dueDate: '2026-05-15',
      status: 'active',
    }),
    normalizeSubscription({
      id: 'sub-annual-other-month',
      name: 'Amazon Prime Anual',
      price: 166.8,
      currency: 'BRL',
      cycle: 'annual',
      dueDate: '2026-11-15',
      status: 'active',
    }),
    normalizeSubscription({
      id: 'sub-paused',
      name: 'Disney+',
      price: 43.9,
      currency: 'BRL',
      cycle: 'monthly',
      dueDate: '2026-05-18',
      status: 'paused',
    }),
  ];

  it('calculates healthy surplus, excludes paused & off-month annual subs, and tracks received/paid splits', () => {
    const summary = calculateMonthlySurplus({
      expectedIncomes: incomes,
      payableBills: bills,
      subscriptions,
      targetMonth: '2026-05',
      usdRate: 5.8,
      todayIso: '2026-05-06',
    });

    expect(summary.totalExpectedIncome).toBe(10000);
    expect(summary.receivedIncome).toBe(8000);
    expect(summary.pendingIncome).toBe(2000);
    expect(summary.totalPayableBills).toBe(2850);
    expect(summary.paidBills).toBe(2500);
    expect(summary.pendingBills).toBe(350);
    expect(summary.overdueCount).toBe(1);
    expect(summary.totalActiveSubscriptions).toBe(1316);
    expect(summary.projectedSurplus).toBe(5834);
    expect(summary.marginPercent).toBe(58);
    expect(summary.surplusTone).toBe('healthy');
  });

  it('classifies tight (< 15%), deficit (< 0), and no_income (0 revenue) states accurately', () => {
    const tightSummary = calculateMonthlySurplus({
      expectedIncomes: [
        normalizeExpectedIncome({
          description: 'Salário',
          amount: 1000,
          expectedDate: '2026-05-05',
        }),
      ],
      payableBills: [
        normalizePayableBill({
          name: 'Aluguel',
          amount: 900,
          dueDate: '2026-05-10',
        }),
      ],
      subscriptions: [],
      targetMonth: '2026-05',
      usdRate: 5.8,
    });
    expect(tightSummary.surplusTone).toBe('tight');
    expect(tightSummary.marginPercent).toBe(10);

    const deficitSummary = calculateMonthlySurplus({
      expectedIncomes: [
        normalizeExpectedIncome({
          description: 'Salário',
          amount: 1000,
          expectedDate: '2026-05-05',
        }),
      ],
      payableBills: [
        normalizePayableBill({
          name: 'Aluguel',
          amount: 1500,
          dueDate: '2026-05-10',
        }),
      ],
      subscriptions: [],
      targetMonth: '2026-05',
      usdRate: 5.8,
    });
    expect(deficitSummary.surplusTone).toBe('deficit');
    expect(deficitSummary.projectedSurplus).toBe(-500);

    const noIncomeSummary = calculateMonthlySurplus({
      expectedIncomes: [],
      payableBills: bills,
      subscriptions: [],
      targetMonth: '2026-05',
      usdRate: 5.8,
    });
    expect(noIncomeSummary.surplusTone).toBe('no_income');
    expect(noIncomeSummary.marginRatio).toBeNull();
  });

  it('resolves dynamic overdue status for pending bills past todayIso', () => {
    const pastBill = normalizePayableBill({
      name: 'Internet',
      amount: 120,
      dueDate: '2026-05-01',
      status: 'pending',
    });
    expect(resolveEffectiveBillStatus(pastBill, '2026-05-05')).toBe('overdue');
    expect(resolveEffectiveBillStatus(pastBill, '2026-05-01')).toBe('pending');
    expect(
      resolveEffectiveBillStatus({ ...pastBill, status: 'paid' }, '2026-05-05')
    ).toBe('paid');
  });

  it('clones recurring items into February clamping day 31 to 28 and resetting statuses', () => {
    const { clonedIncomes, clonedBills } = cloneRecurringItemsForMonth({
      expectedIncomes: [
        normalizeExpectedIncome({
          description: 'Salário',
          amount: 5000,
          expectedDate: '2027-01-31',
          status: 'received',
          isRecurring: true,
        }),
      ],
      payableBills: [
        normalizePayableBill({
          name: 'Aluguel',
          amount: 2000,
          dueDate: '2027-01-31',
          status: 'paid',
          isRecurring: true,
        }),
      ],
      sourceMonth: '2027-01',
      targetMonth: '2027-02',
    });

    expect(clonedIncomes).toHaveLength(1);
    expect(clonedIncomes[0].expectedDate).toBe('2027-02-28');
    expect(clonedIncomes[0].status).toBe('expected');

    expect(clonedBills).toHaveLength(1);
    expect(clonedBills[0].dueDate).toBe('2027-02-28');
    expect(clonedBills[0].status).toBe('pending');
  });

  it('builds a unified calendar month with per-day net cashflow across incomes, bills, and subscriptions', () => {
    const calendar = buildUnifiedCalendarMonth({
      subscriptions,
      payableBills: bills,
      expectedIncomes: [
        normalizeExpectedIncome({
          description: 'Adiantamento',
          amount: 3000,
          expectedDate: '2026-05-10',
        }),
      ],
      year: 2026,
      monthIndex: 4, // May
      usdRate: 5.8,
      todayIso: '2026-05-06',
    });

    const day10 = calendar.days.find((day) => day.day === 10);
    expect(day10.events).toHaveLength(3);
    expect(day10.incomeTotalBrl).toBe(3000);
    expect(day10.expenseTotalBrl).toBe(2616);
    expect(day10.netBrl).toBe(384);
  });
});
