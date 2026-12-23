// The maths behind the Graph page: typed text to a function, and the points worth naming on it.
import { evaluate, lex, num, parse, real } from './eval.js';
import { CalcError, flt } from './num.js';

const TRIG = /sin|cos|tan/;
export const usesAngle = text => TRIG.test(text);
// Returns null for an empty line, otherwise a function of x that gives NaN where it is undefined. Throws if it cannot be read.
export function curve(text, angle = 'R') {
  const s = text.trim().replace(/^(y|[fgh]\s*\(\s*x\s*\))\s*=/i, '').trim(); if (!s) return null;
  const row = lex(s.replace(/[−–]/g, '-').replace(/\*\*/g, '^').replace(/\ba(?:rc)?(sin|cos|tan)\b/gi, '$1⁻¹').replace(/\babs\b/gi, 'Abs').replace(/\bexp\s*\(/gi, 'e^(')
    .replace(/\b(sin|cos|tan|ln|log|sqrt)\s*x(?![a-z(])/gi, (_, f) => `${f.toLowerCase()}(X)`).replace(/\^\s*(-?)\s*x/gi, '^($1X)').replace(/\s+/g, '')).map(t => (t === 'x' ? 'X' : t));
  if (row.some(t => /^[A-Z]$/.test(t) && t !== 'X') || row.includes('=') || row.includes('→')) throw new CalcError('Syntax');
  const tree = parse(row), vars = { X: num(flt(0)) }, env = { vars, mats: {}, funcs: {}, angle, cplx: false, round: f => f };
  const f = x => { vars.X = num(flt(x)); try { const y = real(evaluate(tree, env)).f; return Number.isFinite(y) ? y : NaN; } catch (e) { if (e instanceof CalcError && e.message !== 'Syntax') return NaN; throw e; } };
  f(0.7); return f;
}

// A calculator line as text the Graph page can show and edit. Memories become their values. Null if it has no plain form.
export function plain(row, vars = {}) {
  const value = v => { if (!v || v.t !== 'n') return '0'; const [m, e] = String(v.r.f).split('e'); return e ? `(${m}*10^(${Number(e)}))` : v.r.f < 0 ? `(${m})` : m; };
  const go = r => r.map(t => {
    if (typeof t === 'string') return t === 'X' ? 'x' : t === 'neg' ? '-' : /^[A-Z]$|^Ans$|^PreAns$/.test(t) ? value(vars[t]) : t === '×' ? '*' : t === '÷' ? '/' : t;
    const a = t.s.map(go);
    switch (t.k) {
      case 'frac': return `((${a[0]})/(${a[1]}))`; case 'mixed': return `(${a[0]}+(${a[1]})/(${a[2]}))`; case 'sqrt': return `√(${a[0]})`; case 'cbrt': return `³√(${a[0]})`;
      case 'pow': return `^(${a[0]})`; case 'abs': return `Abs(${a[0]})`; case 'logb': return `(ln(${a[1]})/ln(${a[0]}))`; case 'nroot': return `((${a[1]})^(1/(${a[0]})))`; default: throw new Error('no plain form');
    }
  }).join('');
  try { return go(row).replace(/\((\d+|x)\)/g, (m, v, i, s) => (/[A-Za-z√⁻¹]$/.test(s.slice(0, i)) ? m : v)); } catch { return null; }
}

// ---- points ----
const settle = (v, span) => { const p = 10 ** (Math.floor(Math.log10(span)) - 6), r = Math.round(v / p) * p; return Math.abs(r) < p / 2 ? 0 : Number(r.toPrecision(12)); };
function crossings(f, a, b, n) { // where f changes sign without jumping
  const out = [], h = (b - a) / n; let x0 = a, y0 = f(a);
  for (let i = 1; i <= n; i++) {
    const x1 = a + i * h, y1 = f(x1);
    if (y1 === 0) out.push(x1);
    else if (y0 * y1 < 0) {
      let l = x0, r = x1, yl = y0; for (let k = 0; k < 60; k++) { const m = (l + r) / 2, ym = f(m); if (ym === 0) { l = r = m; break; } if (yl * ym < 0) r = m; else { l = m; yl = ym; } }
      const m = (l + r) / 2, y = Math.abs(f(m)); if (y <= 1e-6 * Math.max(Math.abs(y0), Math.abs(y1), 1e-9)) out.push(m);
    }
    x0 = x1; y0 = y1;
  }
  return out;
}
function turns(f, a, b, n) { // highest and lowest points between neighbours
  const out = [], h = (b - a) / n, y = Array.from({ length: n + 1 }, (_, i) => f(a + i * h));
  for (let i = 1; i < n; i++) {
    const up = y[i] >= y[i - 1] && y[i] > y[i + 1], down = y[i] <= y[i - 1] && y[i] < y[i + 1]; if (!up && !down) continue;
    const s = up ? 1 : -1, g = (Math.sqrt(5) - 1) / 2; let l = a + (i - 1) * h, r = a + (i + 1) * h;
    for (let k = 0; k < 60; k++) { const p = r - g * (r - l), q = l + g * (r - l); if (s * f(p) > s * f(q)) r = q; else l = p; }
    const x = (l + r) / 2, v = f(x), rise = Math.max(Math.abs(v - y[i - 1]), Math.abs(v - y[i + 1])), d = h / 100;
    if (rise > 1e-11 * Math.max(1, Math.abs(v)) && Math.abs(f(x + d) - v) <= 0.03 * rise && Math.abs(f(x - d) - v) <= 0.03 * rise) out.push([x, v, up ? 'Highest nearby' : 'Lowest nearby']);
  }
  return out;
}
// list: functions or null, by line. Returns [{ x, y, what, line }] for the part from a to b.
export function points(list, a, b, n = 480) {
  const span = b - a, out = [], from = a - span * 1.23e-4, to = b + span * 0.77e-4; // off the grid, so a root on a round number is not a sample
  const add = (x, y, what, line) => { const p = { x: settle(x, span), y: settle(y, Math.max(span, Math.abs(y))), what, line }; if (p.x >= a && p.x <= b && !out.some(q => q.line === line && q.what === what && Math.abs(q.x - p.x) < span * 1e-5)) out.push(p); };
  list.forEach((f, i) => {
    if (!f) return;
    if (a <= 0 && b >= 0 && Number.isFinite(f(0))) add(0, f(0), 'Crosses the y-axis', i);
    crossings(f, from, to, n).forEach(x => add(x, 0, 'Crosses the x-axis', i));
    turns(f, from, to, n).forEach(([x, y, what]) => { add(x, y, what, i); if (Math.abs(y) < 1e-9) add(x, 0, 'Touches the x-axis', i); });
    list.forEach((g, j) => { if (g && j > i) crossings(x => f(x) - g(x), from, to, n).forEach(x => add(x, f(x), `Meets line ${j + 1}`, i)); });
  });
  return out;
}
export const ticks = (a, b, room) => { const raw = (b - a) / Math.max(2, room), p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find(k => k * p >= raw) * p, out = []; for (let i = Math.ceil(a / step); i * step <= b; i++) out.push(Number((i * step).toPrecision(10))); return out; };
export const short = v => { if (!Number.isFinite(v)) return 'undefined'; const a = Math.abs(v); return (a && (a >= 1e7 || a < 1e-4) ? v.toExponential(3).replace(/\.?0+e/, 'e').replace('e+', 'e') : String(Number(v.toPrecision(7)))).replace('-', '−'); };
