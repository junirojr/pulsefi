import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS } from '../domain/constants';
import { readStorageJSON, writeStorageJSON } from '../services/storageService';

/**
 * Manages Privacy Mode (blurs sensitive monetary figures via CSS attribute)
 * with localStorage persistence and Shift+P keyboard shortcut.
 */
export function usePrivacyMode() {
  const [isPrivacyMode, setIsPrivacyMode] = useState(() =>
    Boolean(readStorageJSON(STORAGE_KEYS.PRIVACY_MODE, false))
  );

  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.PRIVACY_MODE, isPrivacyMode);
    if (isPrivacyMode) {
      document.documentElement.dataset.privacy = 'true';
      return;
    }
    delete document.documentElement.dataset.privacy;
  }, [isPrivacyMode]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const targetTag = String(event.target?.tagName || '').toLowerCase();
      if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') {
        return;
      }
      if (event.shiftKey && (event.key === 'P' || event.key === 'p')) {
        event.preventDefault();
        setIsPrivacyMode((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setIsPrivacyMode((prev) => !prev);
  }, []);

  return { isPrivacyMode, togglePrivacyMode };
}
