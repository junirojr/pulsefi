import { describe, it, expect } from 'vitest';
import {
  getQuickStartServices,
  searchServiceCatalog,
} from '../serviceCatalog';
import {
  calculateCategoryBreakdown,
  normalizeSubscription,
} from '../subscriptions';

describe('Service catalog autocomplete & custom categories', () => {
  it('matches popular services by prefix and keyword aliases', () => {
    const netflixMatches = searchServiceCatalog('netf');
    expect(netflixMatches[0].name).toBe('Netflix');
    expect(netflixMatches[0].category).toBe('Streaming');
    expect(netflixMatches[0].price).toBeGreaterThan(0);

    const hboMatches = searchServiceCatalog('hbo');
    expect(hboMatches.some((service) => service.name === 'Max')).toBe(true);

    const musicMatches = searchServiceCatalog('música');
    expect(
      musicMatches.some((service) => service.name === 'Spotify Premium')
    ).toBe(true);
  });

  it('returns curated quick-start services for onboarding', () => {
    const quickServices = getQuickStartServices();
    expect(quickServices.length).toBeGreaterThanOrEqual(4);
    expect(quickServices.some((service) => service.name === 'Netflix')).toBe(true);
  });

  it('preserves user-created custom categories and uses custom colors in breakdown', () => {
    const customSub = normalizeSubscription({
      name: 'Petlove Clube',
      price: 79.9,
      currency: 'BRL',
      cycle: 'monthly',
      category: 'Pet & Casa',
    });

    expect(customSub.category).toBe('Pet & Casa');

    const longCategorySub = normalizeSubscription({
      name: 'Teste',
      price: 10,
      category: 'C'.repeat(60),
    });
    expect(longCategorySub.category.length).toBe(32);

    const breakdown = calculateCategoryBreakdown([customSub], 79.9, 5.8, {
      'Pet & Casa': { color: '#ec4899', iconName: 'Tag' },
    });
    expect(breakdown).toHaveLength(1);
    expect(breakdown[0].name).toBe('Pet & Casa');
    expect(breakdown[0].color).toBe('#ec4899');
  });
});
