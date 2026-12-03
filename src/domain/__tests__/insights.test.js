import { describe, it, expect } from 'vitest';
import {
  buildBillingCalendarMonth,
  calculatePausedSavings,
  calculatePaymentMethodBreakdown,
  calculatePersonalInflation,
  findTopBudgetVillain,
  sanitizeManageUrl,
} from '../insights';
import {
  calculateFinancialMetrics,
  normalizeSubscription,
} from '../subscriptions';

describe('Financial Insights, Statuses, Inflation & Billing Calendar', () => {
  const sampleSubs = [
    normalizeSubscription({
      id: 's1',
      name: 'SmartFit',
      price: 139.9,
      currency: 'BRL',
      cycle: 'monthly',
      category: 'Saúde & Fitness',
      cardMeta: 'Nubank •• 1111',
      dueDate: '2026-12-10',
      status: 'active',
    }),
    normalizeSubscription({
      id: 's2',
      name: 'Netflix',
      price: 44.9,
      currency: 'BRL',
      cycle: 'monthly',
      category: 'Streaming',
      cardMeta: 'Nubank •• 1111',
      dueDate: '2026-12-10',
      status: 'active',
      manageUrl: 'https://www.netflix.com/youraccount',
      priceHistory: [{ date: '2026-01-01', price: 39.9, currency: 'BRL' }],
    }),
    normalizeSubscription({
      id: 's3',
      name: 'Claude Pro',
      price: 20,
      currency: 'USD',
      cycle: 'monthly',
      category: 'Software & Nuvem',
      cardMeta: 'Inter •• 2222',
      dueDate: '2026-12-15',
      status: 'trial',
    }),
    normalizeSubscription({
      id: 's4',
      name: 'Disney+',
      price: 43.9,
      currency: 'BRL',
      cycle: 'monthly',
      category: 'Streaming',
      cardMeta: 'Inter •• 2222',
      dueDate: '2026-12-20',
      status: 'paused',
    }),
  ];

  it('excludes paused subscriptions from active spend and computes paused savings', () => {
    const metrics = calculateFinancialMetrics(sampleSubs, 5.8, new Date(2026, 11, 3));
    expect(metrics.count).toBe(3);
    expect(metrics.pausedCount).toBe(1);
    expect(metrics.trialCount).toBe(1);
    expect(metrics.monthlyTotal).toBeCloseTo(139.9 + 44.9 + 116.0, 2);

    const savings = calculatePausedSavings(sampleSubs, 5.8);
    expect(savings.pausedCount).toBe(1);
    expect(savings.monthlySaved).toBe(43.9);
    expect(savings.annualSaved).toBe(526.8);
  });

  it('groups spend by card / payment method and identifies the top budget villain', () => {
    const breakdown = calculatePaymentMethodBreakdown(sampleSubs, 5.8);
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].label).toBe('Nubank •• 1111');
    expect(breakdown[0].count).toBe(2);
    expect(breakdown[0].monthlyTotal).toBe(184.8);
    expect(breakdown[1].label).toBe('Inter •• 2222');
    expect(breakdown[1].monthlyTotal).toBe(116);

    const villain = findTopBudgetVillain(sampleSubs, 300.8, 5.8);
    expect(villain.name).toBe('SmartFit');
    expect(villain.percent).toBe(47);
  });

  it('calculates personal subscription inflation from priceHistory', () => {
    const inflation = calculatePersonalInflation(sampleSubs, 5.8);
    expect(inflation.adjustedCount).toBe(1);
    expect(inflation.deltaBrl).toBe(5);
    expect(inflation.deltaPercent).toBe(13);
    expect(inflation.items[0].name).toBe('Netflix');
  });

  it('builds a billing calendar month grouping multiple bills on the same day', () => {
    const calendar = buildBillingCalendarMonth(sampleSubs, 2026, 11, 5.8);
    expect(calendar.daysInMonth).toBe(31);

    const day10 = calendar.days.find((day) => day.day === 10);
    expect(day10.bills).toHaveLength(2);
    expect(day10.totalBrl).toBe(184.8);

    const day20 = calendar.days.find((day) => day.day === 20);
    expect(day20.bills).toHaveLength(0);
  });

  it('sanitizes manageUrl strictly to http/https and rejects javascript: URLs', () => {
    expect(sanitizeManageUrl('https://netflix.com/youraccount')).toBe(
      'https://netflix.com/youraccount'
    );
    expect(sanitizeManageUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeManageUrl('not-a-url')).toBe('');
  });
});
