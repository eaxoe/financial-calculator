import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert, formatMoney, buildRates } from '../src/rates.js';

const rates = { USD: 1, EUR: 0.9, NGN: 1500, BTC: 1 / 50000 };

test('convert between fiat currencies', () => {
  assert.equal(convert(100, 'USD', 'EUR', rates), 90);
  assert.equal(convert(90, 'EUR', 'USD', rates), 100);
  assert.equal(convert(1, 'EUR', 'NGN', rates), 1666.66666667);
});

test('convert to and from crypto', () => {
  assert.equal(convert(50000, 'USD', 'BTC', rates), 1);
  assert.equal(convert(0.5, 'BTC', 'USD', rates), 25000);
});

test('same currency returns the amount', () => {
  assert.equal(convert(42, 'GBP', 'GBP', {}), 42);
});

test('missing rate returns null', () => {
  assert.equal(convert(1, 'USD', 'JPY', rates), null);
});

test('formatMoney', () => {
  assert.equal(formatMoney(1427.3, 'USD'), '1,427.30');
  assert.equal(formatMoney(0.028546123, 'BTC'), '0.02854612');
  assert.equal(formatMoney(2.5, 'ETH'), '2.5');
  assert.equal(formatMoney(null, 'USD'), '—');
});

test('buildRates merges fiat and crypto into USD-based rates', () => {
  const r = buildRates(
    { rates: { EUR: 0.9, GBP: 0.8, XYZ: 5 } },
    { bitcoin: { usd: 50000 }, ethereum: { usd: 2000 } },
  );
  assert.equal(r.USD, 1);
  assert.equal(r.EUR, 0.9);
  assert.equal(r.XYZ, undefined);
  assert.equal(r.BTC, 1 / 50000);
  assert.equal(r.ETH, 1 / 2000);
});

test('buildRates survives a failed source', () => {
  assert.deepEqual(buildRates(null, null), { USD: 1 });
});
