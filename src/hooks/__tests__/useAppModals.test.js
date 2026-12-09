// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAppModals } from '../useAppModals';

describe('useAppModals', () => {
  it('initializes all modals closed and supports open/close/resetAllModals', () => {
    const { result } = renderHook(() => useAppModals());

    expect(result.current.isModalOpen).toBe(false);
    expect(result.current.cloudModalState.isOpen).toBe(false);
    expect(result.current.transactionModalState.isOpen).toBe(false);

    act(() => {
      result.current.setIsModalOpen(true);
      result.current.setPresetService({ name: 'Spotify' });
      result.current.setTransactionModalState({
        isOpen: true,
        editingTransaction: { id: 'tx1' },
      });
      result.current.setCloudModalState({
        isOpen: true,
        tab: 'alerts',
        authMode: 'signup',
      });
    });

    expect(result.current.isModalOpen).toBe(true);
    expect(result.current.presetService).toEqual({ name: 'Spotify' });
    expect(result.current.transactionModalState.isOpen).toBe(true);
    expect(result.current.cloudModalState.tab).toBe('alerts');

    act(() => {
      result.current.closeSubscriptionModal();
      result.current.closeCloudModal();
    });

    expect(result.current.isModalOpen).toBe(false);
    expect(result.current.presetService).toBeNull();
    expect(result.current.cloudModalState.isOpen).toBe(false);

    act(() => {
      result.current.setIsAuditModalOpen(true);
      result.current.setGoalModalState({ isOpen: true, editingGoal: { id: 'g1' } });
      result.current.resetAllModals();
    });

    expect(result.current.isAuditModalOpen).toBe(false);
    expect(result.current.goalModalState.isOpen).toBe(false);
    expect(result.current.transactionModalState.isOpen).toBe(false);
  });
});
