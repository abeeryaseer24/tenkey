import test from 'node:test';
import assert from 'node:assert/strict';
import { run, compile } from '../src/program.js';
import { num } from '../src/eval.js';
import { flt } from '../src/num.js';

function exec(src, inputs = [], progs = {}) {
  const env = { vars: {}, mats: {}, angle: 'D', cplx: true, round: x => x, setFormat() {} }, out = [];
  const g = run(src, env, n => progs[n]);
  let r = g.next();
  while (!r.done) {
    const e = r.value;
    if (e.type === 'show') out.push(e.v.r.f);
    if (e.type === 'text') out.push(e.s);
    r = g.next(e.type === 'input' ? num(flt(inputs.shift())) : undefined);
  }
  return { out, last: r.value.last && r.value.last.r.f, env };
}

test('input, expression and output', () => {
  assert.deepEqual(exec('"R"?→R:πR²◢\n2πR', [2]).out.map(x => +x.toFixed(4)), [12.5664]);
  assert.equal(exec('?→A:?→B:A+B', [3, 4]).last, 7);
});
test('if / else, inline and on separate lines', () => {
  const p = '?→A\nIf A>10\nThen "BIG"\nElse If A=10:Then "TEN":Else "SMALL"\nIfEnd:IfEnd';
  assert.deepEqual([11, 10, 9].map(v => exec(p, [v]).out[0]), ['BIG', 'TEN', 'SMALL']);
});
test('loops', () => {
  assert.equal(exec('0→S\nFor 1→N To 100\nS+N→S\nNext\nS').last, 5050);
  assert.equal(exec('0→S:For 10→N To 1 Step -3:S+N→S:Next:S').last, 22);
  assert.equal(exec('1→A:While A<100:2A→A:WhileEnd:A').last, 128);
  assert.equal(exec('0→A:Do:A+1→A:A=5⇒Break:LpWhile A<9:A').last, 5);
});
test('labels, counters and jumps', () => {
  assert.equal(exec('5→A:1→B:Lbl 1:A×B→B:Dsz A:Goto 1:B').last, 120);
  assert.deepEqual(exec('3→A:A=4⇒"NO":"YES"').out, ['YES']);
});
test('subprograms and dimensioned memory', () => {
  assert.equal(exec('3→A:Prog "SQ":B+1', [], { SQ: 'A²→B:Return' }).last, 10);
  assert.equal(exec('3→DimZ:7→Z[2]:Z[2]+Z[1]').last, 7);
});
test('conditions combine', () => {
  assert.deepEqual(exec('5→A:If A>1 And A<9:Then "IN":IfEnd').out, ['IN']);
});
test('errors are located', () => {
  assert.throws(() => compile('If A=1:Then 2'), e => e.kind === 'Syntax');
  assert.throws(() => exec('Goto 7'), e => e.kind === 'Go');
  assert.throws(() => exec('1:1÷0'), e => e.kind === 'Math' && e.pos === 2);
});
