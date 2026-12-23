// Equation, inequality, statistics and distribution maths.
import * as N from './num.js';
import { num, isReal, phi } from './eval.js';
const { CalcError, int, ZERO } = N;

export function simul(rows) { // rows: n x (n+1) of real numbers
  const n = rows.length, a = rows.map(r => r.slice());
  for (let c = 0; c < n; c++) {
    const p = a.slice(c).reduce((m, r, i) => (Math.abs(r[c].f) > Math.abs(a[m][c].f) ? c + i : m), c);
    if (a[p][c].f === 0) {
      const bad = a.some(r => r.slice(0, n).every(x => x.f === 0) && r[n].f !== 0);
      return bad || c < n - 1 ? { none: inconsistent(a, n), many: !inconsistent(a, n) } : { many: a[c][n].f === 0, none: a[c][n].f !== 0 };
    }
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < n; r++) if (r !== c && a[r][c].f !== 0) {
      const k = N.div(a[r][c], a[c][c]);
      for (let j = c; j <= n; j++) a[r][j] = N.sub(a[r][j], N.mul(k, a[c][j]));
    }
  }
  return { x: a.map((r, i) => N.div(r[n], r[i])) };
}
function inconsistent(rows, n) { // rank test on a fresh elimination
  const a = rows.map(r => r.slice()); let row = 0;
  for (let c = 0; c < n && row < n; c++) {
    const p = a.findIndex((r, i) => i >= row && Math.abs(r[c].f) > 1e-12); if (p < 0) continue;
    [a[row], a[p]] = [a[p], a[row]];
    for (let r = row + 1; r < n; r++) { const k = N.div(a[r][c], a[row][c]); for (let j = c; j <= n; j++) a[r][j] = N.sub(a[r][j], N.mul(k, a[row][j])); }
    row++;
  }
  return a.slice(row).some(r => Math.abs(r[n].f) > 1e-12);
}

const evalPoly = (c, x) => c.reduce((s, k) => N.add(N.mul(s, x), k), ZERO);
export function poly(c) { // real coefficients, highest first -> array of values
  if (c[0].f === 0) throw new CalcError('Math');
  if (c.length === 2) return [num(N.neg(N.div(c[1], c[0])))];
  if (c.length === 3) {
    const [a, b, k] = c, d = N.sub(N.mul(b, b), N.mul(int(4), N.mul(a, k))), a2 = N.mul(int(2), a), m = N.div(N.neg(b), a2);
    if (d.f === 0) return [num(m)];
    const s = N.div(N.sqrt(N.abs(d)), N.abs(a2));
    return d.f > 0 ? [num(N.add(m, s)), num(N.sub(m, s))] : [num(m, s), num(m, N.neg(s))];
  }
  const roots = numericRoots(c.map(x => x.f));
  for (const [re, im] of roots) {
    if (Math.abs(im) > 1e-3 * Math.max(1, Math.abs(re))) continue;
    for (const guess of [re, ...[7, 4, 3].map(k => Number(re.toPrecision(k)))]) {
      const g = N.guessRational(guess); if (!g || g.d > 1000n) continue;
      const x = N.rat(g.n, g.d), v = evalPoly(c, x);
      if (v.x ? v.f === 0 : Math.abs(v.f) < 1e-12) {
        const q = [c[0]]; for (let i = 1; i < c.length - 1; i++) q.push(N.add(c[i], N.mul(q[i - 1], x)));
        const rest = poly(q);
        return sortRoots(rest.some(r => isReal(r) && Math.abs(r.r.f - x.f) < 1e-11 * Math.max(1, Math.abs(x.f))) ? rest : [num(x), ...rest]);
      }
    }
  }
  return sortRoots(roots.map(([re, im]) => num(N.flt(tidy(re)), N.flt(Math.abs(im) < 1e-9 * Math.max(1, Math.abs(re)) ? 0 : tidy(im)))));
}
const tidy = f => (Math.abs(f) < 1e-13 ? 0 : Number(f.toPrecision(13)));
const sortRoots = r => [...r.filter(isReal).sort((a, b) => b.r.f - a.r.f), ...r.filter(x => !isReal(x)).sort((a, b) => b.r.f - a.r.f || b.i.f - a.i.f)];
function numericRoots(c) { // Durand-Kerner
  const a = c.map(x => x / c[0]), n = a.length - 1, R = 1 + Math.max(...a.slice(1).map(Math.abs));
  let z = [...Array(n)].map((_, k) => [R * 0.7 * Math.cos(2 * Math.PI * k / n + 0.4), R * 0.7 * Math.sin(2 * Math.PI * k / n + 0.4)]);
  const mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  for (let it = 0; it < 500; it++) {
    let move = 0;
    z = z.map((x, i) => {
      let p = [1, 0]; for (let k = 1; k <= n; k++) { p = mul(p, x); p = [p[0] + a[k], p[1]]; }
      let q = [1, 0]; z.forEach((y, j) => { if (j !== i) q = mul(q, [x[0] - y[0], x[1] - y[1]]); });
      const m = q[0] ** 2 + q[1] ** 2 || 1e-300, d = [(p[0] * q[0] + p[1] * q[1]) / m, (p[1] * q[0] - p[0] * q[1]) / m];
      move = Math.max(move, Math.hypot(...d)); return [x[0] - d[0], x[1] - d[1]];
    });
    if (move < 1e-15 * R) break;
  }
  return z;
}

// Solution set as [lo, hi] pairs; null stands for infinity.
export function inequality(c, type) {
  const strict = type === '>' || type === '<', want = type === '>' || type === '≥' ? 1 : -1;
  const roots = poly(c).filter(isReal).map(v => v.r).sort((a, b) => a.f - b.f), f = x => c.reduce((s, k) => s * x + k.f, 0);
  const pts = [null, ...roots, null], out = [];
  const holds = i => {
    const [lo, hi] = [pts[i], pts[i + 1]];
    return want * f(!lo && !hi ? 0 : !lo ? hi.f - 1 : !hi ? lo.f + 1 : (lo.f + hi.f) / 2) > 0;
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const last = out[out.length - 1];
    if (holds(i)) { if (!strict && last && last[1] === pts[i]) last[1] = pts[i + 1]; else out.push([pts[i], pts[i + 1]]); }
    // a root between two failing intervals satisfies the closed form on its own
    else if (!strict && pts[i + 1] && !holds(i + 1)) out.push([pts[i + 1], pts[i + 1]]);
  }
  return out;
}

export function newton(f, x0) { // f returns L-R
  let x = x0, fx;
  const ok = v => Number.isFinite(v), at = v => { try { return f(v); } catch { return NaN; } };
  for (const start of [x0, x0 + 1, x0 - 1, x0 + 10, x0 - 10, 0.5, 100]) {
    x = start; fx = at(x);
    for (let i = 0; i < 120 && ok(fx); i++) {
      if (fx === 0) return { x, lr: 0 };
      const h = Math.max(1e-6, Math.abs(x) * 1e-6), d = (at(x + h) - at(x - h)) / (2 * h);
      if (!ok(d) || d === 0) break;
      let step = fx / d, nx = x - step, nf = at(nx), k = 0;
      while ((!ok(nf) || Math.abs(nf) > Math.abs(fx)) && k++ < 40) { step /= 2; nx = x - step; nf = at(nx); }
      if (!ok(nf)) break;
      const done = Math.abs(nx - x) <= 1e-14 * Math.max(1, Math.abs(nx)) || nf === 0;
      if (Math.abs(nf) > Math.abs(fx)) { nx = x; nf = fx; }
      x = nx; fx = nf;
      if (done || k >= 40) {
        const r = Number(x.toPrecision(11)), fr = at(r);
        if (ok(fr) && Math.abs(fr) <= Math.abs(fx) + 1e-12) { x = r; fx = fr; }
        if (Math.abs(fx) < 1e-7) return { x, lr: Math.abs(fx) < 1e-13 ? 0 : fx };
        break;
      }
    }
  }
  throw new CalcError("Can't Solve");
}

// ---- statistics ----
export const REG = ['1-VAR', 'A+BX', '_+CX²', 'ln X', 'e^X', 'A•B^X', 'A•X^B', '1/X'];
export function stats(rows, type) { // rows: [x, y, freq]
  const d = rows.filter(r => r[0] !== null && (r[2] ?? 1) > 0), one = type === 0;
  const S = f => d.reduce((s, r) => s + f(r[0], r[1] ?? 0) * (r[2] ?? 1), 0), n = S(() => 1);
  if (!n) throw new CalcError('Math');
  const sx = S(x => x), sy = S((x, y) => y), sxx = S(x => x * x), syy = S((x, y) => y * y), sxy = S((x, y) => x * y);
  const mx = sx / n, my = sy / n, dx = S(x => (x - mx) ** 2), dy = S((x, y) => (y - my) ** 2);
  const need = v => { if (!Number.isFinite(v)) throw new CalcError('Math'); return v; };
  const col = i => d.flatMap(r => Array(Math.min(1000, Math.round(r[2] ?? 1))).fill(r[i] ?? 0)).sort((a, b) => a - b);
  const xs = col(0), med = a => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);
  const half = Math.floor(xs.length / 2);
  let reg = null;
  const fit = () => {
    if (reg) return reg;
    if (type === 2) {
      const r = simul([[n, sx, sxx, sy], [sx, sxx, S(x => x ** 3), sxy], [sxx, S(x => x ** 3), S(x => x ** 4), S((x, y) => x * x * y)]].map(q => q.map(v => N.flt(v))));
      if (!r.x) throw new CalcError('Math');
      return (reg = { a: r.x[0].f, b: r.x[1].f, c: r.x[2].f });
    }
    const [fxn, fyn] = { 3: [Math.log, y => y], 4: [x => x, Math.log], 5: [x => x, Math.log], 6: [Math.log, Math.log], 7: [x => 1 / x, y => y] }[type] || [x => x, y => y];
    const u = d.map(r => [need(fxn(r[0])), need(fyn(r[1] ?? 0)), r[2] ?? 1]), T = f => u.reduce((s, r) => s + f(r[0], r[1]) * r[2], 0);
    const mu = T(x => x) / n, mv = T((x, y) => y) / n, uu = T(x => (x - mu) ** 2), vv = T((x, y) => (y - mv) ** 2), uv = T((x, y) => (x - mu) * (y - mv));
    const b = need(uv / uu), a = mv - b * mu;
    reg = { a: type >= 4 && type <= 6 ? Math.exp(a) : a, b: type === 5 ? Math.exp(b) : b, r: uv / Math.sqrt(uu * vv) };
    return reg;
  };
  const get = (k, v) => {
    const simple = { n, 'x̄': mx, 'ȳ': my, Σx: sx, 'Σx²': sxx, Σy: sy, 'Σy²': syy, Σxy: sxy, σx: Math.sqrt(dx / n), σy: Math.sqrt(dy / n), minX: xs[0], maxX: xs[xs.length - 1], Med: med(xs) };
    if (k in simple) return simple[k];
    if (k === 'sx') return need(Math.sqrt(dx / (n - 1)));
    if (k === 'sy') return need(Math.sqrt(dy / (n - 1)));
    if (k === 'Q₁') return half ? med(xs.slice(0, half)) : xs[0];
    if (k === 'Q₃') return half ? med(xs.slice(xs.length - half)) : xs[0];
    if (k === 'minY') return col(1)[0];
    if (k === 'maxY') return col(1).pop();
    if (one) throw new CalcError('Syntax');
    const { a, b, c, r } = fit();
    if (k === 'ra') return a; if (k === 'rb') return b; if (k === 'rc') return c ?? 0; if (k === 'rr') return need(r ?? NaN);
    if (k === 'ŷ') return need([, a + b * v, a + b * v + c * v * v, a + b * Math.log(v), a * Math.exp(b * v), a * b ** v, a * v ** b, a + b / v][type]);
    if (type === 2) { const q = Math.sqrt(b * b - 4 * c * (a - v)); return need((-b + (k === 'x̂₂' ? -q : q)) / (2 * c)); }
    return need([, (v - a) / b, , Math.exp((v - a) / b), Math.log(v / a) / b, Math.log(v / a) / Math.log(b), (v / a) ** (1 / b), b / (v - a)][type]);
  };
  return get;
}

// ---- distributions ----
const lfact = n => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; };
const binom = (x, n, p) => (x < 0 || x > n ? 0 : p === 0 ? +(x === 0) : p === 1 ? +(x === n) : Math.exp(lfact(n) - lfact(x) - lfact(n - x) + x * Math.log(p) + (n - x) * Math.log(1 - p)));
const poisson = (x, l) => (x < 0 ? 0 : l === 0 ? +(x === 0) : Math.exp(x * Math.log(l) - l - lfact(x)));
const cum = (f, x) => { let s = 0; for (let i = 0; i <= x; i++) s += f(i); return Math.min(1, s); };
const bad = c => { if (c) throw new CalcError('Argument'); };
const isCount = x => Number.isInteger(x) && x >= 0 && x <= 100000;
export const invNorm = p => {
  bad(!(p > 0 && p < 1));
  let lo = -40, hi = 40;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (phi(m) < p) lo = m; else hi = m; }
  return Number(((lo + hi) / 2).toPrecision(12));
};
export const DIST = [
  ['Normal PD', ['x', 'σ', 'μ'], [0, 1, 0], ([x, s, m]) => { bad(s <= 0); return Math.exp(-(((x - m) / s) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI)); }],
  ['Normal CD', ['Lower', 'Upper', 'σ', 'μ'], [0, 0, 1, 0], ([a, b, s, m]) => { bad(s <= 0); return phi((b - m) / s) - phi((a - m) / s); }],
  ['Inverse Normal', ['Area', 'σ', 'μ'], [0.5, 1, 0], ([p, s, m]) => { bad(s <= 0); return m + s * invNorm(p); }],
  ['Binomial PD', ['x', 'N', 'p'], [0, 1, 0.5], ([x, n, p]) => { bad(!isCount(x) || !isCount(n) || p < 0 || p > 1); return binom(x, n, p); }],
  ['Binomial CD', ['x', 'N', 'p'], [0, 1, 0.5], ([x, n, p]) => { bad(!isCount(x) || !isCount(n) || p < 0 || p > 1); return cum(i => binom(i, n, p), Math.min(x, n)); }],
  ['Poisson PD', ['x', 'λ'], [0, 1], ([x, l]) => { bad(!isCount(x) || l < 0); return poisson(x, l); }],
  ['Poisson CD', ['x', 'λ'], [0, 1], ([x, l]) => { bad(!isCount(x) || l < 0); return cum(i => poisson(i, l), x); }],
];
