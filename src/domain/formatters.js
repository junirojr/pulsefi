/**
 * Formatadores puros para moeda (BRL/USD) e datas legíveis.
 */

const SHORT_MONTHS_PT = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
];

/**
 * Formata um valor numérico como moeda em pt-BR (BRL ou USD).
 * @param {number} value
 * @param {'BRL' | 'USD'} [currency='BRL']
 * @returns {string}
 */
export function formatCurrency(value, currency = 'BRL') {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currency === 'USD' ? 'USD' : 'BRL',
  }).format(Number(value) || 0);
}

/**
 * Formata uma data ISO (YYYY-MM-DD) para exibição compacta (ex: "12 dez").
 * @param {string} dateStr
 * @returns {string}
 */
export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const [, month, day] = dateStr.split('-');
  const monthIdx = parseInt(month, 10) - 1;
  return `${parseInt(day, 10)} ${SHORT_MONTHS_PT[monthIdx] || ''}`;
}

/**
 * Formata a taxa do dólar para exibição curta (ex: "5,80").
 * @param {number} rate
 * @returns {string}
 */
export function formatRateBR(rate) {
  return (Number(rate) || 0).toFixed(2).replace('.', ',');
}
