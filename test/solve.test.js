import test from 'node:test';
import assert from 'node:assert/strict';
import { simul, poly, inequality, newton, stats, DIST } from '../src/solve.js';
import { int, rat } from '../src/num.js';
import { valueRow, rowText } from '../src/format.js';

const ints = a => a.map(int), show = v => rowText(valueRow(v, { mode: 'norm', n: 1 }, 'std'));
const near = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`);

test('simultaneous equations', () => {
  assert.deepEqual(simul([[1, 2, 3], [2, 3, 4]].map(ints)).x.map(v => v.f), [-1, 2]);
  assert.deepEqual(simul([[1, -1, 1, 2], [1, 1, -1, 0], [-1, 1, 1, 4]].map(ints)).x.map(v => v.f), [1, 2, 3]);
  assert.ok(simul([[1, 1, 2], [2, 2, 4]].map(ints)).many);
  assert.ok(simul([[1, 1, 2], [2, 2, 5]].map(ints)).none);
});
test('polynomials', () => {
  assert.deepEqual(poly(ints([1, 2, -2])).map(show), ['√3-1', '-√3-1']);
  assert.deepEqual(poly(ints([1, 2, 3])).map(show), ['-1+√2i', '-1-√2i']);
  assert.deepEqual(poly(ints([1, -2, 1])).map(show), ['1']);
  assert.deepEqual(poly(ints([2, -11, 17, -6])).map(show), ['3', '2', '(1)/(2)']);
  assert.deepEqual(poly(ints([1, 0, 0, -1])).map(show), ['1', '-(1)/(2)+(√3)/(2)i', '-(1)/(2)-(√3)/(2)i']);
  assert.deepEqual(poly(ints([1, 0, -5, 0, 4])).map(show), ['2', '1', '-1', '-2']);
  near(poly(ints([1, 0, -2, -5]))[0].r.f, 2.0945514815423265);
  assert.deepEqual(poly(ints([1, -3, 3, -1])).map(show), ['1']);
});
test('inequalities', () => {
  const f = (c, t) => inequality(ints(c), t).map(p => p.map(x => (x ? x.f : null)));
  assert.deepEqual(f([1, 2, -3], '≥'), [[null, -3], [1, null]]);
  assert.deepEqual(f([1, 2, -3], '<'), [[-3, 1]]);
  assert.deepEqual(f([1, 0, 1], '>'), [[null, null]]);
  assert.deepEqual(f([1, 0, 1], '<'), []);
  assert.deepEqual(f([1, -2, 1], '≤'), [[1, 1]]);
  assert.deepEqual(f([1, -2, 1], '≥'), [[null, null]]);
  assert.deepEqual(f([1, -2, 1], '>'), [[null, 1], [1, null]]);
});
test('solver', () => {
  near(newton(x => x * x - 2, 1).x, Math.SQRT2);
  near(newton(x => Math.cos(x) - x, 0).x, 0.7390851332);
  near(newton(x => Math.log(x) - 2, 1).x, Math.exp(2));
  assert.throws(() => newton(x => x * x + 1, 0));
});
test('statistics', () => {
  const one = stats([[1, 0, 1], [2, 0, 2], [3, 0, 3], [4, 0, 2], [5, 0, 1]], 0);
  near(one('x̄'), 3); near(one('σx'), 1.154700538); near(one('sx'), 1.224744871); assert.equal(one('Q₁'), 2);
  const lin = stats([[1, 3], [2, 5], [3, 7]], 1);
  near(lin('ra'), 1); near(lin('rb'), 2); near(lin('rr'), 1); near(lin('ŷ', 10), 21); near(lin('x̂', 21), 10);
  const quad = stats([[0, 1], [1, 2], [2, 5], [3, 10]], 2);
  near(quad('rc'), 1); near(quad('ŷ', 4), 17, 1e-8);
  const pw = stats([[1, 2], [2, 8], [3, 18]], 6);
  near(pw('ra'), 2); near(pw('rb'), 2);
});
test('distributions', () => {
  const d = (n, ...a) => DIST.find(x => x[0] === n)[3](a);
  near(d('Normal CD', -1, 1, 1, 0), 0.6826894921); near(d('Normal PD', 0, 1, 0), 0.3989422804);
  near(d('Inverse Normal', 0.975, 1, 0), 1.959963985, 1e-8); near(d('Binomial PD', 3, 10, 0.5), 0.1171875);
  near(d('Poisson CD', 2, 3), 0.4231900811);
  near(d('Normal CD', -1e9, 4, 1, 0), 0.9999683288, 1e-10);
});
