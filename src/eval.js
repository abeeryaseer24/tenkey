// Parser and evaluator. Input is a row: an array of token strings and
// template nodes {k, s:[rows]}. Text (programs) is lexed to the same form.
import * as N from './num.js';
import { CONSTANTS, CONVERSIONS, PREFIXES } from './tables.js';
const { CalcError, mathErr, argErr, dimErr, ZERO, ONE, int } = N;

const syn = pos => { throw new CalcError('Syntax', pos); };

// ---- values ----
export const num = (r, i = ZERO) => ({ t: 'n', r, i });
export const isReal = v => v.t === 'n' && v.i.f === 0;
export const real = v => { if (v.t !== 'n') syn(); if (v.i.f !== 0) mathErr(); return v.r; };
export const mat = a => ({ t: 'm', a });
export const vct = a => ({ t: 'v', a });
const zip = (a, b, f) => a.map((x, i) => f(x, b[i]));

export const vadd = (a, b) => {
  if (a.t !== b.t) syn();
  if (a.t === 'n') return num(N.add(a.r, b.r), N.add(a.i, b.i));
  if (a.a.length !== b.a.length) dimErr();
  if (a.t === 'v') return vct(zip(a.a, b.a, vadd));
  if (a.a[0].length !== b.a[0].length) dimErr();
  return mat(zip(a.a, b.a, (r, s) => zip(r, s, vadd)));
};
const mapv = (v, f) => (v.t === 'n' ? f(v) : v.t === 'v' ? vct(v.a.map(f)) : mat(v.a.map(r => r.map(f))));
export const vneg = v => mapv(v, x => num(N.neg(x.r), N.neg(x.i)));
export const vsub = (a, b) => vadd(a, vneg(b));
const cmul = (a, b) => {
  if (a.i.f === 0 && b.i.f === 0) return num(N.mul(a.r, b.r));
  return num(N.sub(N.mul(a.r, b.r), N.mul(a.i, b.i)), N.add(N.mul(a.r, b.i), N.mul(a.i, b.r)));
};
export const vmul = (a, b) => {
  if (a.t === 'n') return mapv(b, x => cmul(a, x));
  if (b.t === 'n') return mapv(a, x => cmul(x, b));
  if (a.t === 'v' && b.t === 'v') {
    const [p, r] = [a.a, b.a].map(u => (u.length === 2 ? [...u, num(ZERO)] : u));
    if (a.a.length !== b.a.length) dimErr();
    return vct([[1, 2], [2, 0], [0, 1]].map(([i, j]) => vsub(cmul(p[i], r[j]), cmul(p[j], r[i]))));
  }
  if (a.t !== 'm' || b.t !== 'm') syn();
  if (a.a[0].length !== b.a.length) dimErr();
  return mat(a.a.map(r => b.a[0].map((_, j) => r.map((x, k) => cmul(x, b.a[k][j])).reduce(vadd))));
};
export const vdiv = (a, b) => {
  if (b.t !== 'n') syn();
  if (b.i.f === 0) return mapv(a, x => num(N.div(x.r, b.r), N.div(x.i, b.r)));
  const m = N.add(N.mul(b.r, b.r), N.mul(b.i, b.i));
  return vmul(a, num(N.div(b.r, m), N.neg(N.div(b.i, m))));
};
export const det = m => {
  const a = m.a;
  if (a.length !== a[0].length) dimErr();
  if (a.length === 1) return a[0][0];
  return a[0].map((x, j) => {
    const c = cmul(x, det(mat(a.slice(1).map(r => r.filter((_, k) => k !== j)))));
    return j % 2 ? vneg(c) : c;
  }).reduce(vadd);
};
export const inverse = m => {
  const d = det(m), n = m.a.length;
  if (d.r.f === 0 && d.i.f === 0) mathErr();
  if (n === 1) return mat([[vdiv(num(ONE), d)]]);
  return mat(m.a.map((_, i) => m.a.map((_, j) => {
    const c = det(mat(m.a.filter((_, r) => r !== j).map(r => r.filter((_, k) => k !== i))));
    return vdiv((i + j) % 2 ? vneg(c) : c, d);
  })));
};
const identity = n => mat([...Array(n)].map((_, i) => [...Array(n)].map((_, j) => num(int(i === j ? 1 : 0)))));
export const cabs = v => {
  if (v.t === 'v') return N.sqrt(v.a.map(x => N.mul(real(x), real(x))).reduce(N.add));
  return v.i.f === 0 ? N.abs(v.r) : N.sqrt(N.add(N.mul(v.r, v.r), N.mul(v.i, v.i)));
};
export const carg = (v, u) => N.atan2(v.i, v.r, u);
const polar = (r, th, u) => num(N.mul(r, N.cos(th, u)), N.mul(r, N.sin(th, u)));
const vpow = (a, b, env) => {
  if (a.t === 'm') {
    const n = N.asInt(real(b));
    if (n === null || Math.abs(n) > 99) mathErr();
    if (a.a.length !== a.a[0].length) dimErr();
    let r = identity(a.a.length), base = n < 0 ? inverse(a) : a;
    for (let i = 0; i < Math.abs(n); i++) r = vmul(r, base);
    return r;
  }
  if (a.t !== 'n') syn();
  if (isReal(a) && isReal(b)) {
    const e = N.asInt(b.r);
    if (!(env.cplx && a.r.f < 0 && e === null)) return num(N.pow(a.r, b.r));
  }
  const n = isReal(b) ? N.asInt(b.r) : null;
  if (n !== null && Math.abs(n) <= 50) {
    let r = num(ONE);
    for (let i = 0; i < Math.abs(n); i++) r = cmul(r, a);
    return n < 0 ? vdiv(num(ONE), r) : r;
  }
  const lr = Math.log(cabs(a).f), th = carg(a, 'R').f, p = b.r.f, q = b.i.f;
  const m = Math.exp(p * lr - q * th), g = q * lr + p * th;
  return num(N.flt(m * Math.cos(g)), N.flt(m * Math.sin(g)));
};
const vsqrt = (a, env) => {
  if (isReal(a)) {
    if (a.r.f >= 0) return num(N.sqrt(a.r));
    if (!env.cplx) mathErr();
    return num(ZERO, N.sqrt(N.neg(a.r)));
  }
  const m = cabs(a), half = N.rat(1, 2);
  const re = N.sqrt(N.mul(N.add(m, a.r), half)), im = N.sqrt(N.mul(N.sub(m, a.r), half));
  return num(re, a.i.f < 0 ? N.neg(im) : im);
};

// ---- function table: name -> [min args, max args, fn(args, env)] ----
const r1 = f => [1, 1, ([a], env) => num(f(real(a), env.angle))];
const h1 = f => [1, 1, ([a]) => num(N.flt(f(real(a).f)))];
const intOf = v => { const n = N.asInt(real(v)); if (n === null) argErr(); return n; };
const gcd2 = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const phi = z => { // standard normal CDF
  const x = Math.abs(z) / Math.SQRT2;
  let e;
  if (x < 2.5) { let s = x, t = x; for (let n = 1; n < 100; n++) { t *= -x * x / n; s += t / (2 * n + 1); } e = 1 - 2 / Math.sqrt(Math.PI) * s; }
  else { let f = 0; for (let n = 60; n > 0; n--) f = n / 2 / (x + f); e = Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f); }
  return z > 0 ? 1 - e / 2 : e / 2;
};
export { phi };

export const FUNCS = {
  'sin(': r1(N.sin), 'cos(': r1(N.cos), 'tan(': r1(N.tan),
  'sin⁻¹(': r1(N.asin), 'cos⁻¹(': r1(N.acos), 'tan⁻¹(': r1(N.atan),
  'sinh(': h1(Math.sinh), 'cosh(': h1(Math.cosh), 'tanh(': h1(Math.tanh),
  'sinh⁻¹(': h1(Math.asinh), 'cosh⁻¹(': h1(Math.acosh), 'tanh⁻¹(': h1(Math.atanh),
  'log(': [1, 2, a => num(a.length === 1 ? N.log10(real(a[0])) : N.logb(real(a[0]), real(a[1])))],
  'ln(': [1, 1, ([a]) => num(N.ln(real(a)))],
  'e^(': [1, 1, ([a], env) => vpow(num(N.E), a, env)],
  '10^(': [1, 1, ([a], env) => vpow(num(int(10)), a, env)],
  '√(': [1, 1, ([a], env) => vsqrt(a, env)],
  '³√(': [1, 1, ([a]) => num(N.root(real(a), 3))],
  'Abs(': [1, 1, ([a]) => (a.t === 'm' ? mapv(a, x => num(cabs(x))) : num(cabs(a)))],
  'Arg(': [1, 1, ([a], env) => num(carg(a, env.angle))],
  'Conjg(': [1, 1, ([a]) => num(a.r, N.neg(a.i))],
  'ReP(': [1, 1, ([a]) => num(a.r)], 'ImP(': [1, 1, ([a]) => num(a.i)],
  'Int(': [1, 1, ([a]) => num(N.flt(Math.trunc(real(a).f)))],
  'Intg(': [1, 1, ([a]) => num(N.flt(Math.floor(real(a).f)))],
  'Frac(': [1, 1, ([a]) => num(N.sub(real(a), N.flt(Math.trunc(real(a).f))))],
  'Rnd(': [1, 1, ([a], env) => num(N.fromSigned(env.round(real(a).f)))],
  'GCD(': [2, 2, a => num(int(gcd2(...a.map(intOf))))],
  'LCM(': [2, 2, a => { const [x, y] = a.map(intOf); return num(N.flt(x && y ? Math.abs(x / gcd2(x, y) * y) : 0)); }],
  'RanInt(': [2, 2, a => { const [x, y] = a.map(intOf); if (x >= y) argErr(); return num(int(x + Math.floor(Math.random() * (y - x + 1)))); }],
  'Pol(': [2, 2, ([x, y], env) => {
    const p = { t: 'pair', names: ['r', 'θ'], v: [num(cabs(num(real(x), real(y)))), num(N.atan2(real(y), real(x), env.angle))] };
    env.vars.X = p.v[0]; env.vars.Y = p.v[1]; return p;
  }],
  'Rec(': [2, 2, ([r, t], env) => {
    const z = polar(real(r), real(t), env.angle);
    const p = { t: 'pair', names: ['X', 'Y'], v: [num(z.r), num(z.i)] };
    env.vars.X = p.v[0]; env.vars.Y = p.v[1]; return p;
  }],
  'det(': [1, 1, ([m]) => (m.t === 'm' ? det(m) : syn())],
  'Trn(': [1, 1, ([m]) => (m.t === 'm' ? mat(m.a[0].map((_, j) => m.a.map(r => r[j]))) : syn())],
  'Idn(': [1, 1, ([a]) => { const n = intOf(a); if (n < 1 || n > 4) argErr(); return identity(n); }],
  'Angle(': [2, 2, ([a, b], env) => num(N.acos(N.div(real(dot(a, b)), N.mul(cabs(a), cabs(b))), env.angle))],
  'UnitV(': [1, 1, ([a]) => vdiv(a, num(cabs(a)))],
  'Not(': [1, 1, ([a]) => num(int(real(a).f === 0 ? 1 : 0))],
  'P(': [1, 1, ([a]) => num(N.flt(phi(real(a).f)))],
  'Q(': [1, 1, ([a]) => num(N.flt(Math.abs(phi(real(a).f) - 0.5)))],
  'R(': [1, 1, ([a]) => num(N.flt(phi(-real(a).f)))],
};
// Functions whose first argument is evaluated repeatedly.
const LAZY = { '∫(': 'int', 'd/dX(': 'diff', 'Σ(': 'sum', 'Π(': 'prod' };
const dot = (a, b) => {
  if (a.t !== 'v' || b.t !== 'v') syn();
  if (a.a.length !== b.a.length) dimErr();
  return zip(a.a, b.a, cmul).reduce(vadd);
};

const VARS = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
const STATVARS = new Set(['n', 'x̄', 'ȳ', 'Σx', 'Σx²', 'Σy', 'Σy²', 'Σxy', 'σx', 'sx', 'σy', 'sy', 'minX', 'maxX', 'minY', 'maxY', 'ra', 'rb', 'rc', 'rr', 'Q₁', 'Med', 'Q₃']);
const CONST = Object.fromEntries(CONSTANTS.map((c, i) => [`k${String(i + 1).padStart(2, '0')}`, c[1]]));
const REL = new Set(['=', '≠', '<', '>', '≤', '≥']);
const POST = new Set(['²', '³', '⁻¹', '!', '%', 'ᵈ', 'ʳ', 'ᵍ', '▸t']);

// ---- parser ----
export function parse(row, { base = 0 } = {}) {
  let i = 0;
  const at = o => { if (o && typeof o === 'object' && o.pos === undefined) o.pos = { row, i }; return o; };
  const peek = () => row[i];
  const op = (o, ...a) => ({ o, a, pos: { row, i } });
  const fail = () => syn({ row, i });
  const sub = r => { if (!r.length) syn({ row: r, i: 0 }); return parse(r, { base }); };

  const bin = (next, table) => () => {
    let l = next();
    while (typeof peek() === 'string' && table[peek()]) { const o = table[row[i++]]; l = op(o, l, next()); }
    return l;
  };
  const isDigit = t => typeof t === 'string' && (/^\d$/.test(t) || (base === 16 && /^h[A-F]$/.test(t)));
  function number() {
    if (base) {
      let s = '';
      while (isDigit(peek())) s += row[i++].replace('h', '');
      if ([...s].some(c => parseInt(c, 16) >= base)) fail();
      return { o: 'num', v: s, a: [] };
    }
    let s = '', dots = 0;
    while (isDigit(peek()) || peek() === '.') { if (peek() === '.' && dots++) fail(); s += row[i++]; }
    if (s === '.') s = '0';
    if (peek() === 'ᴇ') {
      i++; let e = '', sg = '';
      while (['neg', '-', '+'].includes(peek())) { if (row[i++] !== '+') sg = sg ? '' : '-'; }
      while (isDigit(peek())) e += row[i++];
      if (!e || e.length > 2) fail();
      s = (s || '1') + 'e' + sg + e;
    }
    return { o: 'num', v: num(N.fromDecimal(s)), a: [] };
  }
  function args() {
    const a = [rel()];
    while (peek() === ',') { i++; a.push(rel()); }
    if (peek() === ')') i++; else if (i < row.length && !['→', ':', '⇒'].includes(peek())) fail();
    return a;
  }
  function primary() {
    const t = peek();
    if (t === undefined) fail();
    if (typeof t === 'object') { if (t.k === 'pow') fail(); i++; return at({ o: t.k, a: t.s.map(sub) }); }
    if (isDigit(t) || (!base && (t === '.' || t === 'ᴇ'))) {
      let n = number();
      if (!base && peek() === '°') { // sexagesimal: 2°30°45°
        const parts = [n]; i++;
        while (parts.length < 3 && (isDigit(peek()) || peek() === '.')) { parts.push(number()); if (peek() !== '°') fail(); i++; }
        n = op('dms', ...parts);
      }
      return n;
    }
    if (t === '(') { i++; const e = args(); if (e.length > 1) fail(); return e[0]; }
    if (FUNCS[t] || LAZY[t] || t === 'f(' || t === 'g(' || t === 'neg(') {
      const start = i++; const a = args(), node = at({ o: LAZY[t] || 'fn', f: t, a });
      if (FUNCS[t] && (a.length < FUNCS[t][0] || a.length > FUNCS[t][1])) { i = start; fail(); }
      if (LAZY[t] && a.length !== (t === 'd/dX(' ? 2 : 3)) { i = start; fail(); }
      return node;
    }
    i++;
    if (t === 'Z' && peek() === '[') { i++; const e = rel(); if (peek() === ']') i++; else if (i < row.length && peek() !== '→') fail(); return op('dim', e); }
    if (VARS.has(t) || t === 'Ans' || t === 'PreAns') return { o: 'var', n: t, a: [] };
    if (/^(Mat|Vct)[A-F]$|^(Mat|Vct)Ans$/.test(t)) return { o: 'mv', n: t, a: [] };
    if (/^[A-E]\d+$/.test(t)) return { o: 'cell', n: t, a: [] };
    if (t === 'π') return { o: 'num', v: num(N.PI), a: [] };
    if (t === 'e') return { o: 'num', v: num(N.E), a: [] };
    if (t === 'i') return { o: 'num', v: num(ZERO, ONE), a: [] };
    if (t === 'Ran#') return { o: 'ran', a: [] };
    if (t === 'Getkey') return { o: 'getkey', a: [] };
    if (CONST[t] !== undefined) return { o: 'num', v: num(N.fromSigned(CONST[t])), a: [] };
    if (STATVARS.has(t)) return { o: 'stat', n: t, a: [] };
    i--; return fail();
  }
  function postfix() {
    let e = primary();
    for (;;) {
      const t = peek();
      if (t && typeof t === 'object' && t.k === 'pow') { i++; e = op('pow', e, sub(t.s[0])); }
      else if (POST.has(t)) { i++; e = op(t, e); }
      else if (t === '^(') { i++; const a = args(); e = op('pow', e, a[0]); }
      else if (t === 'ˣ√(') { i++; const a = args(); e = op('nroot', e, a[0]); }
      else if (typeof t === 'string' && /^c\d\d$/.test(t)) { i++; e = { ...op('conv', e), n: Number(t.slice(1)) - 1 }; }
      else if (typeof t === 'string' && t.startsWith('s:')) { i++; e = { ...op('prefix', e), n: PREFIXES[t.slice(2)] }; }
      else if (['x̂', 'ŷ', 'x̂₁', 'x̂₂'].includes(t)) { i++; e = { ...op('est', e), n: t }; }
      else return e;
    }
  }
  function frac() {
    const p = [postfix()];
    while (peek() === '⌟' && p.length < 3) { i++; p.push(postfix()); }
    return p.length === 1 ? p[0] : op(p.length === 2 ? 'frac' : 'mixed', ...p);
  }
  function unary() {
    const t = peek();
    if (t === 'neg' || t === '-') { i++; return op('neg', unary()); }
    if (t === '+') { i++; return unary(); }
    return frac();
  }
  const starts = t => t !== undefined && (typeof t === 'object' ? t.k !== 'pow'
    : isDigit(t) || '.(πeiᴇ'.includes(t) || FUNCS[t] || LAZY[t] || VARS.has(t) || /^([fg]\(|Ans|PreAns|Ran#|Getkey|(Mat|Vct)\w+|k\d\d|[A-E]\d+)$/.test(t) || STATVARS.has(t));
  function implicit() {
    let l = unary();
    while (starts(peek())) l = op('mul', l, frac());
    return l;
  }
  const perm = bin(implicit, { nPr: 'nPr', nCr: 'nCr', '∠': 'polar', '•': 'dot' });
  const mul = bin(perm, { '×': 'mul', '÷': 'div', '÷R': 'rem' });
  const addl = bin(mul, { '+': 'add', '-': 'sub' });
  const and = bin(addl, { and: 'and' });
  const or = bin(and, { or: 'or', xor: 'xor', xnor: 'xnor' });
  // Relations bind loosest except that And/Or join whole comparisons in programs.
  function rel1() {
    let l = or(), c = null;
    while (REL.has(peek())) {
      const o = row[i++], r = or(), n = { ...op('rel', l, r), n: o };
      c = c ? op('And', c, n) : n; l = r;
    }
    return c || l;
  }
  const relAnd = bin(rel1, { And: 'And' });
  function rel() { return bin(relAnd, { Or: 'Or' })(); }

  const e = rel();
  if (peek() === '→' && !base) {
    i++;
    if (row[i] === 'Z' && row[i + 1] === '[') { i += 2; const k = rel(); if (peek() === ']') i++; if (i < row.length) fail(); return op('stodim', e, k); }
    const v = row[i++];
    if (v === 'DimZ' && i >= row.length) return op('setdim', e);
    if ((!VARS.has(v) && !/^(Mat|Vct)[A-F]$/.test(v)) || i < row.length) { i--; fail(); }
    return { ...op('sto', e), n: v };
  }
  if (i < row.length) fail();
  return e;
}

// ---- evaluator ----
const withVar = (env, name, f) => {
  const old = env.vars[name];
  try { return f(v => { env.vars[name] = v; }); } finally { env.vars[name] = old; }
};
const XK = [0.991455371120812639206854697526329, 0.949107912342758524526189684047851, 0.864864423359769072789712788640926, 0.741531185599394439863864773280788, 0.58608723546769113029414483825873, 0.405845151377397166906606412076961, 0.207784955007898467600689403773245, 0];
const WK = [0.022935322010529224963732008058970, 0.063092092629978553290700663189204, 0.104790010322250183839876322541518, 0.140653259715525918745189590510238, 0.169004726639267902826583426598550, 0.190350578064785409913256402421014, 0.204432940075298892414161999234649, 0.209482141084727828012999174891714];
const WG = [0.129484966168869693270611432679082, 0.279705391489276667901467771423780, 0.381830050505118944950369775488975, 0.417959183673469387755102040816327];
const gk = (f, a, b) => {
  const c = (a + b) / 2, h = (b - a) / 2;
  let k = 0, g = 0;
  for (let j = 0; j < 8; j++) {
    const s = j === 7 ? f(c) : f(c - h * XK[j]) + f(c + h * XK[j]);
    k += WK[j] * s; if (j % 2) g += WG[(j - 1) / 2] * s;
  }
  return [k * h, Math.abs((k - g) * h)];
};
export const integrate = (f, a, b) => {
  const [v0, e0] = gk(f, a, b);
  let segs = [{ a, b, v: v0, e: e0 }];
  for (let n = 0; n < 400; n++) {
    const tot = segs.reduce((s, x) => s + x.v, 0), err = segs.reduce((s, x) => s + x.e, 0);
    if (err <= Math.max(1e-13 * Math.abs(tot), 1e-15)) return tot;
    const w = segs.reduce((m, x) => (x.e > m.e ? x : m)), m = (w.a + w.b) / 2;
    if (m === w.a || m === w.b) return tot;
    const [l, r] = [gk(f, w.a, m), gk(f, m, w.b)];
    segs = segs.filter(x => x !== w);
    segs.push({ a: w.a, b: m, v: l[0], e: l[1] }, { a: m, b: w.b, v: r[0], e: r[1] });
  }
  const tot = segs.reduce((s, x) => s + x.v, 0), err = segs.reduce((s, x) => s + x.e, 0);
  if (err > 1e-6 * Math.max(1, Math.abs(tot))) throw new CalcError('Time Out');
  return tot;
};
// Clean the last digits so 0.49999999999999 comes back as 0.5.
const settle = f => N.flt(Number(f.toPrecision(12)) === 0 ? 0 : Math.abs(Number(f.toPrecision(11)) - f) < 4e-14 * Math.max(1, Math.abs(f)) ? Number(f.toPrecision(11)) : f);
export const derivative = (f, x) => {
  let h = Math.max(Math.abs(x), 1) * 0.02, best = NaN, err = Infinity, prev = [];
  for (let i = 0; i < 8; i++, h /= 2) {
    const row = [(f(x + h) - f(x - h)) / (2 * h)];
    for (let j = 1, p = 4; j <= i; j++, p *= 4) {
      row.push((p * row[j - 1] - prev[j - 1]) / (p - 1));
      const e = Math.max(Math.abs(row[j] - row[j - 1]), Math.abs(row[j] - prev[j - 1]));
      if (e <= err) { err = e; best = row[j]; }
    }
    prev = row;
  }
  return Number.isNaN(best) ? prev[0] : best;
};

export function evaluate(n, env) {
  const ev = k => evaluate(n.a[k], env);
  const fx = k => (set => x => { set(num(N.flt(x))); return real(evaluate(n.a[k], env)).f; });
  switch (n.o) {
    case 'num': return n.v;
    case 'var': return env.vars[n.n] || num(ZERO);
    case 'mv': { const v = env.mats[n.n]; if (!v) dimErr(); return v; }
    case 'cell': return env.cell ? env.cell(n.n) : syn();
    case 'dim': { const k = intOf(ev(0)); const v = env.dim && env.dim[k - 1]; if (!v) argErr(); return v; }
    case 'stodim': { const v = ev(0), k = intOf(ev(1)); if (!env.dim || !env.dim[k - 1]) argErr(); env.dim[k - 1] = v; return v; }
    case 'setdim': { const v = ev(0), k = intOf(v); if (k < 0 || k > 2372) argErr(); env.dim = [...Array(k)].map((_, i) => (env.dim && env.dim[i]) || num(ZERO)); return v; }
    case 'stat': return env.stat ? env.stat(n.n) : syn();
    case 'est': return env.stat ? env.stat(n.n, real(ev(0)).f) : syn();
    case 'ran': return num(N.rat(Math.floor(Math.random() * 1000), 1000));
    case 'getkey': return num(int(env.getkey ? env.getkey() : 0));
    case 'sto': {
      const v = ev(0);
      if (/^(Mat|Vct)/.test(n.n)) { if (v.t !== (n.n[0] === 'M' ? 'm' : 'v')) syn(); env.mats[n.n] = v; }
      else { if (v.t !== 'n') syn(); env.vars[n.n] = v; }
      return v;
    }
    case 'add': return vadd(ev(0), ev(1));
    case 'sub': return vsub(ev(0), ev(1));
    case 'mul': return vmul(ev(0), ev(1));
    case 'div': case 'frac': return vdiv(ev(0), ev(1));
    case 'mixed': {
      const [w, a, b] = [ev(0), ev(1), ev(2)], f = vdiv(a, b);
      return real(w).f < 0 ? vsub(w, f) : vadd(w, f);
    }
    case 'rem': {
      const [a, b] = [real(ev(0)), real(ev(1))]; if (b.f === 0) mathErr();
      const k = Math.floor(a.f / b.f);
      return { t: 'pair', names: ['', 'R'], v: [num(N.flt(k)), num(N.sub(a, N.mul(b, N.flt(k))))] };
    }
    case 'neg': return vneg(ev(0));
    case 'pow': return vpow(ev(0), ev(1), env);
    case '²': { const a = ev(0); return vmul(a, a); }
    case '³': { const a = ev(0); return vmul(vmul(a, a), a); }
    case '⁻¹': { const a = ev(0); return a.t === 'm' ? inverse(a) : vdiv(num(ONE), a); }
    case '!': return num(N.fact(real(ev(0))));
    case '%': return vdiv(ev(0), num(int(100)));
    case 'ᵈ': return num(N.convAngle(real(ev(0)), 'D', env.angle));
    case 'ʳ': return num(N.convAngle(real(ev(0)), 'R', env.angle));
    case 'ᵍ': return num(N.convAngle(real(ev(0)), 'G', env.angle));
    case 'dms': {
      env.sexa = true;
      return num(n.a.map((_, k) => N.div(real(ev(k)), int(60 ** k))).reduce(N.add));
    }
    case 'conv': {
      const [, a, b] = CONVERSIONS[n.n], v = real(ev(0)), t32 = int(32);
      if (a === 'FC') return num(N.mul(N.sub(v, t32), N.rat(5, 9)));
      if (a === 'CF') return num(N.add(N.mul(v, N.rat(9, 5)), t32));
      return num(N.div(N.mul(v, N.fromSigned(a)), N.fromSigned(b)));
    }
    case 'prefix': return vmul(ev(0), num(N.fromDecimal(`1e${n.n}`)));
    case 'nPr': return num(N.perm(real(ev(0)), real(ev(1)), false));
    case 'nCr': return num(N.perm(real(ev(0)), real(ev(1)), true));
    case 'polar': if (!env.cplx) syn(); return polar(real(ev(0)), real(ev(1)), env.angle);
    case 'dot': return dot(ev(0), ev(1));
    case 'sqrt': return vsqrt(ev(0), env);
    case 'cbrt': return num(N.root(real(ev(0)), 3));
    case 'nroot': {
      const k = real(ev(0)), a = real(ev(1)), m = N.asInt(k);
      return num(m !== null && m !== 0 ? N.root(a, m) : N.pow(a, N.div(ONE, k)));
    }
    case 'abs': return FUNCS['Abs('][2]([ev(0)], env);
    case 'logb': return num(N.logb(real(ev(0)), real(ev(1))));
    case 'int': return withVar(env, 'X', set => {
      const [a, b] = [real(ev(1)).f, real(ev(2)).f];
      return num(a === b ? ZERO : settle(integrate(fx(0)(set), a, b)));
    });
    case 'diff': return withVar(env, 'X', set => num(settle(Number(derivative(fx(0)(set), real(ev(1)).f).toPrecision(11)))));
    case 'sum': case 'prod': return withVar(env, 'X', set => {
      const [a, b] = [intOf(ev(1)), intOf(ev(2))];
      if (a > b || b - a > 1e6) argErr();
      let s = num(n.o === 'sum' ? ZERO : ONE);
      for (let k = a; k <= b; k++) { set(num(int(k))); s = (n.o === 'sum' ? vadd : vmul)(s, ev(0)); }
      return s;
    });
    case 'fn': {
      if (n.f === 'f(' || n.f === 'g(') {
        const def = env.funcs && env.funcs[n.f[0]], arg = ev(0);
        if (!def) syn(n.pos);
        env.depth = (env.depth || 0) + 1;
        try {
          if (env.depth > 8) throw new CalcError('Circular');
          return withVar(env, 'X', set => { set(arg); return evaluate(parse(def), env); });
        } finally { env.depth--; }
      }
      const a = n.a.map(x => evaluate(x, env));
      if (a.some(x => x.t === 'pair' || x.t === 'bool')) syn(n.pos);
      return FUNCS[n.f][2](a, env);
    }
    case 'rel': {
      const d = N.sub(real(ev(0)), real(ev(1))).f;
      const r = { '=': d === 0, '≠': d !== 0, '<': d < 0, '>': d > 0, '≤': d <= 0, '≥': d >= 0 }[n.n];
      return { ...num(int(r ? 1 : 0)), rel: true };
    }
    case 'And': return num(int(real(ev(0)).f && real(ev(1)).f ? 1 : 0));
    case 'Or': return num(int(real(ev(0)).f || real(ev(1)).f ? 1 : 0));
    default: return syn(n.pos);
  }
}

// ---- 32-bit integer mode ----
export function evalBase(n, env) {
  const ev = k => evalBase(n.a[k], env);
  const chk = v => { if (!Number.isFinite(v) || v > 2147483647 || v < -2147483648) mathErr(); return Math.trunc(v); };
  switch (n.o) {
    case 'num': {
      const v = parseInt(n.v, env.base);
      if (env.base === 10) return chk(v);
      if (v > 0xFFFFFFFF) mathErr();
      return v | 0;
    }
    case 'var': { const v = env.vars[n.n]; return v ? chk(v.r.f) : 0; }
    case 'add': return chk(ev(0) + ev(1));
    case 'sub': return chk(ev(0) - ev(1));
    case 'mul': return chk(ev(0) * ev(1));
    case 'div': { const b = ev(1); if (!b) mathErr(); return chk(ev(0) / b); }
    case 'neg': return chk(-ev(0));
    case 'and': return ev(0) & ev(1);
    case 'or': return ev(0) | ev(1);
    case 'xor': return ev(0) ^ ev(1);
    case 'xnor': return ~(ev(0) ^ ev(1));
    case 'fn': if (n.f === 'Not(') return ~ev(0); if (n.f === 'neg(') return chk(-ev(0)); return syn(n.pos);
    default: return syn(n.pos);
  }
}
export const baseString = (v, b) => (b === 10 ? String(v) : (v >>> 0).toString(b).toUpperCase());

// ---- text lexer (program source, stored formulas) ----
const WORDS = [...Object.keys(FUNCS), ...Object.keys(LAZY), 'neg(', '^(', 'ˣ√(', 'Ans', 'Ran#', 'Getkey', 'DimZ',
  'nPr', 'nCr', 'MatAns', ...'ABCDEF'.split('').map(c => `Mat${c}`), ...STATVARS, 'And', 'Or',
  '⁻¹', '²', '³', '→', '⇒', '⌟', '≠', '≤', '≥', '∠', 'ᵈ', 'ʳ', 'ᵍ'].filter(w => w.length > 1 || !/[a-z]/i.test(w)).sort((a, b) => b.length - a.length);
const ALIAS = [['->', '→'], ['=>', '⇒'], ['<=', '≤'], ['>=', '≥'], ['<>', '≠'], ['*', '×'], ['/', '÷'], ['sqrt(', '√('], ['pi', 'π'], ['^', '^']];
export function lex(text) {
  const out = [];
  for (let i = 0; i < text.length;) {
    const rest = text.slice(i);
    const al = ALIAS.find(([a]) => rest.startsWith(a) && a !== '^');
    if (al) { out.push(al[1]); i += al[0].length; continue; }
    const w = WORDS.find(x => rest.startsWith(x));
    if (w) { out.push(w); i += w.length; continue; }
    if (rest[0] === '^') { // bare exponent: 2^3 or 2^X
      const m = /^\^(-?\d+\.?\d*|[A-Z])/.exec(rest);
      if (!m) syn();
      out.push('^(', ...m[1], ')'); i += m[0].length; continue;
    }
    if (rest[0] !== ' ') out.push(rest[0]);
    i++;
  }
  return out;
}
