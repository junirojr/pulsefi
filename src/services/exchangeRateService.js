/**
 * Serviço de cotação online USD -> BRL via AwesomeAPI.
 */

const AWESOME_API_USD_BRL = 'https://economia.awesomeapi.com.br/json/last/USD-BRL';

/**
 * Busca a cotação atual do dólar em reais arredondada em 2 casas decimais.
 * @returns {Promise<number>}
 */
export async function fetchLiveUsdToBrlRate() {
  const response = await fetch(AWESOME_API_USD_BRL);
  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status} ao consultar câmbio.`);
  }

  const data = await response.json();
  const bid = parseFloat(data?.USDBRL?.bid);

  if (isNaN(bid) || bid <= 0) {
    throw new Error('Cotação inválida retornada pela API.');
  }

  return Math.round(bid * 100) / 100;
}
