/**
 * Serviço de persistência local segura via localStorage.
 */

/**
 * Lê e desserializa um valor JSON do localStorage.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
export function readStorageJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Serializa e grava um valor JSON no localStorage.
 * @param {string} key
 * @param {unknown} value
 */
export function writeStorageJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Falha ao gravar "${key}" no localStorage:`, err);
  }
}

/**
 * Lê um número positivo do localStorage com fallback seguro.
 * @param {string} key
 * @param {number} fallback
 * @returns {number}
 */
export function readStorageNumber(key, fallback) {
  try {
    const parsed = parseFloat(localStorage.getItem(key));
    return !isNaN(parsed) && parsed > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Grava um valor numérico como string no localStorage.
 * @param {string} key
 * @param {number} value
 */
export function writeStorageNumber(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch (err) {
    console.error(`Falha ao gravar "${key}" no localStorage:`, err);
  }
}
