import { describe, it, expect } from 'vitest';
import {
  applyMovementToInvestment,
  calculatePortfolioSummary,
  calculateRebalancingSuggestions,
  normalizeInvestment,
  normalizeInvestmentMovement,
} from '../investments';

describe('Wave 6 — Investments portfolio & rebalancing', () => {
  it('normalizes investment and movement records from snake_case Supabase rows', () => {
    const asset = normalizeInvestment({
      id: 'inv-1',
      name: '  CDB Inter 100% CDI  ',
      ticker: ' petr4 ',
      asset_class: 'acoes',
      institution: 'Inter',
      quantity: 10,
      invested_amount: 350,
      current_value: 390,
      liquidity: 'diaria',
      maturity_date: '2028-01-15',
    });

    expect(asset).toMatchObject({
      id: 'inv-1',
      name: 'CDB Inter 100% CDI',
      ticker: 'PETR4',
      assetClass: 'acoes',
      institution: 'Inter',
      quantity: 10,
      investedAmount: 350,
      currentValue: 390,
      maturityDate: '2028-01-15',
    });

    const mov = normalizeInvestmentMovement({
      id: 'mov-1',
      investment_id: 'inv-1',
      movement_type: 'dividend',
      amount: 25.5,
      occurred_date: '2026-12-05',
    });
    expect(mov).toMatchObject({
      investmentId: 'inv-1',
      movementType: 'dividend',
      amount: 25.5,
      occurredDate: '2026-12-05',
    });
  });

  it('applies deposit, withdrawal, and dividend movements accurately', () => {
    const base = normalizeInvestment({
      id: 'inv-1',
      name: 'Tesouro Selic',
      investedAmount: 1000,
      currentValue: 1200,
    });

    const afterDeposit = applyMovementToInvestment(base, {
      movementType: 'deposit',
      amount: 500,
    });
    expect(afterDeposit.investedAmount).toBe(1500);
    expect(afterDeposit.currentValue).toBe(1700);

    const afterDividend = applyMovementToInvestment(afterDeposit, {
      movementType: 'dividend',
      amount: 100,
    });
    expect(afterDividend.investedAmount).toBe(1500);
    expect(afterDividend.currentValue).toBe(1800);

    const afterHalfWithdrawal = applyMovementToInvestment(afterDividend, {
      movementType: 'withdrawal',
      amount: 900,
    });
    expect(afterHalfWithdrawal.currentValue).toBe(900);
    expect(afterHalfWithdrawal.investedAmount).toBe(750);
  });

  it('computes portfolio KPIs, monthly flows, and rebalancing guidance', () => {
    const investments = [
      normalizeInvestment({
        id: '1',
        name: 'RDB Nubank',
        assetClass: 'renda_fixa',
        institution: 'Nubank',
        investedAmount: 6000,
        currentValue: 6500,
      }),
      normalizeInvestment({
        id: '2',
        name: 'PETR4',
        ticker: 'PETR4',
        assetClass: 'acoes',
        institution: 'Inter',
        investedAmount: 2000,
        currentValue: 2500,
      }),
      normalizeInvestment({
        id: '3',
        name: 'Bitcoin',
        ticker: 'BTC',
        assetClass: 'cripto',
        institution: 'Binance',
        investedAmount: 1000,
        currentValue: 1000,
      }),
    ];

    const movements = [
      normalizeInvestmentMovement({
        id: 'm1',
        investmentId: '1',
        movementType: 'deposit',
        amount: 500,
        occurredDate: '2026-12-02',
      }),
      normalizeInvestmentMovement({
        id: 'm2',
        investmentId: '2',
        movementType: 'dividend',
        amount: 45,
        occurredDate: '2026-12-05',
      }),
      normalizeInvestmentMovement({
        id: 'm3',
        investmentId: '1',
        movementType: 'deposit',
        amount: 999,
        occurredDate: '2026-11-10',
      }),
    ];

    const summary = calculatePortfolioSummary({
      investments,
      movements,
      selectedMonth: '2026-12',
    });

    expect(summary.totalCurrentValue).toBe(10000);
    expect(summary.totalInvested).toBe(9000);
    expect(summary.totalReturnAmount).toBe(1000);
    expect(summary.totalReturnPct).toBe(11.11);
    expect(summary.monthDeposits).toBe(500);
    expect(summary.monthDividends).toBe(45);
    expect(summary.byClass[0]).toMatchObject({
      id: 'renda_fixa',
      value: 6500,
      pct: 65,
    });

    const rebalancing = calculateRebalancingSuggestions(summary, {
      renda_fixa: 50,
      acoes: 30,
      fiis: 10,
      cripto: 10,
    });

    expect(rebalancing.isTargetSumValid).toBe(true);
    const rfRow = rebalancing.rows.find((r) => r.id === 'renda_fixa');
    const acoesRow = rebalancing.rows.find((r) => r.id === 'acoes');
    const fiisRow = rebalancing.rows.find((r) => r.id === 'fiis');

    expect(rfRow.status).toBe('overweight');
    expect(acoesRow.status).toBe('underweight');
    expect(acoesRow.gapAmount).toBe(500);
    expect(fiisRow.status).toBe('underweight');
    expect(fiisRow.gapAmount).toBe(1000);
  });
});
