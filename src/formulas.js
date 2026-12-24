// The built-in formulas. \f{top}{bottom} is a fraction, \s{…} a root, ^{…} a power, @g a constant.
import { lex } from './eval.js';
import { el, text } from './dom.js';

const CONST = { g: ['9.80665', 'g'], k: ['8.9875517923ᴇ9', 'k'], G: ['6.6743ᴇ-11', 'G'], R: ['8.314462618', 'R'] };
// group, [short name for the display, full name, formula, what the letters mean]
export const GROUPS = [
  ['Algebra and geometry', [
    ['Quadratic root +', 'Quadratic equation, first root', '\\f{-B+\\s{B²-4A×C}}{2A}', 'Solves Ax² + Bx + C = 0'],
    ['Quadratic root -', 'Quadratic equation, second root', '\\f{-B-\\s{B²-4A×C}}{2A}', 'Solves Ax² + Bx + C = 0'],
    ['Heron area', 'Area of a triangle from its sides', '\\f{\\s{((A+B)²-C²)×(C²-(A-B)²)}}{4}', 'A, B, C: the three sides'],
    ['Cosine rule side', 'Cosine rule, third side', '\\s{B²+C²-2B×C×cos(A)}', 'B, C: two sides. A: the angle between them'],
  ]],
  ['Statistics and money', [
    ['Normal density', 'Normal distribution, density', '\\f{1}{S×\\s{2π}}×e^{-\\f{(X-M)²}{2S²}}', 'X: value. M: mean. S: standard deviation'],
    ['Compound interest', 'Compound interest, final amount', 'P×(1+\\f{I}{100})^{N}', 'P: starting amount. I: interest % per period. N: periods'],
    ['Loan payment', 'Loan payment per period', '\\f{P×\\f{I}{100}}{1-(1+\\f{I}{100})^{-N}}', 'P: amount borrowed. I: interest % per period. N: payments'],
  ]],
  ['Motion and forces', [
    ['Free-fall dist', 'Distance fallen', 'V×T+\\f{@g×T²}{2}', 'V: starting speed. T: time. g = 9.80665 m/s²'],
    ['Final velocity', 'Final velocity', '\\s{U²+2A×S}', 'U: starting speed. A: acceleration. S: distance'],
    ['Projectile range', 'Range of a projectile', '\\f{V²×sin(2A)}{@g}', 'V: launch speed. A: launch angle. g = 9.80665 m/s²'],
    ['Pendulum period', 'Period of a pendulum', '2π×\\s{\\f{L}{@g}}', 'L: length. g = 9.80665 m/s²'],
    ['Kinetic energy', 'Kinetic energy', '\\f{M×V²}{2}', 'M: mass. V: speed'],
    ['Centripetal force', 'Centripetal force', '\\f{M×V²}{R}', 'M: mass. V: speed. R: radius'],
    ['Gravitation force', 'Gravitational force', '\\f{@G×M×N}{R²}', 'M, N: masses. R: distance. G = 6.6743 × 10⁻¹¹'],
  ]],
  ['Electricity', [
    ['Coulomb force', 'Coulomb force', '\\f{@k×P×Q}{R²}', 'P, Q: charges. R: distance. k = 8.98755 × 10⁹'],
    ['Parallel resist', 'Two resistors in parallel', '\\f{A×B}{A+B}', 'A, B: the two resistances'],
    ['Reactance of L', 'Reactance of an inductor', '2πF×L', 'F: frequency. L: inductance'],
    ['Reactance of C', 'Reactance of a capacitor', '\\f{1}{2πF×C}', 'F: frequency. C: capacitance'],
    ['LC resonance', 'Resonant frequency of an LC circuit', '\\f{1}{2π×\\s{L×C}}', 'L: inductance. C: capacitance'],
    ['RLC impedance', 'Impedance of a series RLC circuit', '\\s{R²+(2πF×L-\\f{1}{2πF×C})²}', 'R: resistance. F: frequency. L: inductance. C: capacitance'],
    ['RC charging', 'Voltage on a charging capacitor', 'V×(1-e^{-\\f{T}{R×C}})', 'V: supply voltage. T: time. R: resistance. C: capacitance'],
    ['RL current rise', 'Rising current in an RL circuit', '\\f{V}{R}×(1-e^{-\\f{R×T}{L}})', 'V: supply voltage. R: resistance. T: time. L: inductance'],
    ['3-phase power', 'Three-phase power', '\\s{3}×V×I×P', 'V: line voltage. I: line current. P: power factor'],
    ['Sync speed', 'Synchronous speed in rpm', '\\f{120F}{P}', 'F: frequency. P: number of poles'],
    ['Slip percent', 'Slip of an induction motor in %', '\\f{S-N}{S}×100', 'S: synchronous speed. N: rotor speed'],
    ['Skin depth', 'Skin depth', '\\s{\\f{R}{πF×M}}', 'R: resistivity. F: frequency. M: permeability'],
  ]],
  ['Heat, fluids and light', [
    ['Ideal gas press', 'Pressure of an ideal gas', '\\f{N×@R×T}{V}', 'N: moles. T: temperature in K. V: volume. R = 8.31446'],
    ['Reynolds number', 'Reynolds number', '\\f{D×V×L}{M}', 'D: density. V: speed. L: length. M: viscosity'],
    ['Bragg angle', 'Bragg angle', 'sin⁻¹(\\f{N×L}{2D})', 'N: order. L: wavelength. D: spacing'],
    ['Lens focal length', 'Focal length of a lens', '\\f{U×V}{U+V}', 'U: object distance. V: image distance'],
  ]],
];

// Reads the notation into the editor's own row of tokens and templates. Constants stay as { c } when `keep` is set.
export function toRow(s, keep) {
  let i = 0;
  const group = () => { i++; const r = run(); i++; return r; }; // steps over { and }
  const run = () => {
    const out = []; let plain = '';
    const flush = () => { if (plain) out.push(...lex(plain)); plain = ''; };
    while (i < s.length && s[i] !== '}') {
      if (s.startsWith('\\f', i)) { flush(); i += 2; const a = group(); out.push({ k: 'frac', s: [a, group()] }); }
      else if (s.startsWith('\\s', i)) { flush(); i += 2; out.push({ k: 'sqrt', s: [group()] }); }
      else if (s.startsWith('^{', i)) { flush(); i++; out.push({ k: 'pow', s: [group()] }); }
      else if (s[i] === '@') { flush(); const c = CONST[s[i + 1]]; i += 2; if (keep) out.push({ c: c[1] }); else out.push(...lex(c[0])); }
      else plain += s[i++];
    }
    flush(); return out;
  };
  return run();
}
export const FORMULAS = GROUPS.flatMap(g => g[1]);

// ---------- the same row set as ordinary maths for a page ----------
const svg = (d, box, cls) => `<svg class="${cls}" viewBox="${box}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
const ROOT = svg('M0 12.5 2.2 11 5.4 19 9.6.6', '0 0 10 20', 'rt'), OPEN = svg('M8 1Q-4 20 8 39', '0 0 10 40', 'br'), CLOSE = svg('M2 1Q14 20 2 39', '0 0 10 40', 'br');
const UPS = { '²': ['2'], '³': ['3'], '⁻¹': ['-', '1'] };
// Gathers brackets into one item, so that a power belongs to all of it and it can grow round a fraction.
const nest = row => {
  const stack = [[]];
  for (const t of row) {
    const top = stack[stack.length - 1];
    if (typeof t === 'string' && t.endsWith('(')) { const g = { k: 'par', fn: t.slice(0, -1), s: [[]] }; top.push(g); stack.push(g.s[0]); }
    else if (t === ')' && stack.length > 1) stack.pop();
    else if (UPS[t] || t.k === 'pow') top.push({ k: 'up', base: top.pop(), s: [UPS[t] || t.s[0]] });
    else top.push(t);
  }
  return stack[0];
};
const tall = row => row.some(t => t.k === 'frac' || (t.s && t.k !== 'up' && t.s.some(tall)) || (t.k === 'up' && tall([t.base])));
function atom(t) {
  if (typeof t === 'string') return /^([A-Z]|e)$/.test(t) ? text('i', '', t) : text('span', '', t);
  if (t.c) return text('i', '', t.c);
  if (t.k === 'frac') { const f = el('span', 'mf'); f.append(set(t.s[0]), set(t.s[1])); return f; }
  if (t.k === 'sqrt') { const r = el('span', 'mq', ROOT); r.append(set(t.s[0])); return r; }
  if (t.k === 'up') { const r = el('span', 'up'), p = el('sup'); p.append(set(t.s[0])); if (tall(t.s[0])) r.classList.add('high'); r.append(atom(t.base), p); return r; }
  const r = el('span', 'par'), big = tall(t.s[0]);
  if (t.fn) { const [n, inv] = t.fn.split('⁻¹'); const f = el('span', 'up'); f.append(n); if (inv !== undefined) f.append(text('sup', '', '−1')); r.append(f); }
  if (big) r.insertAdjacentHTML('beforeend', OPEN); else r.append('(');
  r.append(set(t.s[0])); if (big) r.insertAdjacentHTML('beforeend', CLOSE); else r.append(')');
  return r;
}
function set(source) {
  const box = el('span', 'mr'), row = nest(source);
  row.forEach((t, i) => {
    if (t === '×') box.append(/^\d$/.test(row[i + 1]) ? text('span', 'op', '×') : el('span', 'thin')); // letters side by side already mean multiply
    else if (t === '+' || t === '-') box.append(text('span', i ? 'op' : '', t === '-' ? '−' : t));
    else box.append(atom(t));
  });
  return box;
}
const say = row => row.map(t => (typeof t === 'string' ? ({ '²': ' squared ', '×': ' times ', '-': ' minus ', '+': ' plus ' }[t] || t) : t.c || (t.k === 'frac' ? ` (${say(t.s[0])}) over (${say(t.s[1])}) ` : t.k === 'sqrt' ? ` root of (${say(t.s[0])}) ` : ` to the power (${say(t.s[0])}) `))).join('');
export const typeset = s => { const row = toRow(s, true), m = el('span', 'maths'); m.setAttribute('role', 'img'); m.setAttribute('aria-label', say(row).replace(/\s+/g, ' ').trim()); m.append(set(row)); return m; };
