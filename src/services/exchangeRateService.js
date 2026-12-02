/**
 * Live USD -> BRL exchange rate fetcher via AwesomeAPI.
 */

const AWESOME_API_USD_BRL_URL = 'https://economia.awesomeapi.com.br/json/last/USD-BRL';

export async function fetchLiveUsdToBrlRate() {
  const response = await fetch(AWESOME_API_USD_BRL_URL);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ao consultar câmbio.`);
  }

  const exchangeRatePayload = await response.json();
  const bidRate = parseFloat(exchangeRatePayload?.USDBRL?.bid);
  const isValidRate = !isNaN(bidRate) && bidRate > 0;

  if (!isValidRate) {
    throw new Error('Cotação inválida retornada pela API.');
  }

  return Math.round(bidRate * 100) / 100;
}
