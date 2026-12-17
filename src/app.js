import { evaluate, format, CalcError } from './engine.js';
import { CURRENCIES, convert, formatMoney, fetchRates, loadCachedRates } from './rates.js';

const $ = (id) => document.getElementById(id);
const el = {
  amount: $('amount'), expr: $('expr'), preview: $('preview'),
  converted: $('converted'), rateLine: $('rate-line'),
  from: $('from'), to: $('to'),
  fromSymbol: $('from-symbol'), fromCode: $('from-code'),
  toSymbol: $('to-symbol'), toCode: $('to-code'),
  sheet: $('sheet'), sheetTitle: $('sheet-title'),
  historyView: $('history-view'), ratesView: $('rates-view'),
  historyList: $('history-list'), historyEmpty: $('history-empty'),
  historyCount: $('history-count'), historyBtn: $('history-btn'),
  bigRate: $('big-rate'), updated: $('updated'), refresh: $('refresh'),
  toast: $('toast'),
};

const OPS = ['+', '−', '×', '÷', '^'];
const PREFS_KEY = 'fincalc-prefs';
const HISTORY_KEY = 'fincalc-history';
const HISTORY_MAX = 50;

const prefs = { from: 'USD', to: 'BTC', ...loadJSON(PREFS_KEY, {}) };
let history = loadJSON(HISTORY_KEY, []);
let rateData = loadCachedRates();
let expr = '';
let justEvaluated = false;
let lastValue = 0; // value of the current expression, for conversion

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

// ---------- input ----------

const lastChar = () => expr.slice(-1);
const currentNumber = () => (expr.match(/[0-9.]+$/) || [''])[0];

function press(key) {
  el.preview.classList.remove('error');

  if (key === '=') return commit();
  if (key === 'clear') { expr = ''; justEvaluated = false; return render(); }
  if (key === 'back') {
    if (justEvaluated) { justEvaluated = false; }
    expr = expr.slice(0, -1);
    return render();
  }

  // After "=", a digit starts a new sum; an operator keeps going from the result.
  if (justEvaluated) {
    if (/[0-9.(]/.test(key)) expr = '';
    justEvaluated = false;
  }

  if (/[0-9]/.test(key)) {
    if (currentNumber() === '0') expr = expr.slice(0, -1);
    if (currentNumber().replace('.', '').length >= 15) return nudge();
    expr += key;
  } else if (key === '.') {
    const num = currentNumber();
    if (num.includes('.')) return nudge();
    expr += num ? '.' : (/[)%]$/.test(expr) ? '×0.' : '0.');
  } else if (OPS.includes(key)) {
    const prev = lastChar();
    if (!expr || prev === '(') {
      if (key === '−') expr += '−';
      else return nudge();
    } else if (OPS.includes(prev)) {
      if (key === '−' && prev !== '−' && prev !== '+') expr += '−';
      else expr = expr.replace(/[+−×÷^]+$/, '') + key;
    } else {
      expr += key;
    }
  } else if (key === '%') {
    if (!/[0-9)]$/.test(expr)) return nudge();
    expr += '%';
  } else if (key === '(') {
    expr += '(';
  } else if (key === ')') {
    const open = count(expr, '(') - count(expr, ')');
    if (open <= 0 || /[(+−×÷^]$/.test(expr)) return nudge();
    expr += ')';
  }
  render();
}

const count = (s, ch) => s.split(ch).length - 1;
const closeParens = (s) => s + ')'.repeat(Math.max(0, count(s, '(') - count(s, ')')));
const hasOperator = (s) => /[+×÷^%(]|.−/.test(s);

function commit() {
  if (!expr) return;
  const full = closeParens(expr);
  try {
    const value = evaluate(full);
    if (hasOperator(full)) addHistory(prettify(full), value);
    expr = String(value).replace('-', '−');
    justEvaluated = true;
    render();
  } catch (err) {
    if (!(err instanceof CalcError)) throw err;
    el.preview.textContent = err.message;
    el.preview.classList.add('error');
    nudge();
  }
}

// ---------- rendering ----------

function prettify(s) {
  return s
    .replace(/[0-9.]+(e[+−-]?\d+)?/g, (n) => (n.includes('e') ? n : groupDigits(n)))
    .replace(/(?<!e)([+×÷^])/g, ' $1 ')
    .replace(/([0-9)%])−/g, '$1 − ');
}

// 1234567.8 → 1,234,567.8 while keeping what the user typed after the dot.
function groupDigits(n) {
  const [int, dec] = n.split('.');
  const grouped = int ? Number(int).toLocaleString('en-US') : '0';
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
}

function sizeClass(node, text) {
  const len = text.length;
  node.classList.toggle('md', len > 9 && len <= 12);
  node.classList.toggle('sm', len > 12 && len <= 16);
  node.classList.toggle('xs', len > 16);
}

function render() {
  const shown = expr ? prettify(expr) : '0';
  el.expr.textContent = shown;
  sizeClass(el.amount, shown);

  // Work out the value so far (ignoring a trailing operator).
  let value = null;
  try {
    const trimmed = closeParens(expr.replace(/[+−×÷^(]+$/, ''));
    value = trimmed ? evaluate(trimmed) : 0;
  } catch { /* incomplete expression */ }
  if (value !== null) lastValue = value;

  if (!el.preview.classList.contains('error')) {
    el.preview.textContent = value !== null && hasOperator(expr) && !justEvaluated
      ? `= ${format(value)} ${prefs.from}` : '';
  }
  renderConversion();
}

function renderConversion() {
  const { from, to } = prefs;
  el.from.value = from;
  el.to.value = to;
  el.fromSymbol.textContent = CURRENCIES[from].symbol;
  el.fromCode.textContent = from;
  el.toSymbol.textContent = CURRENCIES[to].symbol;
  el.toCode.textContent = to;

  const rates = rateData?.rates;
  const out = convert(lastValue, from, to, rates);
  const text = formatMoney(out, to);
  el.converted.textContent = text;
  sizeClass(el.converted, text);

  const unit = convert(1, from, to, rates);
  el.rateLine.textContent = unit === null
    ? (rateData ? 'No rate for this pair' : 'Loading rates…')
    : `1 ${from} = ${formatMoney(unit, to)} ${to}`;
  el.bigRate.textContent = el.rateLine.textContent;
  el.updated.textContent = rateData?.updated
    ? `Updated ${timeAgo(rateData.updated)}${rateData.stale ? ' (offline, showing saved rates)' : ''}`
    : 'Not loaded yet';
}

function timeAgo(ts) {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours} h ago` : new Date(ts).toLocaleDateString();
}

function nudge() {
  el.amount.animate(
    [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }],
    { duration: 240 },
  );
}

let toastTimer;
function toast(msg) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, 1600);
}

// ---------- currencies ----------

function fillSelects() {
  for (const select of [el.from, el.to]) {
    select.replaceChildren(...Object.entries(CURRENCIES).map(([code, c]) => {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = `${code} · ${c.name}`;
      return opt;
    }));
  }
}

function savePrefs() {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

async function loadRates(force = false) {
  el.refresh.disabled = true;
  try {
    rateData = await fetchRates({ force });
    if (force) toast(rateData.stale ? 'Offline: using saved rates' : 'Rates updated');
  } catch {
    if (force) toast('Could not load rates');
  } finally {
    el.refresh.disabled = false;
    renderConversion();
  }
}

// ---------- history ----------

function addHistory(exprText, value) {
  const { from, to } = prefs;
  const conv = convert(value, from, to, rateData?.rates);
  history.unshift({ expr: exprText, value, from, to, conv });
  history = history.slice(0, HISTORY_MAX);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  el.historyList.replaceChildren(...history.map((h) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    const left = document.createElement('span');
    left.className = 'h-left';
    const e = document.createElement('span');
    e.className = 'h-expr';
    e.textContent = `${h.expr} =`;
    const r = document.createElement('span');
    r.className = 'h-res';
    r.textContent = `${format(h.value).replace(/^-/, '−')} ${h.from}`;
    left.append(e, r);
    const c = document.createElement('span');
    c.className = 'h-conv';
    c.textContent = h.conv === null ? '' : `${formatMoney(h.conv, h.to)} ${h.to}`;
    btn.append(left, c);
    btn.addEventListener('click', () => {
      expr = String(h.value).replace('-', '−');
      prefs.from = h.from;
      prefs.to = h.to;
      savePrefs();
      justEvaluated = true;
      closeSheet();
      render();
    });
    li.append(btn);
    return li;
  }));
  el.historyEmpty.hidden = history.length > 0;
  $('clear-history').hidden = history.length === 0;
  el.historyCount.hidden = history.length === 0;
  el.historyCount.textContent = history.length > 9 ? '9+' : String(history.length);
}

// ---------- sheet ----------

function openSheet(view) {
  const isHistory = view === 'history';
  el.sheetTitle.textContent = isHistory ? 'History' : 'Exchange rate';
  el.historyView.hidden = !isHistory;
  el.ratesView.hidden = isHistory;
  el.sheet.hidden = false;
  el.historyBtn.setAttribute('aria-expanded', String(isHistory));
  $('sheet-close').focus();
}

function closeSheet() {
  el.sheet.hidden = true;
  el.historyBtn.setAttribute('aria-expanded', 'false');
}

// ---------- wiring ----------

$('keys').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-key]');
  if (btn) press(btn.dataset.key);
});

el.from.addEventListener('change', () => { prefs.from = el.from.value; savePrefs(); render(); });
el.to.addEventListener('change', () => { prefs.to = el.to.value; savePrefs(); render(); });

$('swap').addEventListener('click', (e) => {
  [prefs.from, prefs.to] = [prefs.to, prefs.from];
  savePrefs();
  e.currentTarget.classList.toggle('spin');
  render();
});

el.converted.addEventListener('click', async () => {
  const text = el.converted.textContent;
  if (text === '—') return;
  try {
    await navigator.clipboard.writeText(text.replace(/,/g, ''));
    toast(`Copied ${text} ${prefs.to}`);
  } catch {
    toast('Copy not available');
  }
});

el.historyBtn.addEventListener('click', () => (el.sheet.hidden ? openSheet('history') : closeSheet()));
$('rates-btn').addEventListener('click', () => openSheet('rates'));
$('sheet-close').addEventListener('click', closeSheet);
el.refresh.addEventListener('click', () => loadRates(true));
$('clear-history').addEventListener('click', () => {
  history = [];
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

const KEYMAP = {
  Enter: '=', '=': '=', Escape: 'clear', Delete: 'clear', Backspace: 'back',
  '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', '^': '^', '%': '%',
  '(': '(', ')': ')', '.': '.', ',': '.',
};

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target instanceof HTMLSelectElement) return;
  if (e.key === 'Escape' && !el.sheet.hidden) return closeSheet();
  const key = /^[0-9]$/.test(e.key) ? e.key : KEYMAP[e.key];
  if (!key) return;
  e.preventDefault();
  press(key);
  const btn = document.querySelector(`.keys [data-key="${CSS.escape(key)}"]`);
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 110);
  }
});

fillSelects();
renderHistory();
render();
loadRates();
setInterval(() => loadRates(), 10 * 60 * 1000);
