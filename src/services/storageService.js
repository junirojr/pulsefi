/**
 * Safe localStorage persistence helpers.
 */

export function readStorageJSON(storageKey, fallbackValue) {
  try {
    const serialized = localStorage.getItem(storageKey);
    if (!serialized) return fallbackValue;
    return JSON.parse(serialized);
  } catch {
    return fallbackValue;
  }
}

export function writeStorageJSON(storageKey, payload) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(payload));
  } catch (storageError) {
    console.error(`Failed to write "${storageKey}" to localStorage:`, storageError);
  }
}

export function removeStorageKey(storageKey) {
  try {
    localStorage.removeItem(storageKey);
  } catch (storageError) {
    console.error(`Failed to remove "${storageKey}" from localStorage:`, storageError);
  }
}

export function readStorageNumber(storageKey, fallbackNumber) {
  try {
    const parsedNumber = parseFloat(localStorage.getItem(storageKey));
    const isPositiveFinite = !isNaN(parsedNumber) && parsedNumber > 0;
    if (!isPositiveFinite) return fallbackNumber;
    return parsedNumber;
  } catch {
    return fallbackNumber;
  }
}

export function writeStorageNumber(storageKey, numericValue) {
  try {
    localStorage.setItem(storageKey, String(numericValue));
  } catch (storageError) {
    console.error(`Failed to write "${storageKey}" to localStorage:`, storageError);
  }
}
