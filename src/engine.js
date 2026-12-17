// Safe expression engine: tokenizes, parses (shunting-yard) and evaluates.
// No eval() or Function() anywhere.

const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2, 'neg': 3, '^': 4 };
const RIGHT_ASSOC = new Set(['^', 'neg']);

export class CalcError extends Error {}

const ALIASES = { '×': '*', 'x': '*', '÷': '/', '−': '-', '–': '-' };

export function tokenize(input) {
  const src = String(input).replace(/\s+/g, '');
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    let ch = ALIASES[src[i]] ?? src[i];
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < src.length && /[0-9.]/.test(src[i])) num += src[i++];
      // Exponent form such as 1e+21 or 2.5e−7 (results can come back this way).
      const sign = ALIASES[src[i + 1]] ?? src[i + 1];
      if (src[i] === 'e' && /[0-9]/.test((sign === '+' || sign === '-') ? src[i + 2] ?? '' : sign ?? '')) {
        num += 'e';
        i++;
        if (sign === '+' || sign === '-') { num += sign; i++; }
        while (i < src.length && /[0-9]/.test(src[i])) num += src[i++];
      }
      if ((num.match(/\./g) || []).length > 1 || num === '.' || num.startsWith('.e')) {
        throw new CalcError('Invalid number');
      }
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    if ('+-*/^'.includes(ch)) tokens.push({ type: 'op', value: ch });
    else if (ch === '%') tokens.push({ type: 'pct' });
    else if (ch === '(') tokens.push({ type: 'lp' });
    else if (ch === ')') tokens.push({ type: 'rp' });
    else throw new CalcError(`Unexpected "${src[i]}"`);
    i++;
  }
  return insertImplicitMultiply(tokens);
}

// 2(3) → 2*(3), (1)(2) → (1)*(2), 50%2 → 50%*2
function insertImplicitMultiply(tokens) {
  const out = [];
  for (const t of tokens) {
    const prev = out[out.length - 1];
    const prevEndsValue = prev && (prev.type === 'num' || prev.type === 'rp' || prev.type === 'pct');
    const startsValue = t.type === 'num' || t.type === 'lp';
    if (prevEndsValue && startsValue) out.push({ type: 'op', value: '*' });
    out.push(t);
  }
  return out;
}

function toRpn(tokens) {
  const output = [];
  const stack = [];
  let expectValue = true;
  for (const t of tokens) {
    if (t.type === 'num') {
      output.push(t);
      expectValue = false;
    } else if (t.type === 'pct') {
      if (expectValue) throw new CalcError('Misplaced %');
      output.push(t);
    } else if (t.type === 'op') {
      let op = t.value;
      if (expectValue) {
        if (op === '-') op = 'neg';
        else if (op === '+') continue; // unary plus is a no-op
        else throw new CalcError('Missing number');
      }
      while (op !== 'neg' && stack.length) {
        const top = stack[stack.length - 1];
        if (top.type !== 'op') break;
        const p1 = PRECEDENCE[op];
        const p2 = PRECEDENCE[top.value];
        if (p2 > p1 || (p2 === p1 && !RIGHT_ASSOC.has(op))) output.push(stack.pop());
        else break;
      }
      stack.push({ type: 'op', value: op });
      expectValue = true;
    } else if (t.type === 'lp') {
      stack.push(t);
      expectValue = true;
    } else if (t.type === 'rp') {
      if (expectValue) throw new CalcError('Missing number');
      while (stack.length && stack[stack.length - 1].type !== 'lp') output.push(stack.pop());
      if (!stack.length) throw new CalcError('Unmatched )');
      stack.pop();
    }
  }
  if (expectValue) throw new CalcError('Incomplete expression');
  while (stack.length) {
    const t = stack.pop();
    if (t.type === 'lp') throw new CalcError('Unmatched (');
    output.push(t);
  }
  return output;
}

function evalRpn(rpn) {
  // Each stack item remembers whether it came from a percentage, so
  // 200 + 10% means 200 + (10% of 200) = 220, like a phone calculator.
  const st = [];
  for (const t of rpn) {
    if (t.type === 'num') { st.push({ v: t.value }); continue; }
    if (t.type === 'pct') { st.push({ v: st.pop().v / 100, pct: true }); continue; }
    if (t.value === 'neg') { st.push({ v: -st.pop().v }); continue; }
    const b = st.pop();
    const a = st.pop().v;
    const bv = b.v;
    let r;
    switch (t.value) {
      case '+': r = a + (b.pct ? a * bv : bv); break;
      case '-': r = a - (b.pct ? a * bv : bv); break;
      case '*': r = a * bv; break;
      case '/':
        if (bv === 0) throw new CalcError("Can't divide by 0");
        r = a / bv; break;
      case '^': r = a ** bv; break;
    }
    st.push({ v: r });
  }
  const result = st[0].v;
  if (!Number.isFinite(result)) throw new CalcError('Result too large');
  return result;
}

// Rounds away floating-point noise: 0.1 + 0.2 → 0.3
export function clean(n) {
  const r = parseFloat(n.toPrecision(12));
  return Object.is(r, -0) ? 0 : r;
}

export function evaluate(input) {
  if (!String(input).trim()) throw new CalcError('Empty');
  return clean(evalRpn(toRpn(tokenize(input))));
}

export function format(n) {
  if (Math.abs(n) >= 1e15 || (n !== 0 && Math.abs(n) < 1e-9)) {
    return n.toExponential(8).replace(/\.?0+e/, 'e');
  }
  const [int, dec] = String(n).split('.');
  const grouped = Number(int).toLocaleString('en-US');
  return dec ? `${grouped}.${dec}` : grouped;
}
