import { describe, it, expect } from 'vitest';
import {
  buildDueAlertsSummary,
  shouldTriggerDailyNotification,
} from '../alerts';

describe('domain/alerts', () => {
  const referenceDate = new Date(2026, 11, 2); // 2026-12-02

  it('returns empty summary message when no subscriptions fall within window', () => {
    const summary = buildDueAlertsSummary(
      [
        {
          id: '1',
          name: 'Prime',
          price: 166.8,
          currency: 'BRL',
          workspace: 'Pessoal',
          dueDate: '2026-12-20',
        },
      ],
      5.8,
      7,
      referenceDate
    );

    expect(summary.count).toBe(0);
    expect(summary.totalBrl).toBe(0);
    expect(summary.title).toContain('Nenhuma cobrança próxima');
  });

  it('builds sorted alert preview with overflow counter when > 3 bills are due', () => {
    const subscriptions = [
      { id: '1', name: 'Sub A', price: 10, currency: 'BRL', workspace: 'Pessoal', dueDate: '2026-12-06' },
      { id: '2', name: 'Sub B', price: 20, currency: 'BRL', workspace: 'Pessoal', dueDate: '2026-12-02' },
      { id: '3', name: 'Sub C', price: 10, currency: 'USD', workspace: 'Trabalho', dueDate: '2026-12-04' },
      { id: '4', name: 'Sub D', price: 30, currency: 'BRL', workspace: 'Pessoal', dueDate: '2026-12-07' },
    ];

    const summary = buildDueAlertsSummary(subscriptions, 5.0, 7, referenceDate);

    expect(summary.count).toBe(4);
    expect(summary.totalBrl).toBe(110); // 10 + 20 + 50 + 30
    expect(summary.items[0].name).toBe('Sub B');
    expect(summary.body).toContain('Sub B (hoje)');
    expect(summary.body).toContain('e +1.');
  });

  it('deduplicates daily automatic browser notifications by ISO date', () => {
    const today = new Date(2026, 11, 2, 14, 30);
    expect(shouldTriggerDailyNotification('2026-12-02', today)).toBe(false);
    expect(shouldTriggerDailyNotification('2026-12-01', today)).toBe(true);
    expect(shouldTriggerDailyNotification(null, today)).toBe(true);
  });
});
