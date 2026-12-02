import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  CATEGORIES,
  CUSTOM_CATEGORY_COLORS,
  STORAGE_KEYS,
} from '../domain/constants';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from '../services/storageService';

const MAX_CATEGORY_NAME_LENGTH = 32;

/**
 * Manages user-defined categories merged with built-in categories.
 * Also automatically restores any custom categories referenced by cloud-synced subscriptions.
 */
export function useCustomCategories(subscriptions = []) {
  const [customCategories, setCustomCategories] = useState(loadInitialCategories);

  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.CUSTOM_CATEGORIES, customCategories);
  }, [customCategories]);

  const allCategories = useMemo(() => {
    const merged = [...CATEGORIES];
    const seenIds = new Set(CATEGORIES.map((category) => category.id.toLowerCase()));

    for (const custom of customCategories) {
      const key = custom.id.toLowerCase();
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      merged.push(custom);
    }

    for (const subscription of subscriptions) {
      const categoryName = String(subscription.category || '').trim();
      if (!categoryName) continue;
      const key = categoryName.toLowerCase();
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      merged.push({
        id: categoryName,
        label: categoryName,
        color: pickColorForName(categoryName),
        iconName: 'Tag',
        isCustom: true,
      });
    }

    return merged;
  }, [customCategories, subscriptions]);

  const categoryMetaMap = useMemo(
    () =>
      Object.fromEntries(
        allCategories.map(({ id, color, iconName }) => [id, { color, iconName }])
      ),
    [allCategories]
  );

  const addCategory = useCallback(
    (rawName, preferredColor) => {
      const trimmedName = String(rawName || '')
        .trim()
        .slice(0, MAX_CATEGORY_NAME_LENGTH);
      if (!trimmedName) return null;

      const existingMatch = allCategories.find(
        (category) => category.id.toLowerCase() === trimmedName.toLowerCase()
      );
      if (existingMatch) return existingMatch;

      const nextCategory = {
        id: trimmedName,
        label: trimmedName,
        color: preferredColor || pickColorForName(trimmedName),
        iconName: 'Tag',
        isCustom: true,
      };

      setCustomCategories((previous) => [...previous, nextCategory]);
      return nextCategory;
    },
    [allCategories]
  );

  const clearCustomCategories = useCallback(() => {
    setCustomCategories([]);
    removeStorageKey(STORAGE_KEYS.CUSTOM_CATEGORIES);
  }, []);

  return {
    allCategories,
    customCategories,
    categoryMetaMap,
    addCategory,
    clearCustomCategories,
  };
}

function loadInitialCategories() {
  const stored = readStorageJSON(STORAGE_KEYS.CUSTOM_CATEGORIES, []);
  if (!Array.isArray(stored)) return [];

  return stored
    .filter((item) => item && typeof item.id === 'string' && item.id.trim())
    .map((item) => ({
      id: item.id.trim().slice(0, MAX_CATEGORY_NAME_LENGTH),
      label: String(item.label || item.id).trim().slice(0, MAX_CATEGORY_NAME_LENGTH),
      color: item.color || pickColorForName(item.id),
      iconName: 'Tag',
      isCustom: true,
    }));
}

function pickColorForName(categoryName) {
  let hash = 0;
  for (let index = 0; index < categoryName.length; index += 1) {
    hash = (hash * 31 + categoryName.charCodeAt(index)) % 100000;
  }
  const colorIndex = Math.abs(hash) % CUSTOM_CATEGORY_COLORS.length;
  return CUSTOM_CATEGORY_COLORS[colorIndex];
}
