import { describe, it, expect } from 'vitest';
import {
  advanceBillingDate,
  calculateAnnualCashflowProjection,
  calculateBudgetStatus,
  calculateCategoryBreakdown,
  calculateFinancialMetrics,
  filterAndSortSubscriptions,
  normalizeSubscription,
} from '../subscriptions';
import { buildDueAlertsSummary } from '../alerts';

describe('User Journeys — Fictional Personas', () => {
  const referenceDate = new Date(2026, 11, 2); // 2026-12-02

  it('Persona 1 (Ana — Freelance Dev): separates USD work tools from personal plans and handles FX spikes', () => {
    const anaSubscriptions = [
      normalizeSubscription({
        id: 'ana_1',
        name: 'GitHub Copilot Pro',
        price: 10,
        currency: 'USD',
        cycle: 'monthly',
        category: 'Software & Nuvem',
        workspace: 'Trabalho',
        dueDate: '2026-12-05',
      }),
      normalizeSubscription({
        id: 'ana_2',
        name: 'Figma Professional',
        price: 144,
        currency: 'USD',
        cycle: 'annual',
        category: 'Software & Nuvem',
        workspace: 'Trabalho',
        dueDate: '2027-03-10',
      }),
      normalizeSubscription({
        id: 'ana_3',
        name: 'Spotify Duo',
        price: 27.9,
        currency: 'BRL',
        cycle: 'monthly',
        category: 'Streaming',
        workspace: 'Pessoal',
        dueDate: '2026-12-04',
      }),
    ];

    const workOnly = anaSubscriptions.filter((sub) => sub.workspace === 'Trabalho');
    const workMetricsAt580 = calculateFinancialMetrics(workOnly, 5.8, referenceDate);
    const workMetricsAt620 = calculateFinancialMetrics(workOnly, 6.2, referenceDate);

    // Work monthly: (10 + 144/12) = US$ 22/month
    expect(workMetricsAt580.monthlyTotal).toBeCloseTo(127.6, 2);
    expect(workMetricsAt620.monthlyTotal).toBeCloseTo(136.4, 2);
    expect(workMetricsAt620.usdCount).toBe(2);

    const cashflow = calculateAnnualCashflowProjection(workOnly, 6.0, referenceDate);
    // March 2027 (index 3) spikes with Figma annual renewal: (10 + 144) * 6 = 924
    expect(cashflow.peakMonth?.key).toBe('2027-03');
    expect(cashflow.months[3].total).toBeCloseTo(924, 2);
  });

  it('Persona 2 (Lucas — Student): tracks tight R$ 150 budget, triggers over-budget alert, and marks bill paid', () => {
    const lucasSubscriptions = [
      normalizeSubscription({
        id: 'lucas_1',
        name: 'SmartFit',
        price: 119.9,
        currency: 'BRL',
        cycle: 'monthly',
        category: 'Saúde & Fitness',
        workspace: 'Pessoal',
        dueDate: '2026-12-03',
      }),
      normalizeSubscription({
        id: 'lucas_2',
        name: 'Spotify Universitário',
        price: 11.9,
        currency: 'BRL',
        cycle: 'monthly',
        category: 'Streaming',
        workspace: 'Pessoal',
        dueDate: '2026-12-06',
      }),
      normalizeSubscription({
        id: 'lucas_3',
        name: 'Alura',
        price: 360,
        currency: 'BRL',
        cycle: 'annual',
        category: 'Educação',
        workspace: 'Pessoal',
        dueDate: '2026-12-20',
      }),
    ];

    const metrics = calculateFinancialMetrics(lucasSubscriptions, 5.8, referenceDate);
    // 119.9 + 11.9 + 30 = 161.80 -> exceeds R$ 150 budget
    const budgetStatus = calculateBudgetStatus(metrics.monthlyTotal, 150);
    expect(budgetStatus.isOverBudget).toBe(true);
    expect(budgetStatus.remaining).toBeCloseTo(-11.8, 2);

    // Lucas marks SmartFit paid -> leaves 7-day alert window
    const updatedAfterPayment = lucasSubscriptions.map((sub) => {
      if (sub.id !== 'lucas_1') return sub;
      return { ...sub, dueDate: advanceBillingDate(sub.dueDate, sub.cycle) };
    });

    const alertSummary = buildDueAlertsSummary(
      updatedAfterPayment,
      5.8,
      7,
      referenceDate
    );
    expect(alertSummary.count).toBe(1);
    expect(alertSummary.items[0].name).toBe('Spotify Universitário');
  });

  it('Persona 3 (Carla — Multi-device user): searches by payment card, filters categories, and audits breakdown', () => {
    const carlaSubscriptions = [
      normalizeSubscription({
        id: 'carla_1',
        name: 'Netflix 4K',
        price: 59.9,
        currency: 'BRL',
        cycle: 'monthly',
        category: 'Streaming',
        workspace: 'Pessoal',
        cardMeta: 'Nubank •• 7710',
        dueDate: '2026-12-15',
      }),
      normalizeSubscription({
        id: 'carla_2',
        name: 'AWS Route53',
        price: 5,
        currency: 'USD',
        cycle: 'monthly',
        category: 'Software & Nuvem',
        workspace: 'Trabalho',
        cardMeta: 'Inter Corp •• 3301',
        dueDate: '2026-12-09',
      }),
    ];

    const nubankMatches = filterAndSortSubscriptions(carlaSubscriptions, {
      category: 'ALL',
      query: 'nubank',
    });
    expect(nubankMatches).toHaveLength(1);
    expect(nubankMatches[0].name).toBe('Netflix 4K');

    const metrics = calculateFinancialMetrics(carlaSubscriptions, 6.0, referenceDate);
    const breakdown = calculateCategoryBreakdown(
      carlaSubscriptions,
      metrics.monthlyTotal,
      6.0
    );
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].name).toBe('Streaming');
    expect(breakdown[0].percent + breakdown[1].percent).toBe(100);
  });
});
