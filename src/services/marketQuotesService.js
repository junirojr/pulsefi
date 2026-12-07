/**
 * Client-side live market quotes fetcher (Phase 6B):
 * - Crypto tickers via CoinGecko public simple price API (BRL)
 * - B3 stocks & FIIs via Brapi public quote endpoint (BRL)
 */

const COINGECKO_ID_BY_TICKER = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  USDT: 'tether',
  USDC: 'usd-coin',
  BNB: 'binancecoin',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  LTC: 'litecoin',
  AVAX: 'avalanche-2',
  LINK: 'chainlink',
};

/**
 * Fetches latest BRL unit prices for a list of investments that have ticker + quantity > 0.
 * Returns a Map<tickerUpper, priceInBrl>.
 */
export async function fetchLiveQuotesInBrl(investments = []) {
  const cryptoTickers = new Set();
  const b3Tickers = new Set();

  for (const asset of investments) {
    const ticker = String(asset?.ticker || '').trim().toUpperCase();
    const qty = Number(asset?.quantity || 0);
    if (!ticker || qty <= 0) continue;

    if (asset.assetClass === 'cripto' || COINGECKO_ID_BY_TICKER[ticker]) {
      if (COINGECKO_ID_BY_TICKER[ticker]) {
        cryptoTickers.add(ticker);
      }
      continue;
    }

    if (asset.assetClass === 'acoes' || asset.assetClass === 'fiis') {
      if (/^[A-Z]{4}\d{1,2}$/.test(ticker)) {
        b3Tickers.add(ticker);
      }
    }
  }

  const priceMap = new Map();

  await Promise.all([
    fetchCryptoPrices(Array.from(cryptoTickers), priceMap),
    fetchB3Prices(Array.from(b3Tickers), priceMap),
  ]);

  return priceMap;
}

async function fetchCryptoPrices(tickers, priceMap) {
  if (tickers.length === 0) return;

  const ids = tickers.map((t) => COINGECKO_ID_BY_TICKER[t]).filter(Boolean);
  if (ids.length === 0) return;

  try {
    const response = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        ids.join(',')
      )}&vs_currencies=brl`
    );
    if (!response.ok) return;
    const payload = await response.json();
    for (const ticker of tickers) {
      const coinId = COINGECKO_ID_BY_TICKER[ticker];
      const brlPrice = Number(payload?.[coinId]?.brl);
      if (Number.isFinite(brlPrice) && brlPrice > 0) {
        priceMap.set(ticker, brlPrice);
      }
    }
  } catch {
    // Graceful degradation on network or rate limit
  }
}

async function fetchB3Prices(tickers, priceMap) {
  if (tickers.length === 0) return;

  for (const ticker of tickers) {
    try {
      const response = await fetch(
        `https://brapi.dev/api/quote/${encodeURIComponent(ticker)}`
      );
      if (!response.ok) continue;
      const payload = await response.json();
      const firstResult = payload?.results?.[0];
      const price = Number(firstResult?.regularMarketPrice);
      if (Number.isFinite(price) && price > 0) {
        priceMap.set(ticker, price);
      }
    } catch {
      // Ignore individual ticker failures
    }
  }
}
