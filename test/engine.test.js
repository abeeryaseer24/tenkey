import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, evaluate, evalBase, lex, num, mat } from '../src/eval.js';
import { valueRow, rowText, roundTo, dmsRow, primeRow, engRow } from '../src/format.js';
import * as N from '../src/num.js';

const norm = { mode: 'norm', n: 1 };
const env = (o = {}) => ({ vars: {}, mats: {}, angle: 'D', round: f => roundTo(f, norm), ...o });
const calc = (s, o, how) => { const e = env(o); return rowText(valueRow(evaluate(parse(lex(s)), e), norm, how, e)); };
const err = (s, kind, o) => assert.throws(() => calc(s, o), e => e.kind === kind, s);

test('exact results', () => {
  for (const [s, want] of [
    ['1÷3+1÷6', '(1)/(2)'], ['0.1+0.2', '(3)/(10)'], ['√(8)', '2√2'], ['√(2)+√(3)', '√3+√2'],
    ['1÷√(2)', '(√2)/(2)'], ['1÷(1+√(2))', '√2-1'], ['sin(60)', '(√3)/(2)'], ['cos(90)', '0'], ['tan(30)', '(√3)/(3)'],
    ['sin(15)', '(√6-√2)/(4)'], ['cos(120)', '-(1)/(2)'], ['√(2)×√(3)', '√6'], ['2π÷6', '(1)/(3)π'],
    ['(-8)^(1÷3)', '-2'], ['8^(2⌟3)', '4'], ['2^10', '1024'], ['5!', '120'], ['10nCr3', '120'], ['10nPr3', '720'],
    ['log(1000)', '3'], ['log(2,8)', '3'], ['ln(e)', '1'], ['tan⁻¹(1)', '45'], ['1⌟2⌟3', '(5)/(3)'], ['50%', '(1)/(2)'],
  ]) assert.equal(calc(s), want, s);
  assert.equal(calc('sin⁻¹(1)', { angle: 'R' }), '(1)/(2)π');
  assert.equal(calc('7÷3', {}, 'mixed'), '2_1_3');
});

test('precedence follows the real calculators', () => {
  assert.equal(calc('-2²'), '-4');
  assert.equal(calc('6÷2(1+2)'), '1');
  assert.equal(calc('1÷2π', {}, 'dec'), '0.1591549431');
  assert.equal(calc('2+3×4'), '14');
  assert.equal(calc('2^(3)²'), '64');
  assert.equal(calc('sin(30'), '(1)/(2)');
  assert.equal(calc('2×-3'), '-6');
});

test('decimal display', () => {
  assert.equal(calc('1÷3', {}, 'dec'), '0.3333333333');
  assert.equal(calc('1÷200', {}, 'dec'), '5×10^-3');
  assert.equal(calc('69!'), '1.711224524×10^98');
  assert.equal(calc('12345678901'), '1.23456789×10^10');
  assert.equal(calc('9999999999'), '9999999999');
  assert.equal(calc('√(2)', {}, 'dec'), '1.414213562');
  assert.equal(calc('sin(1)'), '0.01745240644');
});

test('errors', () => {
  err('1÷0', 'Math'); err('√(-1)', 'Math'); err('70!', 'Math'); err('2+', 'Syntax'); err('2..3', 'Syntax');
  err('sin⁻¹(2)', 'Math'); err('tan(90)', 'Math'); err('0^0', 'Math'); err('10^(100)', 'Math'); err('GCD(1.5,2)', 'Argument');
});

test('calculus', () => {
  assert.equal(calc('∫(sin(X),0,π÷3)', { angle: 'R' }), '(1)/(2)');
  assert.equal(calc('∫(ln(X),1,e)'), '1');
  assert.equal(calc('∫(X²,0,1)'), '(1)/(3)');
  assert.equal(calc('d/dX(X³,2)'), '12');
  assert.equal(calc('Σ(X+1,1,5)'), '20');
  assert.equal(calc('Π(X,1,5)'), '120');
});

test('complex', () => {
  const c = { cplx: true };
  assert.equal(calc('(1+i)²', c), '2i');
  assert.equal(calc('√(-4)', c), '2i');
  assert.equal(calc('(2+6i)÷(2i)', c), '3-i');
  assert.equal(calc('Arg(1+i)', c), '45');
  assert.equal(calc('√(2)∠45', c), '1+i');
  assert.equal(calc('√(2)∠45', { ...c, polar: true }), '√2∠45');
});

test('matrices', () => {
  const m = a => mat(a.map(r => r.map(x => num(N.int(x)))));
  const mats = { MatA: m([[1, 2], [3, 4]]), MatB: m([[2, 0], [1, 2]]) };
  const run = s => evaluate(parse(lex(s)), env({ mats }));
  const f = v => v.a.map(r => r.map(x => x.r.f));
  assert.equal(run('det(MatA)').r.f, -2);
  assert.deepEqual(f(run('MatA×MatB')), [[4, 4], [10, 8]]);
  assert.deepEqual(f(run('MatA⁻¹')), [[-2, 1], [1.5, -0.5]]);
  assert.deepEqual(f(run('Trn(MatA)')), [[1, 3], [2, 4]]);
});

test('base-n', () => {
  const b = (row, base) => evalBase(parse(row, { base }), { base, vars: {} });
  assert.equal(b(['hF', 'hF', '+', '1'], 16), 256);
  assert.equal(b(['1', '0', '1', '0', 'and', '1', '1', '0', '0'], 2), 8);
  assert.equal(b(['Not(', '0', ')'], 10), -1);
  assert.throws(() => b(['1', '2'], 2), e => e.kind === 'Syntax');
});

test('other formats', () => {
  assert.equal(rowText(dmsRow(2.5125)), '2°30′45″');
  assert.equal(rowText(dmsRow(1.9999999999)), '2°0′0″');
  assert.equal(rowText(primeRow(1014)), '2×3×13^2');
  assert.equal(rowText(engRow(1234)), '1.234×10^3');
  assert.equal(rowText(engRow(0.00005)), '50×10^-6');
});

test('pairs and storage', () => {
  const e = env();
  evaluate(parse(lex('Pol(√(2),√(2))')), e);
  assert.equal(e.vars.X.r.f, 2); assert.equal(e.vars.Y.r.f, 45);
  evaluate(parse(lex('3+4→A')), e);
  assert.equal(e.vars.A.r.f, 7);
});
