# fincalc: Financial Calculator

A calculator with a live currency converter. Type a sum in one currency and see what you get in another: fiat or crypto, updated live.

**Live:** https://eaxoe.github.io/financial-calculator/

## Features

- **Calculate and convert at once.** `250 × 4 + 10%` in USD shows the answer in BTC, EUR, NGN or any of 13 currencies.
- **Live rates** for USD, EUR, GBP, NGN, JPY, CAD, AUD, INR, CNY, CHF, BTC, ETH and SOL, refreshed every 10 minutes and saved for offline use.
- **One-tap swap** between the two currencies.
- **Smart percent.** `200 + 10%` gives `220`, like a phone calculator.
- **History.** Your last 50 calculations with their conversions, saved on your device.
- **Copy** the converted amount with a tap.
- **Keyboard support.** Numbers, `+ - * / ^ % ( )`, `Enter` for `=`, `Backspace`, `Esc` to clear.
- **Safe evaluation.** A small hand-written parser; never uses `eval()`.
- No frameworks, no build step, no tracking, no API keys.

## Run it locally

```bash
git clone https://github.com/eaxoe/financial-calculator.git
cd financial-calculator
npm start        # serves on http://localhost:8080
```

## Tests

Unit tests for the math engine and the currency conversion use Node's built-in test runner (Node 18+):

```bash
npm test
```

## Project layout

```
index.html           the page
src/engine.js        tokenizer, parser and evaluator
src/rates.js         exchange rates, conversion and money formatting
src/app.js           keypad, currencies, history and keyboard input
src/style.css        styles
test/                unit tests
```

## Data sources

- Fiat rates: [open.er-api.com](https://www.exchangerate-api.com/docs/free) (free, no key)
- Crypto prices: [CoinGecko](https://www.coingecko.com/en/api) (free, no key)

Rates are for information only and can differ from what an exchange or bank will give you.

## Credits

The visual design is inspired by the [Financial Calculator concept](https://dribbble.com/mrfarahzad) by Mohammad Reza Farahzad for Geex Arts.

## License

MIT
