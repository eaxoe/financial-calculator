import { clean } from './engine.js';

// Exchange rates. All rates are "units per 1 USD".
// Fiat: open.er-api.com (free, no key). Crypto: CoinGecko (free, no key).

export const CURRENCIES = {
  USD: { symbol: '$', name: 'US Dollar' },
  EUR: { symbol: '€', name: 'Euro' },
  GBP: { symbol: '£', name: 'British Pound' },
  NGN: { symbol: '₦', name: 'Nigerian Naira' },
  JPY: { symbol: '¥', name: 'Japanese Yen' },
  CAD: { symbol: '$', name: 'Canadian Dollar' },
  AUD: { symbol: '$', name: 'Australian Dollar' },
  INR: { symbol: '₹', name: 'Indian Rupee' },
  CNY: { symbol: '¥', name: 'Chinese Yuan' },
  CHF: { symbol: '₣', name: 'Swiss Franc' },
  BTC: { symbol: '₿', name: 'Bitcoin', crypto: 'bitcoin' },
  ETH: { symbol: 'Ξ', name: 'Ethereum', crypto: 'ethereum' },
  SOL: { symbol: '◎', name: 'Solana', crypto: 'solana' },
};

const CACHE_KEY = 'fincalc-rates';
const MAX_AGE = 10 * 60 * 1000; // refresh at most every 10 minutes

export function isCrypto(code) {
  return Boolean(CURRENCIES[code]?.crypto);
}

// Converts an amount between two currencies; null if a rate is missing.
export function convert(amount, from, to, rates) {
  if (from === to) return amount;
  const a = rates?.[from];
  const b = rates?.[to];
  if (!a || !b) return null;
  return clean((amount / a) * b);
}

export function formatMoney(value, code) {
  if (value === null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  let max = 2;
  if (isCrypto(code)) max = abs >= 1 ? 6 : 8;
  else if (abs > 0 && abs < 0.01) max = 6;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: isCrypto(code) ? 0 : 2,
    maximumFractionDigits: max,
  }).format(value);
}

// Merges fiat and crypto responses into one USD-based table.
export function buildRates(fiatJson, cryptoJson) {
  const rates = { USD: 1 };
  if (fiatJson?.rates) {
    for (const code of Object.keys(CURRENCIES)) {
      if (fiatJson.rates[code]) rates[code] = fiatJson.rates[code];
    }
  }
  if (cryptoJson) {
    for (const [code, info] of Object.entries(CURRENCIES)) {
      const usd = info.crypto && cryptoJson[info.crypto]?.usd;
      if (usd) rates[code] = 1 / usd;
    }
  }
  return rates;
}

export function loadCachedRates() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); }
  catch { return null; }
}

export async function fetchRates({ force = false } = {}) {
  const cached = loadCachedRates();
  if (!force && cached && Date.now() - cached.updated < MAX_AGE) return cached;

  const ids = Object.values(CURRENCIES).filter((c) => c.crypto).map((c) => c.crypto).join(',');
  const [fiat, crypto] = await Promise.allSettled([
    fetch('https://open.er-api.com/v6/latest/USD').then((r) => r.json()),
    fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`).then((r) => r.json()),
  ]);
  const fresh = buildRates(
    fiat.status === 'fulfilled' ? fiat.value : null,
    crypto.status === 'fulfilled' ? crypto.value : null,
  );
  // Keep any cached rate the network didn't return this time.
  const rates = { ...(cached?.rates || {}), ...fresh };
  if (Object.keys(fresh).length <= 1 && cached) return { ...cached, stale: true };
  const result = { rates, updated: Date.now() };
  localStorage.setItem(CACHE_KEY, JSON.stringify(result));
  return result;
}
