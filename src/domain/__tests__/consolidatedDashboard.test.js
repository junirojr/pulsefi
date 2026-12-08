import { describe, it, expect } from 'vitest';
import {
  buildConsolidated12MonthCashflow,
  buildLedger6MonthEvolution,
  buildLedgerCategoryDistribution,
  calculateConsolidatedKpis,
} from '../consolidatedDashboard';

describe('Wave 7 — Consolidated Dashboard & Executive KPIs', () => {
  it('computes net worth, commitment %, runway months, savings rate %, and next debt relief', () => {
    const kpis = calculateConsolidatedKpis({
      surplusSummary: {
        totalExpectedIncome: 5000,
        totalActiveSubscriptions: 200,
        totalPayableBills: 1800,
        totalDebtInstallments: 500,
      },
      portfolioSummary: {
        totalCurrentValue: 10000,
        monthDeposits: 500,
      },
      goalsSummary: {
        totalSaved: 2000,
        totalMonthlyPlanned: 500,
        items: [{ kind: 'reserve', currentAmount: 2000 }],
      },
      counterpartyBalances: {
        overall: { totalOwe: 3000 },
      },
      debts: [
        { id: 'd1', title: 'Celular', direction: 'owe', kind: 'formal' },
        { id: 'd2', title: 'Carro', direction: 'owe', kind: 'formal' },
      ],
      debtInstallments: [
        { id: 'i1', debtId: 'd1', dueDate: '2027-02-10', amount: 210, status: 'pending' },
        { id: 'i2', debtId: 'd2', dueDate: '2028-10-10', amount: 1370, status: 'pending' },
      ],
      investments: [
        { assetClass: 'renda_fixa', liquidity: 'diaria', currentValue: 5500 },
        { assetClass: 'cripto', liquidity: 'diaria', currentValue: 4500 },
      ],
      ledgerMetrics: { totalIncome: 5000 },
    });

    // Net Worth = 10000 + 2000 - 3000 = 9000
    expect(kpis.netWorth).toBe(9000);
    // Fixed costs = 200 + 1800 + 500 = 2500 -> 50% of 5000 (healthy)
    expect(kpis.commitmentPct).toBe(50);
    expect(kpis.commitmentTone).toBe('healthy');
    // Liquid reserves = 2000 (reserve goal) + 5500 (RF diaria) = 7500 -> 3.0 months
    expect(kpis.runwayMonths).toBe(3);
    // Savings = 500 + 500 = 1000 -> 20%
    expect(kpis.savingsRatePct).toBe(20);
    // Next debt relief = Celular (fev/27, R$ 210), debt free = out/28
    expect(kpis.debtRelief).toEqual({
      title: 'Celular',
      monthlyReliefAmount: 210,
      reliefMonthLabel: 'fev/27',
      debtFreeMonthLabel: 'out/28',
    });
  });

  it('builds 12-month consolidated cashflow combining subscriptions, recurring bills, and debt installments', () => {
    const result = buildConsolidated12MonthCashflow({
      subscriptionProjection: [
        { label: 'dez', monthKey: '2026-12', monthly: 200, annual: 0 },
        { label: 'jan/27', monthKey: '2027-01', monthly: 200, annual: 100 },
      ],
      payableBills: [
        { name: 'Aluguel', amount: 800, isRecurring: true, dueDate: '2026-12-10' },
        { name: 'Avulsa', amount: 500, isRecurring: false, dueDate: '2026-12-10' },
      ],
      debts: [{ id: 'd1', direction: 'owe' }],
      debtInstallments: [
        { debtId: 'd1', dueDate: '2026-12-10', amount: 300 },
      ],
    });

    expect(result[0]).toMatchObject({
      subscriptionsTotal: 200,
      recurringBillsTotal: 800,
      debtInstallmentsTotal: 300,
      consolidatedTotal: 1300,
    });
    expect(result[1]).toMatchObject({
      subscriptionsTotal: 300,
      recurringBillsTotal: 800,
      debtInstallmentsTotal: 0,
      consolidatedTotal: 1100,
    });
  });

  it('builds 6-month ledger evolution and monthly category distribution', () => {
    const txs = [
      { type: 'income', amount: 5000, occurredDate: '2026-11-05', category: 'Renda' },
      { type: 'expense', amount: 1200, occurredDate: '2026-11-10', category: 'Moradia' },
      { type: 'income', amount: 5200, occurredDate: '2026-12-05', category: 'Renda' },
      { type: 'expense', amount: 800, occurredDate: '2026-12-10', category: 'Moradia' },
      { type: 'expense', amount: 200, occurredDate: '2026-12-12', category: 'Transporte' },
    ];

    const evo = buildLedger6MonthEvolution(txs, '2026-12');
    expect(evo).toHaveLength(6);
    expect(evo[4]).toMatchObject({ monthKey: '2026-11', income: 5000, expense: 1200, net: 3800 });
    expect(evo[5]).toMatchObject({ monthKey: '2026-12', income: 5200, expense: 1000, net: 4200 });

    const dist = buildLedgerCategoryDistribution(txs, '2026-12');
    expect(dist.total).toBe(1000);
    expect(dist.items[0]).toMatchObject({ name: 'Moradia', value: 800, percentage: 80 });
    expect(dist.items[1]).toMatchObject({ name: 'Transporte', value: 200, percentage: 20 });
  });
});
