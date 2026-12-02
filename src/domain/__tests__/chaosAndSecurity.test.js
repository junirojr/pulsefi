import { describe, it, expect, beforeEach } from 'vitest';
import {
  advanceBillingDate,
  getDaysUntil,
  isValidIsoDate,
  normalizeSubscription,
} from '../subscriptions';
import { STORAGE_KEYS } from '../constants';
import {
  escapeCsvField,
  extractValidatedBackupPayload,
} from '../../services/transferService';
import { clearAccountLocalStorage } from '../../services/cloudSyncService';

describe('Chaos, Unpredictable User Inputs & Security Hardening', () => {
  describe('date boundary and malformed date resilience', () => {
    it('rejects impossible calendar dates and malformed strings', () => {
      expect(isValidIsoDate('2027-02-29')).toBe(false);
      expect(isValidIsoDate('2028-02-29')).toBe(true);
      expect(isValidIsoDate('9999-99-99')).toBe(false);
      expect(isValidIsoDate('not-a-date')).toBe(false);
      expect(isValidIsoDate(null)).toBe(false);
    });

    it('never produces NaN when computing days or advancing malformed dates', () => {
      expect(getDaysUntil('9999-99-99')).toBe(999);
      expect(getDaysUntil('invalid')).toBe(999);

      const advanced = advanceBillingDate('invalid-date', 'monthly');
      expect(isValidIsoDate(advanced)).toBe(true);
    });
  });

  describe('extreme numbers, negative values, and oversized strings', () => {
    it('clamps negative, NaN, Infinity, and absurdly large prices safely', () => {
      expect(normalizeSubscription({ name: 'Neg', price: -50 }).price).toBe(0);
      expect(normalizeSubscription({ name: 'NaN', price: 'abc' }).price).toBe(0);
      expect(normalizeSubscription({ name: 'Inf', price: Infinity }).price).toBe(0);
      expect(
        normalizeSubscription({ name: 'Huge', price: 999999999999 }).price
      ).toBe(10000000);
    });

    it('truncates excessively long names and payment labels without crashing', () => {
      const longName = 'A'.repeat(500);
      const longCard = 'B'.repeat(200);
      const normalized = normalizeSubscription({
        name: longName,
        price: 10,
        cardMeta: longCard,
      });

      expect(normalized.name.length).toBe(80);
      expect(normalized.cardMeta.length).toBe(50);
    });
  });

  describe('CSV formula injection protection', () => {
    it('neutralizes Excel formula prefixes (=, +, -, @) inside CSV cells', () => {
      expect(escapeCsvField("=cmd|'/C calc'!A0")).toBe(`"'=cmd|'/C calc'!A0"`);
      expect(escapeCsvField('+SUM(1,2)')).toBe(`"'+SUM(1,2)"`);
      expect(escapeCsvField('-10+20')).toBe(`"'-10+20"`);
      expect(escapeCsvField('@HYPERLINK("http://evil")')).toBe(
        `"'@HYPERLINK(""http://evil"")"`
      );
      expect(escapeCsvField('Spotify Premium')).toBe('"Spotify Premium"');
    });
  });

  describe('malicious or oversized JSON backup imports', () => {
    it('caps oversized backups at 500 items and filters empty entries', () => {
      const hugeBackup = {
        usdRate: 6.1,
        monthlyBudget: -100,
        subscriptions: Array.from({ length: 700 }, (_, idx) => ({
          name: `Service ${idx}`,
          price: 10,
        })),
      };

      const validated = extractValidatedBackupPayload(hugeBackup);
      expect(validated.subscriptions).toHaveLength(500);
      expect(validated.monthlyBudget).toBeNull();
      expect(validated.usdRate).toBe(6.1);
    });

    it('rejects non-backup payloads and empty lists with clear errors', () => {
      expect(() => extractValidatedBackupPayload({ foo: 'bar' })).toThrow();
      expect(() => extractValidatedBackupPayload({ subscriptions: [] })).toThrow();
    });
  });

  describe('account switch isolation on sign-out', () => {
    beforeEach(() => {
      const memoryStore = new Map();
      globalThis.localStorage = {
        getItem: (key) => memoryStore.get(key) ?? null,
        setItem: (key, val) => memoryStore.set(key, String(val)),
        removeItem: (key) => memoryStore.delete(key),
        clear: () => memoryStore.clear(),
      };
    });

    it('purges all account-scoped localStorage keys on sign-out to prevent leakage to Account B', () => {
      localStorage.setItem(STORAGE_KEYS.SUBSCRIPTIONS, '[{"name":"Private Plan"}]');
      localStorage.setItem(STORAGE_KEYS.USD_RATE, '6.45');
      localStorage.setItem(STORAGE_KEYS.MONTHLY_BUDGET, '1200');
      localStorage.setItem(
        STORAGE_KEYS.ALERT_PREFS,
        '{"emailAddress":"userA@private.com","webhookSecret":"super-secret"}'
      );
      localStorage.setItem(STORAGE_KEYS.LAST_NOTIFIED, '2026-12-02');

      clearAccountLocalStorage();

      expect(localStorage.getItem(STORAGE_KEYS.SUBSCRIPTIONS)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.USD_RATE)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.MONTHLY_BUDGET)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.ALERT_PREFS)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.LAST_NOTIFIED)).toBeNull();
    });
  });
});
