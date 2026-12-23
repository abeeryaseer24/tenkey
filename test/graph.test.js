import test from 'node:test';
import assert from 'node:assert/strict';
import { curve, plain, points } from '../src/graph.js';
import { num } from '../src/eval.js';
import { flt } from '../src/num.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const at = (s, x, y, u) => near(curve(s, u)(x), y);

test('typed lines are read the way people write them', () => {
  at('x^2-4', 3, 5); at('y = 2x+1', 3, 7); at('f(x)=x^2', 3, 9); at('-x^2', 3, -9); at('2x(x+1)', 2, 12); at('sin(x)', Math.PI / 2, 1); at('sin(x)', 90, 1, 'D'); at('sin x', 1, Math.sin(1)); at('2sin(x)cos(x)', 1, Math.sin(2));
  at('e^x', 1, Math.E); at('e^-x', 1, 1 / Math.E); at('e^(-x^2)', 1, 1 / Math.E); at('exp(x)', 2, Math.E ** 2); at('sqrt(x)', 9, 3); at('ln(x)', Math.E, 1); at('log(x)', 100, 2); at('abs(x)', -3, 3); at('1/x', 4, 0.25); at('x**3', 2, 8); at('arctan(x)', 1, Math.PI / 4); at('pi*x', 1, Math.PI); at('2^x', 3, 8); at('x^3-3x', 2, 2); at('(x+1)(x-1)', 3, 8); at('0.5x', 4, 2);
  assert.equal(curve('  '), null); assert.ok(Number.isNaN(curve('sqrt(x)')(-1))); assert.ok(Number.isNaN(curve('1/x')(0)));
  for (const s of ['x+', 'a+x', 'x=2', 'foo(x)', '2+*3']) assert.throws(() => curve(s), undefined, s);
});
test('key points are found, and breaks are not mistaken for them', () => {
  const has = (list, what, x, y) => assert.ok(list.some(p => p.what === what && Math.abs(p.x - x) < 1e-4 && Math.abs(p.y - y) < 1e-4), `${what} ${x} ${y} in ${JSON.stringify(list)}`);
  let p = points([curve('x^2-4'), curve('x+2')], -10, 10);
  has(p, 'Crosses the x-axis', 2, 0); has(p, 'Crosses the x-axis', -2, 0); has(p, 'Lowest nearby', 0, -4); has(p, 'Meets line 2', 3, 5); has(p, 'Meets line 2', -2, 0); has(p, 'Crosses the y-axis', 0, -4);
  p = points([curve('1/x')], -10, 10); assert.equal(p.length, 0);
  p = points([curve('tan(x)')], -4, 4); assert.equal(p.filter(q => q.what === 'Crosses the x-axis').length, 3); assert.ok(!p.some(q => /nearby/.test(q.what)));
  p = points([curve('(x-1)^2')], -10, 10); has(p, 'Touches the x-axis', 1, 0);
  p = points([curve('5')], -10, 10); assert.deepEqual(p.map(q => q.what), ['Crosses the y-axis']);
});
test('a calculator line carries over', () => {
  const X = 'X', f = (row, vars) => curve(plain(row, vars));
  near(f([{ k: 'frac', s: [['1'], [X, '+', '1']] }])(1), 0.5); near(f([X, { k: 'pow', s: [['3']] }, '-', 'A', X], { A: num(flt(-2.5)) })(2), 13);
  near(f([{ k: 'sqrt', s: [[X]] }])(16), 4); near(f([{ k: 'logb', s: [['2'], [X]] }])(8), 3); near(f([{ k: 'nroot', s: [['3'], [X]] }])(27), 3); near(f(['neg', X, '²'])(3), -9); near(f([{ k: 'mixed', s: [['1'], ['1'], ['2']] }, X])(2), 3); near(f(['A', X], { A: num(flt(1e-9)) })(2), 2e-9, 1e-15);
  assert.equal(plain([{ k: 'int', s: [[X], ['0'], ['1']] }]), null);
});
