// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../../domain/constants';
import { usePrivacyMode } from '../usePrivacyMode';

describe('usePrivacyMode', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.privacy;
  });

  it('toggles privacy mode, updates document dataset, and persists to localStorage', () => {
    const { result } = renderHook(() => usePrivacyMode());

    expect(result.current.isPrivacyMode).toBe(false);
    expect(document.documentElement.dataset.privacy).toBeUndefined();

    act(() => {
      result.current.togglePrivacyMode();
    });

    expect(result.current.isPrivacyMode).toBe(true);
    expect(document.documentElement.dataset.privacy).toBe('true');
    expect(localStorage.getItem(STORAGE_KEYS.PRIVACY_MODE)).toBe('true');

    act(() => {
      result.current.togglePrivacyMode();
    });

    expect(result.current.isPrivacyMode).toBe(false);
    expect(document.documentElement.dataset.privacy).toBeUndefined();
    expect(localStorage.getItem(STORAGE_KEYS.PRIVACY_MODE)).toBe('false');
  });

  it('toggles privacy mode on Shift+P shortcut outside inputs', () => {
    const { result } = renderHook(() => usePrivacyMode());

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'P', shiftKey: true, bubbles: true })
      );
    });

    expect(result.current.isPrivacyMode).toBe(true);
  });
});
