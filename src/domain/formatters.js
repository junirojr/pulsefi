/**
 * Pure locale formatters for currency (BRL/USD), exchange rates, and dates.
 */

const SHORT_MONTH_NAMES_PT = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
];

export function formatCurrency(amount, currencyCode = 'BRL') {
  const safeAmount = Number(amount) || 0;
  const resolvedCurrency = resolveCurrencyCode(currencyCode);

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: resolvedCurrency,
  }).format(safeAmount);
}

export function formatShortDate(isoDateString) {
  if (!isoDateString) return '';

  const [, monthPart, dayPart] = isoDateString.split('-');
  const monthIndex = parseInt(monthPart, 10) - 1;
  const monthLabel = SHORT_MONTH_NAMES_PT[monthIndex] || '';

  return `${parseInt(dayPart, 10)} ${monthLabel}`;
}

export function formatMonthLabel(year, monthIndex, baseYear) {
  const monthName = SHORT_MONTH_NAMES_PT[monthIndex] || '';
  const twoDigitYear = String(year).slice(-2);
  const isNewYearJanuary = year !== baseYear && monthIndex === 0;

  if (isNewYearJanuary) {
    return {
      short: `${monthName}/${twoDigitYear}`,
      full: `${monthName}/${year}`,
    };
  }

  return {
    short: monthName,
    full: `${monthName}/${year}`,
  };
}

export function formatRateBR(exchangeRate) {
  const safeRate = Number(exchangeRate) || 0;
  return safeRate.toFixed(2).replace('.', ',');
}

function resolveCurrencyCode(currencyCode) {
  if (currencyCode === 'USD') return 'USD';
  return 'BRL';
}
