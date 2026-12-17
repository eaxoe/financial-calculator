# Calculator

A clean, fast calculator for the web. No frameworks, no build step, no tracking. Just open it and calculate.

**Live:** https://eaxoe.github.io/calculator/

## Features

- **Live preview.** See the answer as you type, before pressing `=`.
- **Proper math.** Operator precedence, parentheses, powers (`xʸ`) and negative numbers.
- **Smart percent.** `200 + 10%` gives `220`, `80 × 25%` gives `20`, like a phone calculator.
- **History.** Your last 50 calculations are saved on your device. Tap one to reuse it.
- **Keyboard support.** Numbers, `+ - * / ^ % ( )`, `Enter` for `=`, `Backspace`, `Esc` to clear.
- **Light and dark themes.** Follows your system setting, or switch it yourself.
- **Copy result** with one click.
- **Safe evaluation.** A small hand-written parser; never uses `eval()`.
- Works on phones, and offline once loaded.

## Run it locally

Any static file server works:

```bash
git clone https://github.com/eaxoe/calculator.git
cd calculator
npm start        # serves on http://localhost:8080
```

## Tests

The math engine has unit tests using Node's built-in test runner (Node 18+):

```bash
npm test
```

## Project layout

```
index.html          the page
src/engine.js       tokenizer, parser and evaluator
src/app.js          keypad, keyboard, history and theme
src/style.css       styles
test/engine.test.js engine tests
```

## License

MIT
