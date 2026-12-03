import { describe, it, expect } from 'vitest';
import {
  buildInformalEntryTransactionDraft,
  buildInstallmentTransactionDraft,
  calculateCounterpartyBalances,
  calculateFormalDebtProgress,
  calculateInformalDebtBalance,
  filterInstallmentsByMonth,
  generateFormalInstallments,
  normalizeCounterparty,
  normalizeDebt,
  normalizeDebtEntry,
  normalizeDebtInstallment,
} from '../debts';
import {
  calculateMonthlyLedgerMetrics,
  normalizeTransaction,
} from '../ledger';
import {
  calculateMonthlySurplus,
  normalizeExpectedIncome,
} from '../monthlyCashflow';

describe('Wave 3 — Debts, Installments & Counterparty Balances', () => {
  it('generates formal installments with exact cent rounding and month-end clamping', () => {
    const installments = generateFormalInstallments({
      debtId: 'debt-1',
      totalAmount: 100,
      installmentsCount: 3,
      firstDueDate: '2026-01-31',
    });

    expect(installments).toHaveLength(3);
    expect(installments.map((item) => item.amount)).toEqual([33.33, 33.33, 33.34]);
    expect(installments.map((item) => item.dueDate)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);
    expect(installments[0].installmentNumber).toBe(1);
    expect(installments[2].totalInstallments).toBe(3);

    const leapInstallments = generateFormalInstallments({
      debtId: 'debt-leap',
      totalAmount: 600,
      installmentsCount: 2,
      firstDueDate: '2024-01-31',
    });
    expect(leapInstallments[1].dueDate).toBe('2024-02-29');

    const longSchedule = generateFormalInstallments({
      debtId: 'debt-30',
      totalAmount: 3000,
      installmentsCount: 30,
      firstDueDate: '2026-05-10',
    });
    expect(longSchedule).toHaveLength(30);
    expect(longSchedule[29].installmentNumber).toBe(30);
    expect(longSchedule[29].totalInstallments).toBe(30);
  });

  it('calculates informal debt open balance as sum(charges) - sum(payments)', () => {
    const entries = [
      normalizeDebtEntry({
        id: 'e1',
        debtId: 'd-inf',
        entryType: 'charge',
        amount: 250,
        occurredDate: '2026-05-01',
      }),
      normalizeDebtEntry({
        id: 'e2',
        debtId: 'd-inf',
        entryType: 'charge',
        amount: 150,
        occurredDate: '2026-05-04',
      }),
      normalizeDebtEntry({
        id: 'e3',
        debtId: 'd-inf',
        entryType: 'payment',
        amount: 120,
        occurredDate: '2026-05-10',
      }),
    ];

    const balance = calculateInformalDebtBalance(entries);
    expect(balance.totalCharged).toBe(400);
    expect(balance.totalPaid).toBe(120);
    expect(balance.openBalance).toBe(280);
    expect(balance.isSettled).toBe(false);

    const settledBalance = calculateInformalDebtBalance([
      ...entries,
      normalizeDebtEntry({
        id: 'e4',
        debtId: 'd-inf',
        entryType: 'payment',
        amount: 300,
        occurredDate: '2026-05-12',
      }),
    ]);
    expect(settledBalance.openBalance).toBe(0);
    expect(settledBalance.overpaidAmount).toBe(20);
    expect(settledBalance.isSettled).toBe(true);
  });

  it('consolidates open balances per counterparty ("Quanto devo / Quanto me devem")', () => {
    const alice = normalizeCounterparty({ id: 'cp-alice', name: 'Alice' });
    const bruno = normalizeCounterparty({ id: 'cp-bruno', name: 'Bruno' });

    const debtAliceFormalOwe = normalizeDebt({
      id: 'd-alice-1',
      counterpartyId: 'cp-alice',
      kind: 'formal',
      direction: 'owe',
      title: 'Notebook',
      totalAmount: 1200,
      installmentsCount: 3,
      firstDueDate: '2026-05-10',
    });

    const debtAliceInformalOwed = normalizeDebt({
      id: 'd-alice-2',
      counterpartyId: 'cp-alice',
      kind: 'informal',
      direction: 'owed',
      title: 'Almoços',
      firstDueDate: '2026-05-01',
    });

    const debtBrunoInformalOwed = normalizeDebt({
      id: 'd-bruno-1',
      counterpartyId: 'cp-bruno',
      kind: 'informal',
      direction: 'owed',
      title: 'Viagem',
      firstDueDate: '2026-05-01',
    });

    const aliceInstallments = [
      normalizeDebtInstallment({
        id: 'inst-1',
        debtId: 'd-alice-1',
        installmentNumber: 1,
        totalInstallments: 3,
        amount: 400,
        dueDate: '2026-05-10',
        status: 'paid',
        paidAt: '2026-05-10',
      }),
      normalizeDebtInstallment({
        id: 'inst-2',
        debtId: 'd-alice-1',
        installmentNumber: 2,
        totalInstallments: 3,
        amount: 400,
        dueDate: '2026-06-10',
        status: 'pending',
      }),
      normalizeDebtInstallment({
        id: 'inst-3',
        debtId: 'd-alice-1',
        installmentNumber: 3,
        totalInstallments: 3,
        amount: 400,
        dueDate: '2026-07-10',
        status: 'pending',
      }),
    ];

    const entries = [
      normalizeDebtEntry({
        debtId: 'd-alice-2',
        entryType: 'charge',
        amount: 150,
        occurredDate: '2026-05-02',
      }),
      normalizeDebtEntry({
        debtId: 'd-bruno-1',
        entryType: 'charge',
        amount: 500,
        occurredDate: '2026-05-03',
      }),
      normalizeDebtEntry({
        debtId: 'd-bruno-1',
        entryType: 'payment',
        amount: 200,
        occurredDate: '2026-05-06',
      }),
    ];

    const summary = calculateCounterpartyBalances({
      counterparties: [alice, bruno],
      debts: [debtAliceFormalOwe, debtAliceInformalOwed, debtBrunoInformalOwed],
      debtInstallments: aliceInstallments,
      debtEntries: entries,
    });

    const aliceSummary = summary.byCounterparty.find(
      (item) => item.counterparty.id === 'cp-alice'
    );
    expect(aliceSummary.totalOwe).toBe(800);
    expect(aliceSummary.totalOwed).toBe(150);
    expect(aliceSummary.netBalance).toBe(-650);

    const brunoSummary = summary.byCounterparty.find(
      (item) => item.counterparty.id === 'cp-bruno'
    );
    expect(brunoSummary.totalOwe).toBe(0);
    expect(brunoSummary.totalOwed).toBe(300);
    expect(brunoSummary.netBalance).toBe(300);

    expect(summary.overall.totalOwe).toBe(800);
    expect(summary.overall.totalOwed).toBe(450);
    expect(summary.overall.netBalance).toBe(-350);
    expect(summary.overall.openDebtCount).toBe(3);

    const progress = calculateFormalDebtProgress(aliceInstallments);
    expect(progress.paidCount).toBe(1);
    expect(progress.remainingAmount).toBe(800);
    expect(progress.nextPendingInstallment.id).toBe('inst-2');
  });

  it('includes monthly owe installments in Projected Surplus and prevents double-counting when settled to Ledger', () => {
    const counterparty = normalizeCounterparty({ id: 'cp-1', name: 'Carlos' });
    const oweDebt = normalizeDebt({
      id: 'debt-owe',
      counterpartyId: 'cp-1',
      kind: 'formal',
      direction: 'owe',
      title: 'Empréstimo Carro',
      totalAmount: 1000,
      installmentsCount: 2,
      firstDueDate: '2026-05-15',
    });
    const owedDebt = normalizeDebt({
      id: 'debt-owed',
      counterpartyId: 'cp-1',
      kind: 'formal',
      direction: 'owed',
      title: 'Rateio Churrasco',
      totalAmount: 300,
      installmentsCount: 1,
      firstDueDate: '2026-05-20',
    });

    const pendingOweInst = normalizeDebtInstallment({
      id: 'inst-may-owe',
      debtId: 'debt-owe',
      installmentNumber: 1,
      totalInstallments: 2,
      amount: 500,
      dueDate: '2026-05-15',
      status: 'pending',
    });
    const juneOweInst = normalizeDebtInstallment({
      id: 'inst-june-owe',
      debtId: 'debt-owe',
      installmentNumber: 2,
      totalInstallments: 2,
      amount: 500,
      dueDate: '2026-06-15',
      status: 'pending',
    });
    const owedInst = normalizeDebtInstallment({
      id: 'inst-may-owed',
      debtId: 'debt-owed',
      installmentNumber: 1,
      totalInstallments: 1,
      amount: 300,
      dueDate: '2026-05-20',
      status: 'pending',
    });

    const incomes = [
      normalizeExpectedIncome({
        id: 'inc-1',
        description: 'Salário',
        amount: 5000,
        expectedDate: '2026-05-05',
      }),
    ];

    // Step 1: Before settling installment -> R$ 500 enters commitments, owed R$ 300 does not
    const beforeSettle = calculateMonthlySurplus({
      expectedIncomes: incomes,
      payableBills: [],
      subscriptions: [],
      transactions: [],
      debtInstallments: [pendingOweInst, juneOweInst, owedInst],
      debts: [oweDebt, owedDebt],
      targetMonth: '2026-05',
      usdRate: 5.8,
      todayIso: '2026-05-10',
    });

    expect(beforeSettle.totalDebtInstallments).toBe(500);
    expect(beforeSettle.pendingDebtInstallments).toBe(500);
    expect(beforeSettle.paidDebtInstallments).toBe(0);
    expect(beforeSettle.totalCommitments).toBe(500);
    expect(beforeSettle.projectedSurplus).toBe(4500);

    // Step 2: Settle installment -> creates linked Transaction in Extrato (debtInstallmentId)
    const txDraft = buildInstallmentTransactionDraft({
      installment: pendingOweInst,
      debt: oweDebt,
      counterparty,
      paidDate: '2026-05-15',
    });
    const linkedTx = normalizeTransaction({
      id: 'tx-settled-inst',
      ...txDraft,
    });
    const paidOweInst = {
      ...pendingOweInst,
      status: 'paid',
      paidAt: '2026-05-15',
      settledTransactionId: linkedTx.id,
    };

    const afterSettle = calculateMonthlySurplus({
      expectedIncomes: incomes,
      payableBills: [],
      subscriptions: [],
      transactions: [linkedTx],
      debtInstallments: [paidOweInst, juneOweInst, owedInst],
      debts: [oweDebt, owedDebt],
      targetMonth: '2026-05',
      usdRate: 5.8,
      todayIso: '2026-05-16',
    });

    expect(afterSettle.totalDebtInstallments).toBe(500);
    expect(afterSettle.paidDebtInstallments).toBe(500);
    expect(afterSettle.pendingDebtInstallments).toBe(0);
    expect(afterSettle.unlinkedExpenses).toBe(0);
    expect(afterSettle.totalCommitments).toBe(500);
    expect(afterSettle.projectedSurplus).toBe(4500);

    const ledgerMetrics = calculateMonthlyLedgerMetrics([linkedTx], '2026-05');
    expect(ledgerMetrics.totalExpense).toBe(500);
    expect(ledgerMetrics.unlinkedExpense).toBe(0);
  });

  it('normalizes Supabase snake_case rows and builds informal payment transaction drafts', () => {
    const person = normalizeCounterparty({
      id: 'cp-snake',
      name: '  Maria  ',
      phone_or_pix: 'maria@pix.br',
    });
    expect(person.name).toBe('Maria');
    expect(person.phoneOrPix).toBe('maria@pix.br');

    const debt = normalizeDebt({
      id: 'd-snake',
      counterparty_id: 'cp-snake',
      kind: 'informal',
      direction: 'owe',
      title: 'Conta dividida',
      first_due_date: '2026-05-01',
    });
    expect(debt.counterpartyId).toBe('cp-snake');
    expect(debt.installmentsCount).toBe(1);

    const entry = normalizeDebtEntry({
      id: 'ent-1',
      debt_id: 'd-snake',
      entry_type: 'payment',
      amount: 75,
      occurred_date: '2026-05-08',
    });
    const draft = buildInformalEntryTransactionDraft({
      entry,
      debt,
      counterparty: person,
    });
    expect(draft.type).toBe('expense');
    expect(draft.debtEntryId).toBe('ent-1');
    expect(draft.amount).toBe(75);

    const monthList = filterInstallmentsByMonth(
      [
        normalizeDebtInstallment({
          id: 'i-over',
          debt_id: 'd-snake',
          amount: 100,
          due_date: '2026-05-02',
          status: 'pending',
        }),
      ],
      [debt],
      '2026-05',
      '2026-05-10'
    );
    expect(monthList[0].effectiveStatus).toBe('overdue');
  });
});
