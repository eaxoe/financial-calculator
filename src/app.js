import { evaluate, format, CalcError } from './engine.js';

const $ = (id) => document.getElementById(id);
const exprEl = $('expr');
const resultEl = $('result');
const noteEl = $('note');
const historyEl = $('history');
const historyList = $('history-list');
const historyEmpty = $('history-empty');

const OPS = ['+', '−', '×', '÷', '^'];
const HISTORY_KEY = 'calc-history';
const HISTORY_MAX = 50;

let expr = '';          // what the user is typing, using display symbols
let justEvaluated = false;
let history = loadHistory();

// ---------- input ----------

function lastChar() { return expr.slice(-1); }

function currentNumber() {
  const m = expr.match(/[0-9.]+$/);
  return m ? m[0] : '';
}

function press(key) {
  noteEl.textContent = '';

  if (key === '=') return commit();
  if (key === 'clear') { expr = ''; justEvaluated = false; return render(); }
  if (key === 'back') {
    if (justEvaluated) { expr = ''; justEvaluated = false; }
    expr = expr.slice(0, -1);
    return render();
  }

  // After "=", a number starts fresh; an operator continues from the result.
  if (justEvaluated) {
    if (/[0-9.(]/.test(key)) expr = '';
    justEvaluated = false;
  }

  if (/[0-9]/.test(key)) {
    if (currentNumber() === '0') expr = expr.slice(0, -1); // no leading zeros
    expr += key;
  } else if (key === '.') {
    const num = currentNumber();
    if (num.includes('.')) return shake();
    expr += num ? '.' : (lastChar() === ')' || lastChar() === '%' ? '×0.' : '0.');
  } else if (OPS.includes(key)) {
    const prev = lastChar();
    if (!expr || prev === '(') {
      if (key === '−') expr += '−'; // leading negative
      else return shake();
    } else if (OPS.includes(prev)) {
      // Allow "×−3" for negatives, otherwise replace the operator.
      if (key === '−' && prev !== '−' && prev !== '+') expr += '−';
      else expr = expr.replace(/[+−×÷^]+$/, '') + key;
    } else {
      expr += key;
    }
  } else if (key === '%') {
    if (!/[0-9)]$/.test(expr)) return shake();
    expr += '%';
  } else if (key === '(') {
    expr += '(';
  } else if (key === ')') {
    const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
    if (open <= 0 || /[(+−×÷^]$/.test(expr)) return shake();
    expr += ')';
  } else if (key === 'neg') {
    toggleSign();
  }
  render();
}

// Flips the sign of the number being typed: 5 → −5 → 5
function toggleSign() {
  const m = expr.match(/(^|[+−×÷^(])(−?)([0-9.]+%?)$/);
  if (!m) {
    if (!expr || /[+−×÷^(]$/.test(expr)) expr += '−';
    else shake();
    return;
  }
  const [whole, before, minus, num] = m;
  const start = expr.length - whole.length;
  expr = expr.slice(0, start) + before + (minus ? '' : '−') + num;
}

function commit() {
  if (!expr) return;
  const balanced = closeParens(expr);
  try {
    const value = evaluate(balanced);
    const shown = format(value);
    addHistory(prettify(balanced), shown, String(value));
    exprEl.textContent = prettify(balanced) + ' =';
    expr = String(value).replace('-', '−');
    justEvaluated = true;
    setResult(shown, false);
  } catch (err) {
    if (!(err instanceof CalcError)) throw err;
    noteEl.textContent = err.message;
    shake();
  }
}

function closeParens(s) {
  const open = (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
  return s + ')'.repeat(Math.max(0, open));
}

// ---------- rendering ----------

function prettify(s) {
  return s.replace(/(?<!e)([+×÷^])/g, ' $1 ').replace(/(\d|\)|%)−/g, '$1 − ');
}

function render() {
  exprEl.textContent = prettify(expr);
  if (!expr) return setResult('0', false);
  // Live preview of the answer while typing.
  try {
    const trimmed = closeParens(expr.replace(/[+−×÷^(]+$/, ''));
    setResult(trimmed ? format(evaluate(trimmed)) : '0', true);
  } catch {
    setResult(resultEl.textContent, true);
  }
}

function setResult(text, preview) {
  text = text.replace(/^-/, '−');
  resultEl.textContent = text;
  resultEl.classList.toggle('preview', preview);
  resultEl.classList.toggle('md', text.length > 9 && text.length <= 13);
  resultEl.classList.toggle('sm', text.length > 13);
}

function shake() {
  const d = document.querySelector('.display');
  d.classList.remove('shake');
  void d.offsetWidth; // restart the animation
  d.classList.add('shake');
}

// ---------- history ----------

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch { return []; }
}

function addHistory(exprText, shown, raw) {
  history.unshift({ expr: exprText, shown, raw });
  history = history.slice(0, HISTORY_MAX);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  historyList.replaceChildren(...history.map((h) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.innerHTML = '<span class="h-expr"></span><span class="h-res"></span>';
    btn.querySelector('.h-expr').textContent = h.expr + ' =';
    btn.querySelector('.h-res').textContent = h.shown.replace(/^-/, '−');
    btn.addEventListener('click', () => {
      expr = h.raw.replace('-', '−');
      justEvaluated = true;
      exprEl.textContent = h.expr + ' =';
      setResult(h.shown, false);
      toggleHistory(false);
    });
    li.append(btn);
    return li;
  }));
  historyEmpty.hidden = history.length > 0;
}

function toggleHistory(open = historyEl.hidden) {
  historyEl.hidden = !open;
  $('history-btn').setAttribute('aria-expanded', String(open));
}

// ---------- theme ----------

function currentTheme() {
  return document.documentElement.dataset.theme
    || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')
    .setAttribute('content', theme === 'light' ? '#eceff5' : '#0b0d12');
}

// ---------- wiring ----------

$('keys').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-key]');
  if (btn) press(btn.dataset.key);
});

$('history-btn').addEventListener('click', () => toggleHistory());
$('clear-history').addEventListener('click', () => {
  history = [];
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

$('theme-btn').addEventListener('click', () => {
  const next = currentTheme() === 'light' ? 'dark' : 'light';
  applyTheme(next);
  localStorage.setItem('calc-theme', next);
});

$('copy-btn').addEventListener('click', async () => {
  const btn = $('copy-btn');
  try {
    await navigator.clipboard.writeText(resultEl.textContent.replace(/,/g, '').replace('−', '-'));
    btn.classList.add('done');
    setTimeout(() => btn.classList.remove('done'), 1200);
  } catch {
    noteEl.textContent = 'Copy not available';
  }
});

const KEYMAP = {
  Enter: '=', '=': '=', Escape: 'clear', Delete: 'clear', Backspace: 'back',
  '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', '^': '^', '%': '%',
  '(': '(', ')': ')', '.': '.', ',': '.',
};

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const key = /^[0-9]$/.test(e.key) ? e.key : KEYMAP[e.key];
  if (!key) return;
  e.preventDefault();
  if (key === 'clear' && !historyEl.hidden) return toggleHistory(false);
  press(key);
  const btn = document.querySelector(`[data-key="${CSS.escape(key)}"]`);
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 100);
  }
});

applyTheme(currentTheme());
renderHistory();
render();
