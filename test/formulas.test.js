import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, lex, num, parse, real } from '../src/eval.js';
import { FORMULAS, toRow } from '../src/formulas.js';
import * as N from '../src/num.js';

// The same formulas written in one line, as a check on the ones set with fractions and roots.
const OLD = [
  ['Quadratic root +', '(-B+√(B²-4AC))÷(2A)'], ['Quadratic root -', '(-B-√(B²-4AC))÷(2A)'],
  ['Heron area', '√((A+B+C)÷2×((A+B+C)÷2-A)×((A+B+C)÷2-B)×((A+B+C)÷2-C))'],
  ['Cosine rule side', '√(B²+C²-2B×C×cos(A))'], ['Normal density', 'e^(-(X-M)²÷(2S²))÷(S×√(2π))'],
  ['Compound interest', 'P×(1+I÷100)^(N)'], ['Loan payment', 'P×(I÷100)÷(1-(1+I÷100)^(-N))'],
  ['Free-fall dist', 'V×T+9.80665T²÷2'], ['Final velocity', '√(U²+2A×S)'],
  ['Projectile range', 'V²×sin(2A)÷9.80665'], ['Pendulum period', '2π√(L÷9.80665)'],
  ['Kinetic energy', 'M×V²÷2'], ['Centripetal force', 'M×V²÷R'],
  ['Coulomb force', '8.9875517923ᴇ9×P×Q÷R²'], ['Gravitation force', '6.6743ᴇ-11×M×N÷R²'],
  ['Parallel resist', 'A×B÷(A+B)'], ['Reactance of L', '2πF×L'], ['Reactance of C', '1÷(2πF×C)'],
  ['LC resonance', '1÷(2π√(L×C))'], ['RLC impedance', '√(R²+(2πF×L-1÷(2πF×C))²)'],
  ['3-phase power', '√(3)×V×I×P'], ['Sync speed', '120F÷P'], ['Slip percent', '(S-N)÷S×100'],
  ['RC charging', 'V×(1-e^(-T÷(R×C)))'], ['RL current rise', 'V÷R×(1-e^(-T×R÷L))'],
  ['Skin depth', '√(R÷(πF×M))'], ['Ideal gas press', 'N×8.314462618T÷V'],
  ['Reynolds number', 'D×V×L÷M'], ['Bragg angle', 'sin⁻¹(N×L÷(2D))'], ['Lens focal length', 'U×V÷(U+V)'],
];

test('built-in formulas agree with their one-line form', () => {
  assert.equal(FORMULAS.length, OLD.length);
  const vars = {}; [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].forEach((c, i) => { vars[c] = num(N.flt(1 + ((i * 7) % 26) / 100)); });
  vars.B = num(N.flt(1.9)); vars.C = num(N.flt(0.4)); vars.L = num(N.flt(0.8)); // real roots, a possible triangle and a Bragg angle
  const run = (row, v = vars) => real(evaluate(parse(row), { vars: v, mats: {}, funcs: {}, angle: 'D' })).f;
  for (const [name, line] of OLD) {
    const f = FORMULAS.find(x => x[0] === name); assert.ok(f, name);
    const v = name === 'Heron area' ? { ...vars, A: num(N.flt(3)), B: num(N.flt(4)), C: num(N.flt(5)) } : vars;
    const a = run(toRow(f[2]), v), b = run(lex(line), v);
    assert.ok(Number.isFinite(a) && Math.abs(a - b) <= Math.abs(b) * 1e-9, `${name}: ${a} and ${b}`);
    const used = new Set(f[2].replace(/@./g, '').match(/[A-Z]/g)); // every letter is explained
    for (const c of used) assert.ok(new RegExp(`\\b${c}\\b|${c}x`).test(f[3]), `${name} explains ${c}`);
  }
});
