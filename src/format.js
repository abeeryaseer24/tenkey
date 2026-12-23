// Turns values into display rows (the same tokens and templates the editor uses).
import * as N from './num.js';
import { cabs, carg, isReal } from './eval.js';

const chars = s => [...s].map(c => (c === '-' ? 'neg' : c));
const node = (k, ...s) => ({ k, s });

// {m: mantissa text, e: exponent or null}
export function decimalParts(f, set = { mode: 'norm', n: 1 }) {
  if (f === 0) return { m: set.mode === 'fix' ? (0).toFixed(set.n) : set.mode === 'sci' ? (0).toFixed((set.n || 10) - 1) : '0', e: set.mode === 'sci' ? 0 : null };
  const v = Number(f.toPrecision(15)), a = Math.abs(v);
  const sci = d => { const [m, e] = v.toExponential(d).split('e'); return { m, e: Number(e) }; };
  const trim = m => (m.includes('.') ? m.replace(/\.?0+$/, '') : m);
  if (set.mode === 'sci') return sci((set.n || 10) - 1);
  if (set.mode === 'fix') return a < 1e10 ? { m: v.toFixed(set.n), e: null } : sci(9);
  const s = sci(9);
  const low = set.n === 2 ? -9 : -2;
  if (s.e >= 10 || s.e < low) return { m: trim(s.m), e: s.e };
  return { m: trim(Number(v.toPrecision(10)).toFixed(Math.max(0, Math.min(20, 9 - s.e)))), e: null };
}
export const roundTo = (f, set) => { const p = decimalParts(f, set); return Number(p.e === null ? p.m : `${p.m}e${p.e}`); };
export const decimalText = (f, set) => { const p = decimalParts(f, set); return p.e === null ? p.m : `${p.m}×10^${p.e}`; };

const decRow = (f, set) => {
  const p = decimalParts(f, set);
  return p.e === null ? chars(p.m) : [...chars(p.m), '×', '1', '0', node('pow', chars(String(p.e)))];
};
export function engRow(f, shift = 0) {
  if (f === 0) return ['0'];
  const e = Math.floor(Math.log10(Math.abs(Number(f.toPrecision(10)))) / 3) * 3 + shift * 3;
  const m = decimalParts(Number((f / 10 ** e).toPrecision(12)), { mode: 'norm', n: 2 });
  return [...chars(m.m), '×', '1', '0', node('pow', chars(String(e)))];
}
export function dmsRow(f) {
  let s = Math.round(Math.abs(f) * 360000) / 100;
  if (s >= 3600e7) return null;
  const d = Math.floor(s / 3600); s -= d * 3600;
  const m = Math.floor(s / 60 + 1e-9); s = Math.max(0, Math.round((s - m * 60) * 100) / 100);
  return [...chars(`${f < 0 ? '-' : ''}${d}`), '°', ...chars(String(m)), '′', ...chars(String(s)), '″'];
}
export function primeRow(f) {
  if (!Number.isInteger(f) || f < 2 || f >= 1e10) return null;
  const out = []; let n = f;
  for (let p = 2; p * p <= n && p < 1000; p++) {
    let k = 0; while (n % p === 0) { n /= p; k++; }
    if (k) { if (out.length) out.push('×'); out.push(...String(p)); if (k > 1) out.push(node('pow', [...String(k)])); }
  }
  if (n > 1) { if (out.length) out.push('×'); out.push(...(n > 1018081 ? ['(', ...String(n), ')'] : String(n))); }
  return out;
}

const abs = n => (n < 0n ? -n : n);
const len = (...v) => v.reduce((s, x) => s + String(abs(x)).length, 0);
const fracRow = (n, d, mixed) => {
  const sg = n < 0n ? ['neg'] : [], a = abs(n);
  if (d === 1n) return [...sg, ...String(a)];
  if (mixed && a > d) return [...sg, node('mixed', [...String(a / d)], [...String(a % d)], [...String(d)])];
  return [...sg, node('frac', [...String(a)], [...String(d)])];
};
// Exact row, or null when the result does not fit the calculator's limits.
export function exactRow(a, mixed) {
  let x = a.x;
  if (!x) { const g = N.guessRational(a.f); if (!g) return null; x = g.n ? [{ q: g, r: 1n, p: 0 }] : []; }
  if (!x.length) return ['0'];
  if (x.length === 1 && x[0].r === 1n) {
    const { n, d } = x[0].q, p = x[0].p;
    if (d === 1n && p === 0) return len(n) <= 10 ? chars(String(n)) : null;
    if (len(n, d) + 1 > 10) return null;
    if (p === 0) return fracRow(n, d, mixed);
    if (p !== 1 || len(n) > 6) return null;
    const c = fracRow(n, d, mixed);
    if (d === 1n && abs(n) === 1n) c.pop();
    return [...c, 'π'];
  }
  if (x.length > 2 || x.some(t => t.p !== 0)) return null;
  const den = x.reduce((m, t) => (m / N.bgcd(m, t.q.d)) * t.q.d, 1n);
  if (den > 99n) return null;
  const terms = x.map(t => ({ c: t.q.n * (den / t.q.d), r: t.r })).sort((p, q) => (p.c < 0n) - (q.c < 0n) || Number(q.r - p.r));
  if (terms.some(t => abs(t.c) > 99n || t.r > 999n)) return null;
  const top = [];
  terms.forEach((t, i) => {
    if (t.c < 0n) top.push(i ? '-' : 'neg'); else if (i) top.push('+');
    if (t.r === 1n || abs(t.c) !== 1n) top.push(...String(abs(t.c)));
    if (t.r !== 1n) top.push(node('sqrt', [...String(t.r)]));
  });
  if (den === 1n) return top;
  if (terms.length === 1 && top[0] === 'neg') return ['neg', node('frac', top.slice(1), [...String(den)])];
  return [node('frac', top, [...String(den)])];
}

// how: 'std' | 'dec' | 'mixed'
export function numRow(a, set, how = 'std') {
  if (how !== 'dec') { const r = exactRow(a, how === 'mixed'); if (r) return r; }
  return decRow(a.f, set);
}
const scalarRow = (v, set, how, env) => {
  if (isReal(v)) return numRow(v.r, set, how);
  if (env && env.polar) return [...numRow(cabs(v), set, how), '∠', ...numRow(carg(v, env.angle), set, how)];
  const im = numRow(N.abs(v.i), set, how);
  if (im.length === 1 && im[0] === '1') im.pop();
  const re = v.r.f === 0 ? [] : numRow(v.r, set, how);
  return [...re, ...(v.i.f < 0 ? [re.length ? '-' : 'neg'] : re.length ? ['+'] : []), ...im, 'i'];
};
export function valueRow(v, set, how, env) {
  if (v.t === 'pair') return v.names.flatMap((n, i) => [...(i ? [',', ' '] : []), ...n, ...(n ? ['='] : []), ...scalarRow(v.v[i], set, how, env)]);
  return scalarRow(v, set, how, env);
}
export const rowText = row => row.map(t => (typeof t === 'string' ? (t === 'neg' ? '-' : t)
  : t.k === 'frac' ? `(${rowText(t.s[0])})/(${rowText(t.s[1])})` : t.k === 'pow' ? `^${rowText(t.s[0])}`
    : t.k === 'sqrt' ? `√${rowText(t.s[0])}` : t.k === 'mixed' ? t.s.map(rowText).join('_') : `${t.k}(${t.s.map(rowText).join(',')})`)).join('');
