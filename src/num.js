// Numbers carry a float and, while it stays manageable, an exact form:
// a sum of rational * sqrt(n) * pi^k terms. That is what lets the display
// answer in fractions, surds and multiples of pi.

export class CalcError extends Error {
  constructor(kind, pos) { super(kind + ' ERROR'); this.kind = kind; this.pos = pos; }
}
export const mathErr = () => { throw new CalcError('Math'); };
export const argErr = () => { throw new CalcError('Argument'); };
export const dimErr = () => { throw new CalcError('Dimension'); };

const LIMIT = 10n ** 30n;
const babs = a => (a < 0n ? -a : a);
export const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; };

const q = (n, d = 1n) => {
  if (d < 0n) { n = -n; d = -d; }
  const g = bgcd(n, d) || 1n;
  return { n: n / g, d: d / g };
};
const qadd = (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const qmul = (a, b) => q(a.n * b.n, a.d * b.d);

// Exact form: array of {q, r, p} meaning q * sqrt(r) * pi^p, r squarefree.
const tidy = terms => {
  const out = [];
  for (const t of terms) {
    const m = out.find(o => o.r === t.r && o.p === t.p);
    if (m) m.q = qadd(m.q, t.q); else out.push({ ...t });
  }
  const res = out.filter(t => t.q.n !== 0n);
  if (res.length > 4) return null;
  for (const t of res) if (babs(t.q.n) > LIMIT || t.q.d > LIMIT || t.r > 1000000n || Math.abs(t.p) > 4) return null;
  return res;
};
const xrat = (n, d = 1n) => (n === 0n ? [] : [{ q: q(n, d), r: 1n, p: 0 }]);
const xadd = (a, b) => tidy([...a, ...b]);
const xneg = a => a.map(t => ({ ...t, q: { n: -t.q.n, d: t.q.d } }));
const tmul = (a, b) => {
  const g = bgcd(a.r, b.r);
  return { q: qmul(qmul(a.q, b.q), q(g)), r: (a.r / g) * (b.r / g), p: a.p + b.p };
};
const xmul = (a, b) => tidy(a.flatMap(s => b.map(t => tmul(s, t))));
const xinv = a => {
  if (a.length === 1) {
    const t = a[0];
    return tidy([{ q: q(t.q.d, t.q.n * t.r), r: t.r, p: -t.p }]);
  }
  if (a.length === 2 && a[0].p === a[1].p) {
    const conj = [a[0], xneg([a[1]])[0]];
    const den = xmul(a, conj);
    if (!den || den.length !== 1) return null;
    const di = xinv(den);
    return di && xmul(conj, di);
  }
  return null;
};
// n = s^2 * r
const squarePart = n => {
  if (n > 1000000000000n) {
    const s = BigInt(Math.round(Math.sqrt(Number(n))));
    return s * s === n ? [s, 1n] : null;
  }
  let m = Number(n), s = 1;
  for (let i = 2; i * i <= m; i++) while (m % (i * i) === 0) { m /= i * i; s *= i; }
  return [BigInt(s), BigInt(m)];
};
const xsqrt = a => {
  if (!a.length) return [];
  if (a.length > 1 || a[0].r !== 1n || a[0].p !== 0 || a[0].q.n < 0n) return null;
  const sp = squarePart(a[0].q.n * a[0].q.d);
  return sp && tidy([{ q: q(sp[0], a[0].q.d), r: sp[1], p: 0 }]);
};
const xeq = (a, b) => { const d = xadd(a, xneg(b)); return !!d && d.length === 0; };
const xfloat = a => {
  let s = 0;
  for (const t of a) s += (Number(t.q.n) / Number(t.q.d)) * Math.sqrt(Number(t.r)) * Math.PI ** t.p;
  return s;
};

// ---- real numbers ----
export const flt = f => {
  if (!Number.isFinite(f) || Math.abs(f) >= 1e100) mathErr();
  if (Math.abs(f) < 1e-99) return ZERO;
  return { f, x: Number.isInteger(f) && Math.abs(f) < 1e15 ? xrat(BigInt(f)) : null };
};
const ex = (x, f) => (x ? { f: xfloat(x), x } : flt(f));
export const ZERO = { f: 0, x: [] };
export const int = n => ({ f: Number(n), x: xrat(BigInt(n)) });
export const ONE = int(1);
export const rat = (n, d) => ex(xrat(BigInt(n), BigInt(d)));
export const PI = { f: Math.PI, x: [{ q: q(1n), r: 1n, p: 1 }] };
export const E = { f: Math.E, x: null };

export const fromDecimal = s => {
  const m = /^(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i.exec(s);
  const digits = (m[1] + m[2]) || '0';
  const exp = Number(m[3] || 0) - m[2].length;
  if (Math.abs(exp) > 99) return flt(Number(s));
  const n = BigInt(digits);
  const x = tidy(exp >= 0 ? xrat(n * 10n ** BigInt(exp)) : xrat(n, 10n ** BigInt(-exp)));
  return x ? { f: Number(s), x } : flt(Number(s));
};

export const asRational = a => {
  if (!a.x) return null;
  if (!a.x.length) return { n: 0n, d: 1n };
  return a.x.length === 1 && a.x[0].r === 1n && a.x[0].p === 0 ? a.x[0].q : null;
};
export const asInt = a => {
  const r = asRational(a);
  if (r) return r.d === 1n ? Number(r.n) : null;
  return Number.isInteger(a.f) ? a.f : null;
};
export const isZero = a => a.f === 0;

export const add = (a, b) => {
  const f = a.f + b.f;
  if (a.x && b.x) { const x = xadd(a.x, b.x); if (x) return ex(x); }
  return Math.abs(f) < 1e-14 * Math.max(Math.abs(a.f), Math.abs(b.f)) ? ZERO : flt(f);
};
export const neg = a => ({ f: a.f === 0 ? 0 : -a.f, x: a.x && xneg(a.x) });
export const sub = (a, b) => add(a, neg(b));
export const mul = (a, b) => {
  if (a.x && b.x) { const x = xmul(a.x, b.x); if (x) return ex(x); }
  return flt(a.f * b.f);
};
export const div = (a, b) => {
  if (b.f === 0) mathErr();
  if (a.x && b.x) { const i = xinv(b.x), x = i && xmul(a.x, i); if (x) return ex(x); }
  return flt(a.f / b.f);
};
export const sqrt = a => {
  if (a.f < 0) mathErr();
  const x = a.x && xsqrt(a.x);
  return x ? ex(x) : flt(Math.sqrt(a.f));
};
export const abs = a => (a.f < 0 ? neg(a) : a);
export const cmp = (a, b) => sub(a, b).f;

const powInt = (a, n) => {
  if (a.x && Math.abs(n) <= 400) {
    let r = xrat(1n), b = a.x, k = Math.abs(n);
    while (k && r && b) { if (k & 1) r = xmul(r, b); k >>= 1; if (k) b = xmul(b, b); }
    if (r && !k) { if (n < 0) r = xinv(r); if (r) return ex(r); }
  }
  return flt(a.f === Math.E && !a.x ? Math.exp(n) : a.f ** n);
};
export const root = (a, n) => {
  if (!Number.isInteger(n) || n === 0) mathErr();
  if (n < 0) return div(ONE, root(a, -n));
  if (n === 2) return sqrt(a);
  if (a.f < 0) { if (n % 2 === 0) mathErr(); return neg(root(neg(a), n)); }
  const r = asRational(a);
  if (r) {
    const k = [r.n, r.d].map(v => {
      const c = BigInt(Math.round(Number(v) ** (1 / n)));
      return c ** BigInt(n) === v ? c : null;
    });
    if (k[0] !== null && k[1] !== null) return rat(k[0], k[1]);
  }
  return flt(n === 3 ? Math.cbrt(a.f) : a.f ** (1 / n));
};
export const pow = (a, b) => {
  if (a.f === 0) { if (b.f <= 0) mathErr(); return ZERO; }
  const n = asInt(b);
  if (n !== null) return powInt(a, n);
  const r = asRational(b);
  if (r && r.d <= 99n) {
    if (a.f < 0 && r.d % 2n === 0n) mathErr();
    if (r.d <= 9n || a.f < 0) return powInt(root(a, Number(r.d)), Number(r.n));
  }
  if (a.f < 0) mathErr();
  return flt(a.f === Math.E && !a.x ? Math.exp(b.f) : a.f ** b.f);
};

// ---- trigonometry ----
const S2 = sqrt(int(2)), S3 = sqrt(int(3)), S6 = sqrt(int(6));
const SINES = [ZERO, div(sub(S6, S2), int(4)), rat(1, 2), div(S2, int(2)), div(S3, int(2)), div(add(S6, S2), int(4)), ONE];
const sin15 = k => { // k in units of 15 degrees
  k = ((k % 24) + 24) % 24;
  if (k >= 12) return neg(sin15(k - 12));
  return SINES[k > 6 ? 12 - k : k];
};
const FULL = { D: 360, R: 2 * Math.PI, G: 400 };
const toDegExact = (a, u) => {
  if (!a.x) return null;
  if (u === 'D') return asRational(a);
  if (u === 'G') return asRational(mul(a, rat(9, 10)));
  return asRational(mul(div(a, PI), int(180)));
};
const steps15 = (a, u) => {
  const d = toDegExact(a, u);
  return d && d.d === 1n && d.n % 15n === 0n ? Number((d.n / 15n) % 24n) : null;
};
const rads = (a, u) => (u === 'R' ? a.f : ((a.f % FULL[u]) / FULL[u]) * 2 * Math.PI);
const fromRads = (f, u) => flt((f / (2 * Math.PI)) * FULL[u]);
export const fromSteps = (k, u) => (u === 'D' ? int(k * 15) : u === 'G' ? rat(k * 50, 3) : mul(rat(k, 12), PI));

export const sin = (a, u) => { const k = steps15(a, u); return k !== null ? sin15(k) : flt(Math.sin(rads(a, u))); };
export const cos = (a, u) => { const k = steps15(a, u); return k !== null ? sin15(k + 6) : flt(Math.cos(rads(a, u))); };
export const tan = (a, u) => {
  const k = steps15(a, u);
  if (k !== null) return div(sin15(k), sin15(k + 6));
  return flt(Math.tan(rads(a, u)));
};
export const asin = (a, u) => {
  if (Math.abs(a.f) > 1) mathErr();
  if (a.x) for (let k = -6; k <= 6; k++) if (xeq(a.x, sin15(k).x)) return fromSteps(k, u);
  return fromRads(Math.asin(a.f), u);
};
export const acos = (a, u) => {
  if (Math.abs(a.f) > 1) mathErr();
  if (a.x) for (let k = 0; k <= 12; k++) if (xeq(a.x, sin15(k + 6).x)) return fromSteps(k, u);
  return fromRads(Math.acos(a.f), u);
};
export const atan = (a, u) => {
  if (a.x) for (let k = -5; k <= 5; k++) if (xeq(a.x, div(sin15(k), sin15(k + 6)).x)) return fromSteps(k, u);
  return fromRads(Math.atan(a.f), u);
};
export const atan2 = (y, x, u) => {
  if (x.f === 0 && y.f === 0) return ZERO;
  if (x.f === 0) return fromSteps(y.f > 0 ? 6 : -6, u);
  const t = atan(div(y, x), u);
  return x.f > 0 ? t : add(t, fromSteps(y.f >= 0 ? 12 : -12, u));
};
export const convAngle = (a, from, to) => (from === to ? a : mul(a, div(fromSteps(12, to), fromSteps(12, from))));

// ---- logs ----
export const ln = a => { if (a.f <= 0) mathErr(); return a.f === 1 ? ZERO : flt(Math.log(a.f)); };
export const exp = a => pow(E, a);
export const log10 = a => {
  if (a.f <= 0) mathErr();
  const k = Math.round(Math.log10(a.f));
  return Number(`1e${k}`) === a.f ? int(k) : flt(Math.log10(a.f));
};
export const logb = (b, a) => {
  if (a.f <= 0 || b.f <= 0 || b.f === 1) mathErr();
  const v = Math.log(a.f) / Math.log(b.f), k = Math.round(v);
  return Math.abs(v - k) < 1e-12 && Math.abs(b.f ** k / a.f - 1) < 1e-13 ? int(k) : flt(v);
};

export const fact = a => {
  const n = asInt(a);
  if (n === null || n < 0 || n > 69) mathErr();
  let r = 1n;
  for (let i = 2n; i <= BigInt(n); i++) r *= i;
  return r < LIMIT ? int(r) : flt(Number(r));
};
export const perm = (a, b, divide) => {
  const n = asInt(a), r = asInt(b);
  if (n === null || r === null || r < 0 || r > n || n >= 1e10) mathErr();
  const k = divide ? Math.min(r, n - r) : r;
  if (k > 5000) mathErr();
  let v = 1n;
  for (let i = 0n; i < BigInt(k); i++) { v *= BigInt(n) - i; if (divide) v /= i + 1n; if (v > 10n ** 101n) mathErr(); }
  return v < LIMIT ? int(v) : flt(Number(v));
};

// Continued-fraction guess for results that only exist as floats.
export const guessRational = f => {
  const v = Math.abs(f);
  if (v === 0) return { n: 0n, d: 1n };
  if (v > 1e9 || v < 1e-6) return null;
  let x = v, [p0, q0, p1, q1] = [0, 1, 1, 0];
  for (let i = 0; i < 12; i++) {
    const a = Math.floor(x);
    [p0, q0, p1, q1] = [p1, q1, a * p1 + p0, a * q1 + q0];
    if (q1 > 9999) return null;
    if (Math.abs(p1 / q1 - v) <= 2e-13 * v) return { n: BigInt(f < 0 ? -p1 : p1), d: BigInt(q1) };
    x = 1 / (x - a);
    if (!Number.isFinite(x)) return null;
  }
  return null;
};

// Decimal literal to exact, sign included.
export const fromSigned = f => (f < 0 ? neg(fromDecimal(String(-f))) : fromDecimal(String(f)));
