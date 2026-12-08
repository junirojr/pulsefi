import { describe, it, expect } from 'vitest';
import { findReconciliationMatches } from '../reconciliation';
import {
  calculateCardInstallmentsForMonth,
  calculateTotalFutureCardCommitments,
  normalizeCardInstallment,
} from '../cardInstallments';
import { calculateMonthOverMonthComparison } from '../monthlyComparison';
import {
  calculateBankAccountsSummary,
  normalizeBankAccount,
} from '../bankAccounts';
import { calculateEmergencyFundMetrics } from '../emergencyFund';
import {
  calculateSharedSettlement,
  normalizeSharedExpense,
} from '../sharedExpenses';
import { parseQuickExpenseText } from '../quickExpenseParser';

describe('Wave 9: Reconciliation, Card Installments, MoM Comparison, Bank Accounts, Emergency Fund, Shared Split & Quick NLP', () => {
  it('detects reconciliation matches between unlinked ledger expenses and open bills/installments', () => {
    const matches = findReconciliationMatches({
      selectedMonth: '2026-12',
      transactions: [
        {
          id: 'tx1',
          type: 'expense',
          description: 'SABESP CONTA AGUA',
          amount: 42.12,
          occurredDate: '2026-12-09',
        },
        {
          id: 'tx2',
          type: 'expense',
          description: 'PIX GABI CELULAR',
          amount: 210,
          occurredDate: '2026-12-10',
        },
      ],
      payableBills: [
        {
          id: 'b1',
          name: 'Água (Sabesp)',
          amount: 42.12,
          dueDate: '2026-12-10',
          status: 'pending',
        },
      ],
      debts: [{ id: 'd1', title: 'Celular (5/10 em diante)', direction: 'owe' }],
      debtInstallments: [
        {
          id: 'i1',
          debtId: 'd1',
          amount: 210,
          dueDate: '2026-12-10',
          status: 'pending',
          installmentNumber: 1,
          totalInstallments: 6,
        },
      ],
    });

    expect(matches).toHaveLength(2);
    expect(matches.some((m) => m.targetKind === 'bill')).toBe(true);
    expect(matches.some((m) => m.targetKind === 'installment')).toBe(true);
  });

  it('projects credit card installment purchases across billing months', () => {
    const purchase = normalizeCardInstallment({
      id: 'p1',
      cardId: 'card1',
      description: 'Notebook',
      totalAmount: 3000,
      installmentsCount: 10,
      firstBillingMonth: '2026-12',
    });

    const dec = calculateCardInstallmentsForMonth({
      purchases: [purchase],
      targetMonth: '2026-12',
      cardId: 'card1',
    });
    const mar = calculateCardInstallmentsForMonth({
      purchases: [purchase],
      targetMonth: '2027-03',
      cardId: 'card1',
    });

    expect(dec.totalAmount).toBe(300);
    expect(dec.items[0].installmentNumber).toBe(1);
    expect(mar.items[0].installmentNumber).toBe(4);
    expect(calculateTotalFutureCardCommitments([purchase], '2026-12')).toBe(3000);
  });

  it('computes month-over-month category increases and savings', () => {
    const comparison = calculateMonthOverMonthComparison({
      selectedMonth: '2026-12',
      transactions: [
        { type: 'expense', category: 'Alimentação', amount: 800, occurredDate: '2026-12-05' },
        { type: 'expense', category: 'Transporte', amount: 200, occurredDate: '2026-12-05' },
        { type: 'expense', category: 'Alimentação', amount: 500, occurredDate: '2026-11-05' },
        { type: 'expense', category: 'Transporte', amount: 400, occurredDate: '2026-11-05' },
      ],
    });

    expect(comparison.hasComparisonData).toBe(true);
    expect(comparison.topIncreases[0].category).toBe('Alimentação');
    expect(comparison.topIncreases[0].diff).toBe(300);
    expect(comparison.topSavings[0].category).toBe('Transporte');
    expect(comparison.topSavings[0].diff).toBe(-200);
  });

  it('calculates bank account balances and emergency fund runway in months', () => {
    const accounts = [
      normalizeBankAccount({ id: 'a1', name: 'Nubank', accountType: 'checking', balance: 6000 }),
      normalizeBankAccount({ id: 'a2', name: 'VR', accountType: 'benefit', balance: 800 }),
    ];

    const bankSummary = calculateBankAccountsSummary(accounts);
    expect(bankSummary.totalBalance).toBe(6800);
    expect(bankSummary.liquidEmergencyCash).toBe(6000);

    const emergency = calculateEmergencyFundMetrics({
      bankAccounts: accounts,
      investments: [{ assetClass: 'renda_fixa', currentValue: 6000 }],
      transactions: [
        { type: 'expense', amount: 3000, occurredDate: '2026-12-05' },
      ],
      selectedMonth: '2026-12',
      targetMonths: 6,
    });

    expect(emergency.totalReserve).toBe(12000);
    expect(emergency.monthsCovered).toBe(4);
    expect(emergency.status).toBe('building');
  });

  it('calculates shared household settlement per partner', () => {
    const sharedExpenses = [
      normalizeSharedExpense({
        id: 's1',
        description: 'Aluguel',
        partnerName: 'Gabi',
        amount: 1600,
        splitPercent: 50,
        paidBy: 'me',
        occurredDate: '2026-12-10',
      }),
      normalizeSharedExpense({
        id: 's2',
        description: 'Mercado',
        partnerName: 'Gabi',
        amount: 600,
        splitPercent: 50,
        paidBy: 'partner',
        occurredDate: '2026-12-12',
      }),
    ];

    const settlement = calculateSharedSettlement({
      sharedExpenses,
      selectedMonth: '2026-12',
    });

    expect(settlement.overallNetBalance).toBe(500);
    expect(settlement.byPartner[0].partnerName).toBe('Gabi');
    expect(settlement.byPartner[0].netBalance).toBe(500);
  });

  it('parses natural-language PT-BR quick expenses and incomes', () => {
    const expense = parseQuickExpenseText('Uber 34,90 ontem', '2026-12-08');
    expect(expense.type).toBe('expense');
    expect(expense.amount).toBe(34.9);
    expect(expense.occurredDate).toBe('2026-12-07');
    expect(expense.category).toBe('Transporte');

    const income = parseQuickExpenseText('Freela +850 hoje', '2026-12-08');
    expect(income.type).toBe('income');
    expect(income.amount).toBe(850);
    expect(income.category).toBe('Renda');
  });
});
