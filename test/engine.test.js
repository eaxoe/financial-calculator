import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, format, CalcError } from '../src/engine.js';

const cases = [
  ['1+2', 3],
  ['2+3*4', 14],
  ['(2+3)*4', 20],
  ['10/4', 2.5],
  ['0.1+0.2', 0.3],
  ['-5+2', -3],
  ['-(3+2)', -5],
  ['2^3^2', 512],
  ['-2^2', -4],
  ['2^-1', 0.5],
  ['2(3+1)', 8],
  ['(1+1)(2+2)', 8],
  ['50%', 0.5],
  ['200+10%', 220],
  ['200-25%', 150],
  ['80*25%', 20],
  ['12×3÷4−1', 8],
  ['+7', 7],
  ['3--2', 5],
  [' 1 + 1 ', 2],
  ['1e+21*2', 2e21],
  ['2.5e−7*4', 1e-6],
  ['1e3', 1000],
];

for (const [expr, want] of cases) {
  test(`evaluate ${expr} = ${want}`, () => assert.equal(evaluate(expr), want));
}

const errors = ['', '1+', '(1+2', '1+2)', '5/0', '*3', '1..2', '2+abc', '%'];
for (const expr of errors) {
  test(`evaluate "${expr}" throws`, () => assert.throws(() => evaluate(expr), CalcError));
}

test('format groups thousands', () => {
  assert.equal(format(1234567.89), '1,234,567.89');
  assert.equal(format(-0.5), '-0.5');
  assert.equal(format(0), '0');
});

test('format uses exponent for huge and tiny numbers', () => {
  assert.equal(format(1e20), '1e+20');
  assert.equal(format(1.5e-12), '1.5e-12');
});
