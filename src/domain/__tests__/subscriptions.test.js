import { describe, it, expect } from 'vitest';
import {
  advanceBillingDate,
  calculateAnnualCashflowProjection,
  calculateBudgetStatus,
  calculateCategoryBreakdown,
  calculateFinancialMetrics,
  convertToBRL,
  filterAndSortSubscriptions,
  getDaysUntil,
  getMonthlyEquivalentBRL,
  normalizeSubscription,
} from '../subscriptions';

describe('domain/subscriptions', () => {
  describe('advanceBillingDate (boundary value analysis)', () => {
    it('advances standard monthly billing dates by one month', () => {
      expect(advanceBillingDate('2026-11-15', 'monthly')).toBe('2026-12-15');
    });

    it('clamps month-end overflow on non-leap February (Jan 31 -> Feb 28)', () => {
      expect(advanceBillingDate('2027-01-31', 'monthly')).toBe('2027-02-28');
    });

    it('clamps month-end overflow on leap-year February (Jan 31 -> Feb 29)', () => {
      expect(advanceBillingDate('2028-01-31', 'monthly')).toBe('2028-02-29');
    });

    it('advances annual billing dates by exactly one year', () => {
      expect(advanceBillingDate('2026-12-06', 'annual')).toBe('2027-12-06');
    });
  });

  describe('currency conversion and monthly equivalence', () => {
    it('converts USD amounts to BRL using provided exchange rate', () => {
      expect(convertToBRL(10, 'USD', 5.8)).toBeCloseTo(58, 2);
      expect(convertToBRL(25, 'BRL', 5.8)).toBe(25);
    });

    it('divides annual USD plans by 12 after BRL conversion', () => {
      const annualUsdPlan = { price: 120, currency: 'USD', cycle: 'annual' };
      expect(getMonthlyEquivalentBRL(annualUsdPlan, 6.0)).toBeCloseTo(60, 2);
    });
  });

  describe('normalizeSubscription (legacy and malformed records)', () => {
    it('maps legacy fields and defaults empty categories/unknown workspaces safely', () => {
      const normalized = normalizeSubscription({
        id: 'legacy_1',
        name: '  Figma  ',
        amount: '15.00',
        currency: 'USD',
        cycle: 'Anual',
        category: '   ',
        workspace: 'InvalidWorkspace',
        nextBillingDate: '2026-12-20',
      });

      expect(normalized).toEqual({
        id: 'legacy_1',
        name: 'Figma',
        price: 15,
        currency: 'USD',
        cycle: 'annual',
        category: 'Outros',
        workspace: 'Pessoal',
        cardMeta: 'Mastercard •• 4242',
        dueDate: '2026-12-20',
        status: 'active',
        manageUrl: '',
        notes: '',
        priceHistory: [],
      });
    });
  });

  describe('calculateFinancialMetrics and calculateCategoryBreakdown', () => {
    const referenceDate = new Date(2026, 11, 2); // 2026-12-02
    const sampleList = [
      {
        id: '1',
        name: 'Spotify',
        price: 20,
        currency: 'BRL',
        cycle: 'monthly',
        category: 'Streaming',
        workspace: 'Pessoal',
        dueDate: '2026-12-05',
      },
      {
        id: '2',
        name: 'Copilot',
        price: 10,
        currency: 'USD',
        cycle: 'monthly',
        category: 'Software & Nuvem',
        workspace: 'Trabalho',
        dueDate: '2026-12-25',
      },
      {
        id: '3',
        name: 'Alura',
        price: 1200,
        currency: 'BRL',
        cycle: 'annual',
        category: 'Educação',
        workspace: 'Trabalho',
        dueDate: '2026-12-03',
      },
    ];

    it('computes monthly, annual, average, USD count, and 7-day upcoming bills', () => {
      const metrics = calculateFinancialMetrics(sampleList, 5.0, referenceDate);

      // 20 + (10 * 5) + (1200 / 12) = 170
      expect(metrics.monthlyTotal).toBeCloseTo(170, 2);
      expect(metrics.annualTotal).toBeCloseTo(2040, 2);
      expect(metrics.average).toBeCloseTo(170 / 3, 2);
      expect(metrics.usdCount).toBe(1);
      expect(metrics.upcoming.map((bill) => bill.name)).toEqual(['Alura', 'Spotify']);
    });

    it('sorts category breakdown descending by monthly spend and handles empty lists', () => {
      const breakdown = calculateCategoryBreakdown(sampleList, 170, 5.0);
      expect(breakdown.map((slice) => slice.name)).toEqual([
        'Educação',
        'Software & Nuvem',
        'Streaming',
      ]);
      expect(calculateCategoryBreakdown([], 0, 5.0)).toEqual([]);
    });
  });

  describe('calculateAnnualCashflowProjection', () => {
    it('allocates full annual renewal into its billing month and flags peak month', () => {
      const referenceDate = new Date(2026, 11, 2); // Dec 2026
      const subscriptions = [
        {
          id: 'm1',
          name: 'Netflix',
          price: 50,
          currency: 'BRL',
          cycle: 'monthly',
          dueDate: '2026-12-10',
        },
        {
          id: 'a1',
          name: 'Alura Anual',
          price: 1200,
          currency: 'BRL',
          cycle: 'annual',
          dueDate: '2027-02-15',
        },
      ];

      const projection = calculateAnnualCashflowProjection(
        subscriptions,
        5.8,
        referenceDate
      );

      expect(projection.months).toHaveLength(12);
      expect(projection.months[0].total).toBe(50); // Dec 2026
      expect(projection.months[2].total).toBe(1250); // Feb 2027 spike
      expect(projection.peakMonth?.key).toBe('2027-02');
      expect(projection.months[2].renewalNames).toEqual(['Alura Anual']);
    });
  });

  describe('calculateBudgetStatus (equivalence partitioning)', () => {
    it('returns unconfigured status when budget is null or zero', () => {
      expect(calculateBudgetStatus(250, null).isConfigured).toBe(false);
      expect(calculateBudgetStatus(250, 0).isConfigured).toBe(false);
    });

    it('flags near-limit (>= 80%) and over-budget (> 100%) states accurately', () => {
      const healthy = calculateBudgetStatus(200, 400);
      expect(healthy.isNearLimit).toBe(false);
      expect(healthy.isOverBudget).toBe(false);

      const warning = calculateBudgetStatus(340, 400);
      expect(warning.isNearLimit).toBe(true);
      expect(warning.isOverBudget).toBe(false);

      const exceeded = calculateBudgetStatus(450, 400);
      expect(exceeded.isOverBudget).toBe(true);
      expect(exceeded.barPercent).toBe(100);
      expect(exceeded.remaining).toBe(-50);
    });
  });

  describe('filterAndSortSubscriptions and getDaysUntil', () => {
    it('filters by query/category and orders by nearest due date', () => {
      const list = [
        {
          id: 'b',
          name: 'Spotify',
          category: 'Streaming',
          workspace: 'Pessoal',
          cardMeta: 'Visa 1111',
          dueDate: '2026-12-20',
        },
        {
          id: 'a',
          name: 'Prime Video',
          category: 'Streaming',
          workspace: 'Pessoal',
          cardMeta: 'Master 2222',
          dueDate: '2026-12-05',
        },
      ];

      const result = filterAndSortSubscriptions(list, {
        category: 'Streaming',
        query: 'master',
      });
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('a');
      expect(getDaysUntil('', new Date(2026, 11, 2))).toBe(999);
    });
  });
});
