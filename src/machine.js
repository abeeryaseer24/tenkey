// The calculator proper: state, key dispatch and every screen.
import * as N from './num.js';
import { parse, evaluate, evalBase, baseString, lex, num, mat, vct, real, isReal } from './eval.js';
import * as F from './format.js';
import { LCD, FONTS, textW, split } from './lcd.js';
import { layout, makeShow } from './mathview.js';
import { Editor, clone } from './editor.js';
import { simul, poly, inequality, newton, stats, REG, DIST } from './solve.js';
import { CONSTANTS, CONVERSIONS, FORMULAS } from './tables.js';
import { run, compile } from './program.js';
const { CalcError } = N;

const hi = m => m.face.lcd.rows === 63, isEx = m => m.face.id === 'ex'; // dot-matrix size; numbered-menu model
const val = x => num(typeof x === 'number' ? N.fromSigned(x) : x);
const chars = s => [...String(s)].map(c => (c === '-' ? 'neg' : c));
const OPS = new Set(['+', '-', '×', '÷', '²', '³', '⁻¹', '!', '%', 'nPr', 'nCr', '∠', '→', '÷R', '•', 'and', 'or', 'xor', 'xnor', '=', '<', '>', '▸t']);
const continues = a => (a.startsWith('i:') ? OPS.has(a.slice(2)) || /^i:(c\d\d|s:.)$/.test(a) : ['sq', 'xp', 't:pow', 'e10'].includes(a));

// Applies a typing key to an editor. Returns false when the key is not a typing key.
export function typeInto(ed, a, base) {
  if (a.startsWith('i:')) {
    const t = a.slice(2);
    if (base === 16 && /^[A-F]$/.test(t)) ed.put(`h${t}`);
    else if (t === ' ') return true;
    else ed.put(t);
    return true;
  }
  if (a.startsWith('t:')) { ed.template(a.slice(2)); return true; }
  switch (a) {
    case 'sq': ed.put('²'); return true;
    case 'xp': ed.template('pow'); return true;
    case 'lg': ed.put('log('); return true;
    case 'nl': ed.put('ln('); return true;
    case 'exp': ed.put('e'); ed.template('pow'); return true;
    case 'ten': ed.put('1', '0'); ed.template('pow'); return true;
    case 'e10': ed.put('×', '1', '0'); ed.template('pow'); return true;
    case 'dms': ed.put('°'); return true;
    case 'del': ed.del(); return true;
    case 'left': ed.left(); return true;
    case 'right': ed.right(); return true;
    case 'up': return ed.vertical(-1);
    case 'down': return ed.vertical(1);
    default: return false;
  }
}

// ---------- drawing helpers ----------
function drawEditor(l, m, ed, x, y, w, h, font, on = true) {
  const cur = { row: ed.row, i: ed.i, at: null }, b = layout(ed.root, font, m.show, on ? cur : null);
  if (on) { const t = new LCD(1, 1); b.draw(t, 0, b.a); } // dry run finds the cursor
  let sx = 0, sy = 0;
  if (on && cur.at) {
    if (cur.at[0] > w - 3) sx = cur.at[0] - w + 3;
    const H = b.a + b.d + 1;
    if (H > h) sy = Math.max(0, Math.min(H - h, cur.at[1] + cur.at[2] - h + 1));
  }
  l.clip = [x, y, x + w, y + h];
  cur.at = null;
  b.draw(l, x - sx, y + b.a - sy);
  if (on && cur.at && m.blink) l.rect(Math.max(x, cur.at[0]), cur.at[1], 1, cur.at[2]);
  l.clip = null;
  return b;
}
const drawRowRight = (l, m, row, font, bottom, clearBehind) => {
  let b;
  for (const f of { calc: ['calc', 'tall', 'main'], tall: ['tall', 'main'], main: ['main', 'small'] }[font]) { // step down until it fits
    b = layout(row, f, m.show);
    if (b.w <= l.w && b.a + b.d + 1 <= l.h) break;
  }
  const h = b.a + b.d + 1, x = Math.max(0, l.w - b.w), y = Math.max(0, bottom - h);
  if (clearBehind) l.rect(x - 2, y - 1, l.w - x + 2, l.h - y + 1, 0);
  b.draw(l, x, y + b.a);
};
const fit = (f, n) => { // decimal squeezed into n characters
  if (f === null || f === undefined) return '';
  for (let d = Math.min(10, n); d > 0; d--) {
    const v = Number(f.toPrecision(d));
    let s = Math.abs(v) >= 1e10 || (v !== 0 && Math.abs(v) < 1e-4) ? v.toExponential().replace('e', 'ᴇ').replace('+', '') : String(v);
    if (/e/.test(s)) s = v.toExponential().replace('e', 'ᴇ').replace('+', '');
    if ([...s].length <= n) return s;
  }
  return '#'.repeat(n);
};
const errorLines = (m, e) => {
  const lib = e instanceof CalcError ? e.message : 'Math ERROR';
  return hi(m) ? [lib, '', '[AC]   :Cancel', '[<][>] :Goto'] : [lib, '[AC]  :Cancel', '[←][→]:Goto'];
};
const varsIn = row => {
  const s = new Set();
  const walk = (r, bound) => r.forEach((t, i) => {
    if (typeof t === 'object') t.s.forEach((x, k) => walk(x, bound || (['int', 'diff', 'sum', 'prod'].includes(t.k) && k === 0)));
    else if (/^[A-Z]$/.test(t) && r[i - 1] !== '→' && !(bound && t === 'X')) s.add(t);
  });
  walk(row, false);
  return [...s].sort();
};

// ---------- screens ----------
class Screen {
  draw() {}
  key() { return false; }
}

export class Menu extends Screen {
  constructor(title, items, opt = {}) { super(); this.title = title; this.items = items; this.sel = 0; this.opt = opt; }
  per(m) { return hi(m) ? 4 : this.opt.cols === 1 || this.items.some(i => textW(i[0], 'main') > 36) ? 4 : 8; }
  key(a, m) {
    const n = this.items.length, cw = m.face.id === 'cw', per = this.per(m);
    const go = i => {
      const it = this.items[i]; if (!it) return;
      if (typeof it[1] === 'string') { m.closeMenus(); m.act(it[1]); } else it[1](m, this);
    };
    if (cw) {
      if (a === 'up') this.sel = (this.sel + n - 1) % n;
      else if (a === 'down') this.sel = (this.sel + 1) % n;
      else if (a === 'pgup') this.sel = Math.max(0, this.sel - 4);
      else if (a === 'pgdn') this.sel = Math.min(n - 1, this.sel + 4);
      else if (a === 'ok' || a === 'exe' || a === 'right') go(this.sel);
      else if (a === 'left' || a === 'back') m.pop();
      else if (a === 'ac') m.closeMenus();
      else return !['home', 'settings', 'on', 'off'].includes(a);
      return true;
    }
    const page = Math.floor(this.sel / per);
    if (a === 'down') this.sel = Math.min(Math.floor((n - 1) / per), page + 1) * per;
    else if (a === 'up') this.sel = Math.max(0, page - 1) * per;
    else if (/^i:[1-9]$/.test(a)) { const k = Number(a[2]) - 1; if (k < per) go(page * per + k); }
    else if (a === 'ac' || a === 'back') { if (!this.opt.root) m.closeMenus(); }
    else return !['mode', 'on', 'off', 'setup'].includes(a);
    return true;
  }
  draw(l, m) {
    if (m.face.id === 'cw') {
      const top = Math.max(0, Math.min(this.sel - 1, this.items.length - 4));
      this.items.slice(top, top + 4).forEach((it, i) => {
        const y = 2 + i * 15; l.text(4, y + 1, it[0], 'menu');
        if (it[2]) l.right(y + 1, it[2](m) ? '●' : '○', 'menu', 180);
        else if (typeof it[1] !== 'string') l.right(y + 1, '▸', 'main', 182);
        if (top + i === this.sel) l.invert(1, y - 1, 184, 14);
      });
      if (this.items.length > 4) { const h = Math.round(240 / this.items.length); l.rect(189, Math.round((60 - h) * (top / (this.items.length - 4))) + 1, 1, h); }
      return;
    }
    const per = this.per(m), page = Math.floor(this.sel / per);
    if (hi(m)) { this.items.slice(page * 4, page * 4 + 4).forEach((it, i) => l.text(2, 2 + i * 15, `${i + 1}:${it[0]}`, 'menu')); this.arrows(l, page > 0, (page + 1) * 4 < this.items.length); return; }
    this.items.slice(page * per, page * per + per).forEach((it, i) => {
      const two = per === 8, x = two && i % 2 ? 48 : 0, y = (two ? i >> 1 : i) * 8;
      l.text(x, y, `${i + 1}:${it[0]}`);
    });
  }
  arrows(l, up, down) { if (up) l.text(186, 2, '▲'); if (down) l.text(186, 53, '▼'); }
  status(m) { const per = this.per(m); return !hi(m) && this.items.length > per ? ['▼▲'] : []; }
}

const HOME = [
  ['Calculate', l => { l.box(0, 0, 22, 13); l.px(11, 1); l.rect(11, 0, 1, 13); l.rect(0, 6, 22, 1); l.art(4, 2, '#.#/.#./#.#'); l.art(15, 2, '.#./###/.#.'); l.rect(4, 9, 3, 1); l.art(15, 8, '.#./.../###/.../.#.'); }],
  ['Statistics', l => { l.rect(1, 0, 1, 13); l.rect(1, 12, 20, 1); [[4, 6], [8, 9], [12, 4], [16, 11]].forEach(([x, h]) => l.rect(x, 12 - h, 3, h)); }],
  ['Distribution', l => { l.rect(0, 12, 22, 1); [[1, 11], [3, 10], [5, 8], [6, 6], [7, 4], [8, 2], [9, 1], [10, 0]].forEach(([x, y]) => { l.rect(x, y, 2, 1); l.rect(21 - x, y, 2, 1); }); for (let x = 8; x < 15; x += 2) l.rect(x, 4, 1, 8); }],
  ['Spreadsheet', l => { l.box(0, 0, 22, 13); l.rect(0, 0, 22, 3); [7, 14].forEach(x => l.rect(x, 0, 1, 13)); [6, 9].forEach(y => l.rect(0, y, 22, 1)); }],
  ['Table', l => { [0, 12].forEach(x => { l.box(x, 0, 11, 13); l.rect(x, 0, 11, 3); [5, 8, 10].forEach(y => l.rect(x + 3, y, 5, 1)); }); }],
  ['Equation', l => { l.text(-4, 3, 'XY=0'); l.rect(-5, 12, 25, 1); }],
  ['Inequality', l => { l.text(-4, 3, 'XY>0'); l.rect(-5, 12, 25, 1); }],
  ['Complex', l => { l.box(0, 0, 23, 13); l.text(3, 3, '𝑖'); l.rect(11, 1, 11, 11); [0, 1, 2, 3, 4, 5].forEach(i => l.px(19 - i, 3 + i, 0)); l.rect(13, 9, 8, 1, 0); }],
  ['Base-N', l => { l.text(-5, 7, '2', 'small'); l.text(1, 6, '8', 'small'); l.text(7, 4, '10', 'small'); l.text(17, 2, '16', 'small'); }],
  ['Matrix', l => { [[0, 1], [21, -1]].forEach(([x, d]) => { l.rect(x, 0, 1, 13); l.px(x + d, 0); l.px(x + d, 12); }); [4, 9, 14].forEach(x => [2, 8].forEach(y => l.rect(x, y, 4, 3))); }],
  ['Vector', l => { for (let i = 0; i < 11; i++) l.rect(3 + i, 12 - i, 2, 1); l.art(11, 0, '#####/.####/..###/...##/....#'); }],
  ['Ratio', l => { l.box(0, 2, 8, 9); l.rect(14, 2, 8, 9); l.rect(10, 4, 2, 2); l.rect(10, 8, 2, 2); }],
  ['Math Box', l => { l.box(0, 0, 13, 13); [[2, 2], [9, 2], [5, 5], [2, 9], [9, 9]].forEach(([x, y]) => l.rect(x, y, 2, 2)); l.text(16, 3, '?'); }],
];
class Home extends Screen {
  constructor() { super(); this.sel = 0; }
  key(a, m) {
    const n = HOME.length, mv = d => { this.sel = Math.max(0, Math.min(n - 1, this.sel + d)); };
    if (a === 'left') mv(-1); else if (a === 'right') mv(1); else if (a === 'up') { if (this.sel > 2) mv(-3); }
    else if (a === 'down') { if (this.sel + 3 < n || Math.floor(this.sel / 3) < Math.floor((n - 1) / 3)) mv(3); }
    else if (a === 'pgup') mv(-6); else if (a === 'pgdn') mv(6);
    else if (a === 'ok' || a === 'exe') m.open(HOME[this.sel][0]);
    else return !['settings', 'off', 'on'].includes(a);
    return true;
  }
  draw(l) {
    const rows = Math.ceil(HOME.length / 3), top = Math.max(0, Math.min(rows - 2, Math.floor(this.sel / 3) - (this.last > Math.floor(this.sel / 3) ? 0 : 1)));
    this.last = Math.floor(this.sel / 3);
    HOME.slice(top * 3, top * 3 + 6).forEach(([name, icon], i) => {
      const cx = 1 + (i % 3) * 62, cy = Math.floor(i / 3) * 32;
      const sub = new LCD(60, 14); const o = Object.create(sub);
      ['rect', 'px', 'box', 'text', 'art'].forEach(k => { o[k] = (x, y, ...r) => LCD.prototype[k].call(sub, x + 19, y, ...r); });
      icon(o);
      sub.b.forEach((v, k) => { if (v) l.px(cx + (k % 60), cy + 2 + Math.floor(k / 60)); });
      l.text(cx + Math.round((61 - textW(name, 'menu')) / 2), cy + 18, name, 'menu');
      if (top * 3 + i === this.sel) l.invert(cx, cy, 60, 30);
    });
    const h = Math.round(60 * 2 / rows); l.rect(189, 1 + Math.round((60 - h) * top / (rows - 2)), 1, h);
  }
}

// The numbered icon menu behind the MENU key.
const EX_APPS = ['Calculate', 'Complex', 'Base-N', 'Matrix', 'Vector', 'Statistics', 'Distribution', 'Spreadsheet', 'Table', 'Equation', 'Inequality', 'Ratio'];
class IconMenu extends Screen {
  constructor() { super(); this.sel = 0; }
  enter(m) { this.sel = Math.max(0, EX_APPS.indexOf(m.app)); }
  key(a, m) {
    const n = EX_APPS.length, go = i => { m.pop(); m.open(EX_APPS[i]); };
    const code = /^i:[1-9]$/.test(a) ? Number(a[2]) - 1 : { 'i:neg': 9, dms: 10, 'i:⁻¹': 11, 'i:A': 9, 'i:B': 10, 'i:C': 11 }[a];
    if (code !== undefined) go(code);
    else if (a === 'left') this.sel = (this.sel + n - 1) % n; else if (a === 'right') this.sel = (this.sel + 1) % n;
    else if (a === 'up') this.sel = Math.max(this.sel % 4, this.sel - 4); else if (a === 'down') this.sel = Math.min(8 + (this.sel % 4), this.sel + 4);
    else if (a === 'exe') go(this.sel);
    else if (a === 'ac') m.pop();
    else return !['setup', 'on', 'off'].includes(a);
    return true;
  }
  draw(l) {
    const row = this.sel >> 2, top = this.sel > 7 ? 1 : 0;
    EX_APPS.slice(top * 4, top * 4 + 8).forEach((name, i) => {
      const x = (i % 4) * 47 + 1, y = (i >> 2) * 23, sub = new LCD(60, 14), o = Object.create(sub);
      ['rect', 'px', 'box', 'text', 'art'].forEach(k => { o[k] = (a, b, ...r) => LCD.prototype[k].call(sub, a + 19, b, ...r); });
      HOME.find(h => h[0] === name)[1](o);
      sub.b.forEach((v, k) => { if (v) l.px(x - 12 + (k % 60), y + 2 + Math.floor(k / 60)); });
      l.box(x, y, 45, 22);
      const no = (top * 4 + i + 1).toString(16).toUpperCase(); l.rect(x + 38, y + 14, 6, 7, 0); l.text(x + 40, y + 15, no, 'small');
      if (top * 4 + i === this.sel) l.invert(x + 1, y + 1, 43, 20);
    });
    l.rect(190, row * 21, 1, 20);
    l.text(2, 49, `${(this.sel + 1).toString(16).toUpperCase()}:${EX_APPS[this.sel] === 'Equation' ? 'Equation/Func' : EX_APPS[this.sel]}`, 'menu');
  }
}
class VarList extends Screen { // RECALL: every variable, picked by its letter
  key(a, m) { m.pop(); if (a.startsWith('recall:')) m.act(`i:${a.slice(7)}`); return !m.isGlobal(a); }
  draw(l, m) {
    ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'X', 'Y'].forEach((v, i) => {
      const x = m.vars[v], t = !x ? '0' : isReal(x) ? fit(x.r.f, 9) : `${fit(x.r.f, 4)}+${fit(x.i.f, 3)}i`;
      l.text(2 + (i % 2) * 96, 1 + (i >> 1) * 12, `${m.show(v)}=${t}`, 'tall');
    });
  }
}
const APPROX = new Set(['dec']);
class Calc extends Screen {
  constructor(kind = 'comp') { super(); this.kind = kind; this.ed = new Editor(); this.res = null; this.err = null; this.h = -1; this.base = 10; this.typing = true; }
  get accepts() { return true; }
  env(m) {
    const e = m.env(); e.cplx = this.kind === 'cplx' || !!m.face.allComplex; e.base = this.base;
    e.stat = this.kind === 'stat' ? (k, x) => val(stats(m.stat.rows, m.stat.type)(k, x)) : null;
    return e;
  }
  compute(m, how) {
    if (this.ed.empty) return;
    const row = this.ed.value(), parts = [[]];
    row.forEach(t => (t === ':' ? parts.push([]) : parts[parts.length - 1].push(t)));
    this.queue = parts.filter(p => p.length); this.row = row;
    this.next(m, how);
    if (this.typing) return; // a matrix or vector answer opens its own screen
    let out = null; try { out = this.err ? null : this.resultRow(m); } catch { /* not shown */ }
    m.history.unshift({ row, kind: this.kind, base: this.base, out }); m.history.length = Math.min(m.history.length, 100); this.h = 0; m.save();
  }
  next(m, how) {
    const part = this.queue.shift(), env = this.env(m);
    this.typing = false; this.eng = null; this.dms = false; this.prime = false;
    this.how = how || (m.set.out === 'line' ? 'dec' : m.set.frac === 'mixed' ? 'mixed' : 'std');
    try {
      if (this.kind === 'base') { const v = evalBase(parse(part, { base: this.base }), env); this.res = { t: 'b', v }; m.ans(val(v)); return; }
      if (part.includes('=') && !part.includes('→') && !m.set.verify) throw new CalcError('Syntax');
      const v = evaluate(parse(part), env);
      if (v.rel && m.set.verify) { this.res = { t: 'bool', v: v.r.f === 1 }; return; }
      if (v.t === 'm' || v.t === 'v') { m.mats[v.t === 'm' ? 'MatAns' : 'VctAns'] = v; m.push(matrixGrid(m, v.t === 'm' ? 'MatAns' : 'VctAns', true)); this.typing = true; return; }
      if (v.t === 'n') m.ans(v);
      this.dms = !!env.sexa; this.res = v;
    } catch (e) { this.fail(e); }
  }
  fail(e) { if (!(e instanceof CalcError)) console.error(e); this.err = e; this.res = null; this.typing = false; }
  edit(end) { this.typing = true; this.res = null; this.err = null; if (end !== undefined) this.ed.place(this.ed.root, end ? this.ed.root.length : 0); }
  key(a, m) {
    if (this.err) {
      if (a === 'ac') { this.edit(); this.ed.load([]); return true; }
      if (a === 'left' || a === 'right') { const p = this.err.pos; this.edit(true); if (p && p.row && this.owns(p.row)) this.ed.place(p.row, Math.min(p.i, p.row.length)); return true; }
      return !['mode', 'home', 'on', 'off', 'setup', 'settings'].includes(a);
    }
    const shown = !this.typing && this.res;
    if (a === 'undo') { if (this.last) { const v = this.ed.value(); this.edit(); this.ed.load(this.last); this.last = v; } return true; }
    if (a === 'ac' || a === 'del') this.last = this.ed.value();
    if (a === 'angeng') a = this.kind === 'cplx' ? 'i:∠' : 'engb';
    if (a === 'ac') { this.edit(); this.ed.load([]); this.h = -1; return true; }
    if (a === 'exe' || a === 'ok' || a === 'approx') {
      if (shown && this.queue && this.queue.length) this.next(m); else this.compute(m, a === 'approx' ? 'dec' : null);
      return true;
    }
    if (this.kind === 'base') {
      const b = { sq: 10, xp: 16, lg: 2, nl: 8, ...(isEx(m) ? { 't:pow': 16, 't:logb': 2 } : {}) }[a];
      if (b) { this.setBase(b, m); return true; }
      const hex = { 'i:neg': 'A', dms: 'B', hyp: 'C', 'i:⁻¹': 'C', 'i:sin(': 'D', 'i:cos(': 'E', 'i:tan(': 'F' }[a];
      if (this.base === 16 && hex && m.face.id !== 'cw' && !(isEx(m) && a === 'hyp') && !(m.face.id === 'prg' && a === 'i:neg')) { if (shown) { this.ed.load([]); this.edit(); } this.ed.put(`h${hex}`); return true; }
      const pr = { 'i:i': 'A', 't:frac': 'B', dms: 'C' }[a];
      if (this.base === 16 && m.face.id === 'prg' && pr) { if (shown) { this.ed.load([]); this.edit(); } this.ed.put(`h${pr}`); return true; }
      if (!/^i:(\d|[A-Z]|[-+×÷()]|neg|Ans|and|or|xor|xnor|Not\(|neg\()$|^(del|left|right|up|down)$/.test(a)) return !m.isGlobal(a);
    }
    if (shown) {
      if (a === 'left' || a === 'right') { this.edit(a === 'left'); return true; }
      if (this.res.t === 'n') {
        if (a === 'sd') { this.eng = null; this.dms = false; this.how = APPROX.has(this.how) ? 'std' : 'dec'; return true; }
        if (a === 'abc') { this.how = this.how === 'mixed' ? 'std' : 'mixed'; this.dms = false; this.eng = null; return true; }
        if (a === 'eng' || a === 'engb') { this.eng = this.eng === null ? (a === 'eng' ? 0 : 1) : this.eng + (a === 'eng' ? -1 : 1); return true; }
        if (a === 'dms') { this.dms = !this.dms; this.how = 'dec'; return true; }
        if (a === 'fact') { this.prime = !this.prime; return true; }
      }
      if (a === 'format') { m.push(this.formatMenu(m)); return true; }
      if (a === 'del') { this.edit(true); this.ed.del(); return true; }
      if (a.startsWith('i:') || a.startsWith('t:') || continues(a) || ['lg', 'nl', 'exp', 'ten', 'dms'].includes(a)) {
        this.edit(); this.ed.load(continues(a) ? ['Ans'] : []);
      }
    } else if (a === 'format' && this.kind === 'base') { m.push(this.formatMenu(m)); return true; }
    if (a === 'up' || a === 'down') {
      if (this.typing && this.ed.vertical(a === 'up' ? -1 : 1)) return true;
      const hist = m.history.filter(h => h.kind === this.kind), k = Math.max(0, this.h + (a === 'up' ? 1 : -1));
      if (hist[k] && (this.ed.empty || !this.typing || this.h >= 0)) { if (this.ed.empty) this.h = 0; else this.h = k; this.ed.load(hist[this.h].row); this.edit(true); }
      return true;
    }
    if (a === 'mplus' || a === 'mminus') {
      if (!shown) this.compute(m);
      if (this.res && this.res.t === 'n') { const M = m.vars.M || val(0), r = this.res; m.vars.M = num(N[a === 'mplus' ? 'add' : 'sub'](M.r, r.r), N[a === 'mplus' ? 'add' : 'sub'](M.i, r.i)); m.save(); }
      return true;
    }
    if (a.startsWith('store:')) {
      const v = a.slice(6);
      if (shown || this.ed.empty) { m.vars[v] = shown && this.res.t === 'n' ? this.res : m.vars.Ans || val(0); if (shown) { this.ed.load([...this.row, '→', v]); this.typing = false; } else this.flash = `→${v}`; m.save(); }
      else { this.ed.load([...this.ed.value(), '→', v]); this.compute(m); }
      return true;
    }
    if (a.startsWith('recall:')) { const v = a.slice(7); this.edit(); this.ed.load([v]); this.compute(m); return true; }
    if (a === 'calc') { if (!this.ed.empty) m.push(new CalcPrompt(this.ed.value(), this)); return true; }
    if (a === 'solve') { if (!this.ed.empty) startSolve(m, this.ed.value()); return true; }
    if (typeInto(this.ed, a, this.kind === 'base' ? this.base : 0)) { this.typing = true; this.h = -1; return true; }
    return false;
  }
  owns(row) { let r = row; while (r.up) r = r.up.node.in; return r === this.ed.root; }
  setBase(b, m) {
    if (!this.typing && this.res) { this.base = b; return; }
    this.base = b; this.ed.load([]); this.edit(); m.save();
  }
  formatMenu(m) {
    if (this.kind === 'base') return new Menu('', [['Decimal', 10], ['Hexadecimal', 16], ['Binary', 2], ['Octal', 8]].map(([n, b]) => [n, mm => { mm.closeMenus(); this.setBase(b, mm); }, () => this.base === b]));
    const set = (o = {}) => mm => { mm.closeMenus(); this.eng = null; this.dms = false; this.prime = false; this.how = 'std'; Object.assign(this, o); };
    const items = [['Standard', set()], ['Decimal', set({ how: 'dec' })]];
    const r = this.res;
    if (r.t === 'n' && isReal(r)) {
      if (F.primeRow(r.r.f)) items.push(['Prime Factor', set({ prime: true })]);
      items.push(['Improper Fraction', set()], ['Mixed Fraction', set({ how: 'mixed' })], ['ENG Notation', set({ eng: 0 })], ['Sexagesimal', set({ dms: true })]);
    } else if (r.t === 'n') items.push(['Rectangular Coord', mm => { mm.set.polar = false; set()(mm); }], ['Polar Coord', mm => { mm.set.polar = true; set()(mm); }]);
    return new Menu('', items);
  }
  resultRow(m) {
    const r = this.res, e = { polar: m.set.polar, angle: m.set.angle };
    if (r.t === 'b') return chars(baseString(r.v, this.base));
    if (r.t === 'bool') return [...(r.v ? 'True' : 'False')];
    if (r.t === 'n' && isReal(r)) {
      if (this.prime) { const p = F.primeRow(r.r.f); if (p) return p; }
      if (this.eng !== null && this.eng !== undefined) return F.engRow(r.r.f, this.eng);
      if (this.dms) { const d = F.dmsRow(r.r.f); if (d) return d; }
    }
    return F.valueRow(r, m.set.fmt, m.set.fmt.mode !== 'norm' && this.how === 'std' && !hasForm(r) ? 'dec' : this.how, e);
  }
  draw(l, m) {
    if (this.err) { errorLines(m, this.err).forEach((s, i) => l.text(1, i * m.face.lh + 1, s, m.face.font)); return; }
    const f = m.face.font;
    drawEditor(l, m, this.ed, 1, hi(m) ? 1 : 0, l.w - 1, l.h, f, this.typing);
    if (!this.typing && this.res) {
      const row = this.resultRow(m);
      if (this.res.t === 'b' && row.length > 16 && l.w < 100) { l.rect(0, 14, l.w, 17, 0); l.right(15, row.slice(0, row.length - 16), 'main'); l.right(23, row.slice(-16), 'main'); } else drawRowRight(l, m, row, f, l.h, true);
    }
    if (this.kind === 'base' && this.typing && this.ed.empty) l.right(l.h - FONTS[f].h, '0', f);
  }
  status(m) {
    const s = { cplx: 'CMPLX', stat: 'STAT', matrix: 'MAT', vector: 'VCT', base: { 10: 'DEC', 16: 'HEX', 2: 'BIN', 8: 'OCT' }[this.base] }[this.kind];
    return [s, this.queue && this.queue.length && this.res ? 'Disp' : null, this.kind !== 'base' && m.set.out !== 'line' ? 'Math' : null];
  }
}
const hasForm = v => v.t !== 'n' || [v.r, v.i].some(x => { const r = N.asRational(x); return !r || r.d !== 1n; });

// Value entry used by prompts, forms and grids.
class Entry {
  constructor() { this.ed = new Editor(); this.on = false; }
  key(a, m) {
    if (!this.on) {
      if (a === 'left' || a === 'right' || a === 'up' || a === 'down' || a === 'del') return false;
      if (!(a.startsWith('i:') || a.startsWith('t:') || ['sq', 'xp', 'lg', 'nl', 'exp', 'ten', 'e10', 'dms'].includes(a))) return false;
      this.ed.load([]); this.on = true;
    }
    return typeInto(this.ed, a);
  }
  open(row) { this.ed.load(row); this.on = true; }
  take(m) { const v = evaluate(parse(this.ed.value()), m.env()); if (v.t !== 'n') throw new CalcError('Syntax'); this.on = false; return v; }
}

// One value (or expression) at a time, as the textbook models ask for them.
class Prompt extends Screen {
  constructor(fields, done, i = 0) { super(); this.f = fields; this.done = done; this.i = i; this.en = new Entry(); this.begin(); }
  get accepts() { return true; }
  begin() { const f = this.f[this.i]; if (f.expr) this.en.open(f.val || []); else this.en.on = false; }
  key(a, m) {
    const f = this.f[this.i];
    if (this.err) { if (['ac', 'left', 'right'].includes(a)) this.err = null; return true; }
    if (a === 'exe' || a === 'ok') {
      try {
        if (f.expr) { const r = this.en.ed.value(); if (!r.length && !f.opt) return true; if (r.length) parse(r); f.val = r; } else if (this.en.on) f.val = this.en.take(m);
        if (this.i < this.f.length - 1) { this.i++; this.begin(); } else this.done(this.f.map(x => x.val), m, this);
      } catch (e) { this.err = e; }
      return true;
    }
    if (a === 'ac' && this.en.on && !this.en.ed.empty) { this.en.ed.load([]); return true; }
    if (this.en.key(a, m)) return true;
    if (a === 'up' && this.i > 0) { this.i--; this.begin(); return true; }
    if (a === 'ac' || a === 'back') { m.pop(); return true; }
    return !m.isGlobal(a);
  }
  draw(l, m) {
    if (this.err) { errorLines(m, this.err).forEach((s, i) => l.text(1, i * m.face.lh + 1, s, m.face.font)); return; }
    const f = this.f[this.i], font = m.face.font, y0 = hi(m) ? 2 : 0;
    const lw = f.expr ? l.text(1, y0, f.label + '=', font) : (l.text(1, y0, f.label + (f.note ? '' : '?'), font), 1);
    if (f.expr) drawEditor(l, m, this.en.ed, lw, y0, l.w - lw, l.h - y0, font);
    else if (this.en.on) drawEditor(l, m, this.en.ed, 1, m.face.lh + 1, l.w - 1, l.h - m.face.lh - 1, font);
    else drawRowRight(l, m, F.valueRow(f.val, m.set.fmt, 'std'), font, l.h);
  }
}

// All values on one screen, as the high-resolution models ask for them.
class Form extends Screen {
  constructor(fields, done, button = 'Execute') { super(); this.f = fields; this.done = done; this.button = button; this.sel = 0; this.en = new Entry(); }
  get accepts() { return true; }
  key(a, m) {
    if (this.err) { this.err = null; return true; }
    const ex = isEx(m), n = this.f.length + (ex ? 0 : 1), f = this.f[this.sel];
    if (a === 'exe' || a === 'ok') {
      try {
        if (ex) {
          if (this.en.on) f.val = this.en.take(m);
          if (this.sel === n - 1) this.done(this.f.map(x => x.val), m, this); else this.sel++;
        } else if (this.en.on) { f.val = f.expr ? this.en.ed.value() : this.en.take(m); if (f.expr) parse(f.val); this.en.on = false; this.sel++; } else if (this.sel === n - 1) this.done(this.f.map(x => x.val), m, this); else if (f.expr) this.en.open(f.val || []); else this.sel++;
      } catch (e) { this.err = e; }
      return true;
    }
    if (this.en.on && a === 'ac') { this.en.on = false; return true; }
    if (f && this.en.key(a, m)) return true;
    if (this.en.on) return !m.isGlobal(a);
    if (a === 'up') this.sel = (this.sel + n - 1) % n; else if (a === 'down') this.sel = (this.sel + 1) % n;
    else if (a === 'back' || (ex && a === 'ac')) m.pop();
    else return !m.isGlobal(a);
    return true;
  }
  draw(l, m) {
    if (this.err) { errorLines(m, this.err).slice(0, 1).forEach((s, i) => l.text(1, i * 15 + 1, s, 'tall')); return; }
    const n = this.f.length + (isEx(m) ? 0 : 1), top = Math.max(0, Math.min(this.sel - 2, n - 4));
    for (let i = top; i < Math.min(n, top + 4); i++) {
      const y = 2 + (i - top) * 15, f = this.f[i];
      if (!f) { l.center(y + 1, this.button, 'menu'); if (this.sel === i) l.invert(40, y - 1, 112, 14); continue; }
      const x = l.text(4, y + 1, f.label + (f.expr ? '=' : ':'), 'tall');
      if (this.sel === i && this.en.on) drawEditor(l, m, this.en.ed, x + 2, y - 1, l.w - x - 8, 15, 'tall');
      else {
        const row = f.expr ? f.val || [] : F.valueRow(f.val, m.set.fmt, 'dec'), b = layout(row, 'tall', m.show);
        l.clip = [x + 2, 0, l.w - 5, l.h]; b.draw(l, row.length ? x + 2 : x + 2, y + 1 + FONTS.tall.a); l.clip = null;
        if (this.sel === i) l.invert(1, y - 1, 184, 14);
      }
    }
    if (n > 4) { const h = Math.round(240 / n); l.rect(189, Math.round((60 - h) * (top / (n - 4))) + 1, 1, h); }
  }
}
const ask = (m, fields, done, single) => m.push(hi(m) && !(single && isEx(m)) ? new Form(fields, done) : new Prompt(fields, done));

class Results extends Screen { // items: {label, v} or {label, row} or {text}
  constructor(items, end) { super(); this.items = items; this.i = 0; this.end = end; this.how = 'std'; }
  key(a, m) {
    const n = this.items.length;
    if (a === 'down' || a === 'exe' || a === 'ok') {
      if (this.i < n - 1) this.i++; else if (a !== 'down') { m.pop(); if (this.end) this.end(m); }
    } else if (a === 'up') this.i = Math.max(0, this.i - 1);
    else if (a === 'sd' || a === 'format') this.how = this.how === 'dec' ? 'std' : 'dec';
    else if (a === 'abc') this.how = this.how === 'mixed' ? 'std' : 'mixed';
    else if (a === 'approx') this.how = 'dec';
    else if (a === 'ac' || a === 'back') m.pop();
    else return !m.isGlobal(a);
    return true;
  }
  draw(l, m) {
    const it = this.items[this.i], f = m.face.font;
    if (it.text) { [].concat(it.text).forEach((s, i) => l.text(1, 2 + i * m.face.lh, s, f)); return; }
    l.text(1, hi(m) ? 2 : 0, it.label + '=', f);
    drawRowRight(l, m, it.row || F.valueRow(it.v, m.set.fmt, this.how, { polar: m.set.polar, angle: m.set.angle }), f, l.h);
  }
  status() { return this.items.length > 1 ? ['▼▲', 'Math'] : ['Math']; }
}

class List extends Screen { // compact label=value list
  constructor(items) { super(); this.items = items; this.top = 0; }
  key(a, m) {
    const max = Math.max(0, this.items.length - 4);
    if (a === 'up') this.top = Math.max(0, this.top - 1); else if (a === 'down') this.top = Math.min(max, this.top + 1);
    else if (a === 'pgup') this.top = Math.max(0, this.top - 4); else if (a === 'pgdn') this.top = Math.min(max, this.top + 4);
    else if (['ac', 'back', 'ok', 'exe'].includes(a)) m.pop();
    else return !m.isGlobal(a);
    return true;
  }
  draw(l, m) {
    const f = hi(m) ? 'tall' : 'main';
    this.items.slice(this.top, this.top + 4).forEach(([k, v], i) => {
      const y = i * m.face.lh + (f === 'tall' ? 3 : 0), x = l.text(2, y, k, f);
      l.text(x, y, '=', f); l.right(y, fit(v, Math.min(12, Math.floor((l.w - x - 12) / 6))), f, l.w - 6);
    });
    const n = this.items.length; if (n > 4) { const h = Math.max(4, Math.round(l.h * 4 / n)); l.rect(l.w - 2, Math.round((l.h - h) * this.top / (n - 4)), 1, h); }
  }
}

class Grid extends Screen {
  // o: {cols, rows(), get(r,c), set(r,c,v), readonly, done(m), grow, cellRow(r,c), expr}
  constructor(o) { super(); this.o = o; this.r = 0; this.c = 0; this.en = new Entry(); this.tr = 0; this.tc = 0; }
  get accepts() { return !this.o.readonly; }
  key(a, m) {
    if (this.err) { this.err = null; return true; }
    const o = this.o, rows = o.rows(), nc = o.cols.length, step = () => { if (this.c < nc - 1 && !o.down) this.c++; else if (this.r < o.rows() - 1) { this.r++; if (!o.down) this.c = 0; } };
    if (a === 'exe' || a === 'ok') {
      if (this.en.on) {
        try {
          if (o.expr) { o.set(this.r, this.c, this.en.ed.value()); this.en.on = false; } else o.set(this.r, this.c, this.en.take(m));
          step(); m.save();
        } catch (e) { this.err = e; this.en.on = false; }
      } else if (o.done && !(o.expr)) o.done(m, this); else if (o.expr && o.raw(this.r, this.c)) this.en.open(o.raw(this.r, this.c));
      return true;
    }
    if (a === 'ac' && this.en.on) { this.en.on = false; return true; }
    if (!o.readonly && this.en.key(a, m)) return true;
    if (a === 'tools' && o.tools) { o.tools(m, this); return true; }
    if (this.en.on) return !m.isGlobal(a);
    if (a === 'up') this.r = Math.max(0, this.r - 1); else if (a === 'down') this.r = Math.min(rows - 1, this.r + 1);
    else if (a === 'pgup') this.r = Math.max(0, this.r - 4); else if (a === 'pgdn') this.r = Math.min(rows - 1, this.r + 4);
    else if (a === 'left') this.c = Math.max(0, this.c - 1); else if (a === 'right') this.c = Math.min(nc - 1, this.c + 1);
    else if (a === 'del') { if (o.del) { o.del(this.r, this.c); m.save(); } }
    else if (a === 'ac' || a === 'back') { if (o.exit) o.exit(m); else m.pop(); }
    else if (o.keys && o.keys(a, m, this)) return true;
    else return !m.isGlobal(a);
    return true;
  }
  draw(l, m) {
    if (this.err) { errorLines(m, this.err).slice(0, 1).forEach(s => l.text(1, 1, s, m.face.font)); return; }
    const o = this.o, cw = hi(m), lh = cw ? 10 : 8, foot = cw ? 13 : 8, vis = Math.floor((l.h - foot + (cw ? 0 : 1)) / lh) - 1;
    const maxc = cw ? 4 : 3, nc = Math.min(maxc, o.cols.length), hw = o.rowNames === false ? 0 : 14, W = Math.min(cw ? 58 : 40, Math.floor((l.w - hw - 1) / nc)), n = Math.floor((W - 3) / 6);
    if (this.r < this.tr) this.tr = this.r; if (this.r >= this.tr + vis) this.tr = this.r - vis + 1;
    if (this.c < this.tc) this.tc = this.c; if (this.c >= this.tc + nc) this.tc = this.c - nc + 1;
    if (hw) l.rect(hw - 1, 0, 1, (vis + 1) * lh);
    for (let j = 0; j < nc; j++) { const h = o.cols[this.tc + j]; l.text(hw + j * W + Math.round((W - textW(h, 'main')) / 2), 0, h, 'main'); }
    for (let i = 0; i < vis && this.tr + i < o.rows(); i++) {
      const r = this.tr + i, y = (i + 1) * lh;
      if (hw) l.right(y + 1, String(r + 1), 'small', hw - 2);
      for (let j = 0; j < nc; j++) {
        const c = this.tc + j, v = o.get(r, c), s = v === null || v === undefined ? '' : typeof v === 'string' ? v : fit(v.r.f, n);
        l.right(y, s, 'main', hw + (j + 1) * W - 1);
        if (r === this.r && c === this.c) l.invert(hw + j * W, y - 1 + (cw ? 0 : 1), W, cw ? 9 : 7);
      }
    }
    const y = l.h - foot + (cw ? 3 : 1);
    l.rect(0, y - 1, l.w, foot, 0);
    if (cw) l.rect(0, y - 3, l.w, 1);
    const f = cw ? 'tall' : 'main';
    if (this.en.on) drawEditor(l, m, this.en.ed, 1, y, l.w - 2, foot, f);
    else {
      const raw = o.raw && o.raw(this.r, this.c), v = o.get(this.r, this.c);
      if (raw) { l.clip = [0, y - 1, l.w, l.h]; const b = layout(raw, f, m.show); b.draw(l, 1, y + FONTS[f].a); l.clip = null; } else if (v && typeof v !== 'string') {
        const row = F.valueRow(v, m.set.fmt, 'std'), b = layout(row, f, m.show);
        drawRowRight(l, m, b.a + b.d + 1 > FONTS[f].h ? F.valueRow(v, m.set.fmt, 'dec').map(t => t) : row, f, l.h);
      }
    }
  }
  status() { return [this.o.tag]; }
}

class Message extends Screen {
  constructor(lines) { super(); this.lines = lines; }
  key(a, m) { if (m.isGlobal(a)) return false; m.pop(); return true; }
  draw(l, m) { this.lines.forEach((s, i) => l.text(2, 1 + i * m.face.lh, s, hi(m) ? 'menu' : 'main')); }
}
class Pick extends Screen { // numeric pick such as "Fix 0~9?"
  constructor(title, digits, done) { super(); this.t = title; this.n = digits; this.done = done; this.s = ''; }
  key(a, m) {
    if (/^i:\d$/.test(a)) { this.s += a[2]; if (this.s.length === this.n) { const n = Number(this.s); this.s = ''; this.done(n, m); } return true; }
    if (a === 'ac' || a === 'back') { m.pop(); return true; }
    return !m.isGlobal(a);
  }
  draw(l, m) { [].concat(this.t).forEach((s, i) => l.text(1, i * m.face.lh, s, m.face.font)); l.text(l.w - 30, l.h - FONTS[m.face.font].h, `[${this.s.padEnd(this.n, '_')}]`, m.face.font); }
}

const pickN = (lines, lo, up, go) => new Pick([].concat(lines, `Select ${lo}~${up}`), 1, (n, m) => { if (n >= lo && n <= up) go(n, m); });

// ---------- CALC and SOLVE ----------
class CalcPrompt extends Screen {
  constructor(row, calc) { super(); this.row = row; this.calc = calc; }
  enter(m) {
    const vs = varsIn(this.row);
    m.pop();
    const go = mm => { this.calc.edit(); this.calc.ed.load(this.row); this.calc.compute(mm); };
    if (!vs.length) { go(m); return; }
    ask(m, vs.map(v => ({ label: m.show(v), val: m.vars[v] || val(0) })), (vals, mm) => { vs.forEach((v, i) => { mm.vars[v] = vals[i]; }); mm.pop(); go(mm); mm.save(); }, true);
  }
}
function startSolve(m, row) {
  const eq = row.indexOf('='), L = eq < 0 ? row : row.slice(0, eq), R = eq < 0 ? ['0'] : row.slice(eq + 1), vs = varsIn(row);
  if (!vs.length) { m.top.fail && m.top.fail(new CalcError('Variable')); return; }
  const target = vs.includes('X') ? 'X' : vs[0], others = vs.filter(v => v !== target);
  let l, r; try { l = parse(L); r = parse(R); } catch (e) { m.top.fail ? m.top.fail(e) : m.push(new Message([e.message])); return; }
  ask(m, [...others.map(v => ({ label: m.show(v), val: m.vars[v] || val(0) })), { label: `Solve for ${m.show(target)}`, note: true, val: m.vars[target] || val(0) }], (vals, mm) => {
    others.forEach((v, i) => { mm.vars[v] = vals[i]; });
    const env = mm.env();
    const res = newton(x => { env.vars[target] = num(N.flt(x)); return real(evaluate(l, env)).f - real(evaluate(r, env)).f; }, real(vals[vals.length - 1]).f);
    mm.vars[target] = val(res.x); mm.ans(val(res.x)); mm.pop();
    mm.push(new Results([{ label: m.show(target), v: val(res.x) }, { label: 'L-R', v: val(res.lr) }])); mm.save();
  }, true);
}

// ---------- modes ----------
function matrixGrid(m, name, readonly) {
  const v = () => m.mats[name], isV = name[0] === 'V';
  const M = v(), cols = isV ? M.a.length : M.a[0].length;
  return new Grid({
    cols: [...Array(cols)].map((_, i) => String(i + 1)), rows: () => (isV ? 1 : M.a.length), tag: readonly ? (isV ? 'VCT' : 'MAT') : name,
    get: (r, c) => (isV ? M.a[c] : M.a[r][c]), set: (r, c, x) => { if (isV) M.a[c] = x; else M.a[r][c] = x; }, readonly,
    done: mm => mm.pop(),
  });
}
function defineMatrix(m, name) {
  const make = (r, c) => mm => { mm.mats[name] = name[0] === 'V' ? vct([...Array(c)].map(() => val(0))) : mat([...Array(r)].map(() => [...Array(c)].map(() => val(0)))); mm.closeMenus(); mm.push(matrixGrid(mm, name)); };
  if (name[0] === 'V') return m.push(new Menu('', [['2 Dimension', make(1, 2)], ['3 Dimension', make(1, 3)]], { cols: 1 }));
  if (isEx(m)) return m.push(pickN('Number of Rows?', 1, 4, (r, x) => x.push(pickN('Number of Columns?', 1, 4, (c, y) => make(r, c)(y)))));
  if (m.face.id === 'cw') return m.push(new Menu('', [1, 2, 3, 4].map(r => [`${r} Row${r > 1 ? 's' : ''}`, mm => mm.push(new Menu('', [1, 2, 3, 4].map(c => [`${r}×${c}`, make(r, c)])))])));
  return m.push(new Menu('', [[3, 3], [3, 2], [3, 1], [2, 3], [2, 2], [2, 1], [1, 3], [1, 2], [1, 1]].map(([r, c]) => [`${r}×${c}`, make(r, c)])));
}
const matNames = (m, k) => (hi(m) ? 'ABCD' : 'ABC').split('').map(c => `${k}${c}`);
const matMenu = (m, k) => {
  const names = matNames(m, k), pick = f => mm => mm.push(new Menu('', names.map(n => [n, x => f(x, n)]), { cols: 1 }));
  const items = [[isEx(m) ? (k === 'Mat' ? 'Define Matrix' : 'Define Vector') : hi(m) ? 'Define' : 'Dim', pick(defineMatrix)], [isEx(m) ? (k === 'Mat' ? 'Edit Matrix' : 'Edit Vector') : hi(m) ? 'Edit' : 'Data', pick((x, n) => { if (!x.mats[n]) return defineMatrix(x, n); x.closeMenus(); return x.push(matrixGrid(x, n)); })],
    ...names.map(n => [n, `i:${n}`]), [`${k}Ans`, `i:${k}Ans`]];
  return new Menu('', k === 'Mat' ? [...items, ...(isEx(m) ? [['Determinant', 'i:det('], ['Transposition', 'i:Trn('], ['Identity', 'i:Idn(']] : [['det', 'i:det('], ['Trn', 'i:Trn('], ['Idn', 'i:Idn(']])] : [...items, [isEx(m) ? 'Dot Product' : 'Dot', 'i:•'], ['Angle', 'i:Angle('], [isEx(m) ? 'Unit Vector' : 'UnitV', 'i:UnitV(']]);
};
function openMatrix(m, k) {
  m.root(new Calc(k === 'Mat' ? 'matrix' : 'vector'));
  if (!matNames(m, k).some(n => m.mats[n])) m.push(new Menu('', matNames(m, k).map(n => [n, x => defineMatrix(x, n)]), { cols: 1 }));
}

function openStat(m, preset) {
  const pick = t => mm => {
    if (mm.stat.type !== t) mm.stat = { type: t, rows: mm.stat.rows.map(r => [r[0], t ? r[1] ?? 0 : r[1], r[2] ?? 1]) };
    mm.closeMenus(); mm.root(new Calc('stat')); mm.push(statGrid(mm));
  };
  if (preset === 0) return pick(0)(m);
  const names = hi(m) ? ['1-Variable', '2-Var y=a+bx', '2-Var y=a+bx+cx²', '2-Var y=a+b•ln(x)', '2-Var y=a•e^(bx)', '2-Var y=a•b^x', '2-Var y=a•x^b', '2-Var y=a+b/x'].map(t => (isEx(m) ? t.replace('2-Var ', '') : t)) : REG;
  const items = names.map((n, i) => [n, pick(i)]);
  return m.push(new Menu('', preset === 1 ? items.slice(1) : items, { cols: 1 }));
}
function statGrid(m) {
  const S = m.stat, cols = [hi(m) ? 'x' : 'X', ...(S.type ? [hi(m) ? 'y' : 'Y'] : []), ...(m.set.freq ? ['Freq'] : [])];
  const idx = c => (c === 0 ? 0 : S.type && c === 1 ? 1 : 2);
  return new Grid({
    cols, tag: 'STAT', down: true, rows: () => Math.min(160, S.rows.length + 1),
    get: (r, c) => { const v = S.rows[r] && S.rows[r][idx(c)]; return v === undefined || v === null ? null : val(v); },
    set: (r, c, v) => { if (!S.rows[r]) S.rows[r] = [0, 0, 1]; S.rows[r][idx(c)] = real(v).f; },
    del: r => S.rows.splice(r, 1),
    done: (mm) => (mm.face.id === 'cw' ? mm.push(statResults(mm)) : mm.pop()),
    tools: mm => mm.push(isEx(mm) ? exStat(mm, true) : statResults(mm)),
  });
}
const ONE_V = ['x̄', 'Σx', 'Σx²', 'σx', 'sx', 'n', 'minX', 'Q₁', 'Med', 'Q₃', 'maxX'], TWO_V = ['x̄', 'Σx', 'Σx²', 'σx', 'sx', 'n', 'ȳ', 'Σy', 'Σy²', 'σy', 'sy', 'Σxy', 'minX', 'maxX', 'minY', 'maxY'];
const statList = names => mm => {
    try { const g = stats(mm.stat.rows, mm.stat.type); mm.closeMenus(); mm.push(new List(names.map(n => [mm.show(n), g(n)]))); } catch (e) { mm.closeMenus(); mm.push(new Message([e.message])); }
};
const regNames = t => (t === 2 ? ['ra', 'rb', 'rc'] : ['ra', 'rb', 'rr']);
const exStat = (m, grid) => { // OPTN in the Statistics app
  const t = m.stat.type, long = { Sum: 'Summation', Var: 'Variable', Reg: 'Regression', Distr: 'Norm Dist', MinMax: 'Min/Max' };
  return new Menu('', [['Select Type', mm => { mm.closeMenus(); openStat(mm); }], [grid ? 'Statistics Calc' : 'Data', mm => { mm.closeMenus(); if (grid) mm.pop(); else mm.push(statGrid(mm)); }],
    [t ? '2-Variable Calc' : '1-Variable Calc', statList(t ? TWO_V : ONE_V)], ...(t ? [['Regression Calc', statList(regNames(t))]] : []),
    ...(grid ? [] : statMenu(m).items.slice(2).map(([n, f]) => [long[n], f]))]);
};
function statResults() {
  const list = statList;
  return new Menu('', [['1-Var Results', list(ONE_V)], ['2-Var Results', (mm) => (mm.stat.type ? list(TWO_V)(mm) : list(ONE_V)(mm))],
    ['Reg Results', mm => (mm.stat.type ? list(mm.stat.type === 2 ? ['ra', 'rb', 'rc'] : ['ra', 'rb', 'rr'])(mm) : (mm.closeMenus(), mm.push(new Message(['1-Variable data has', 'no regression']))))],
    ['Statistics Calc', mm => { mm.root(new Calc('stat')); }], ['Clear All Data', mm => { mm.stat.rows.length = 0; mm.save(); mm.closeMenus(); }]]);
}
const statMenu = m => {
  const t = m.stat.type, sub = names => mm => mm.push(new Menu('', names.map(n => [m.show(n), `i:${n}`])));
  return new Menu('', [['Type', mm => { mm.closeMenus(); openStat(mm); }], ['Data', mm => { mm.closeMenus(); mm.push(statGrid(mm)); }],
    ['Sum', sub(t ? ['Σx²', 'Σx', 'Σy²', 'Σy', 'Σxy'] : ['Σx²', 'Σx'])], ['Var', sub(t ? ['n', 'x̄', 'σx', 'sx', 'ȳ', 'σy', 'sy'] : ['n', 'x̄', 'σx', 'sx'])],
    ...(t ? [['Reg', sub(t === 2 ? ['ra', 'rb', 'rc', 'x̂₁', 'x̂₂', 'ŷ'] : ['ra', 'rb', 'rr', 'x̂', 'ŷ'])]] : [['Distr', mm => mm.push(new Menu('', ['P(', 'Q(', 'R('].map(n => [n, `i:${n}`])))]]),
    ['MinMax', sub(t ? ['minX', 'maxX', 'minY', 'maxY'] : ['minX', 'maxX', 'Q₁', 'Med', 'Q₃'])]]);
};

function coefGrid(m, rows, cols, tag, solve) {
  const key = `${tag}${rows}x${cols.length}`, A = m.coef[key] ||= [...Array(rows)].map(() => cols.map(() => val(0)));
  return new Grid({
    cols, tag, rows: () => rows, get: (r, c) => A[r][c], set: (r, c, v) => { real(v); A[r][c] = v; },
    done: (mm, g) => { try { mm.push(solve(A.map(r => r.map(real)))); } catch (e) { g.err = e; } },
  });
}
const showSimul = n => A => {
  const s = simul(A);
  if (!s.x) return new Message([s.none ? 'No Solution' : 'Infinite Solution']);
  return new Results(s.x.map((x, i) => ({ label: ['X', 'Y', 'Z', 'T'][i], v: num(x) })));
};
const SUB = ['₁', '₂', '₃', '₄'];
const showPoly = m => A => {
  const r = poly(A[0]), items = r.map((v, i) => ({ label: r.length > 1 ? `X${SUB[i]}` : 'X', v }));
  if (A[0].length === 3 && m.face.id !== 'prg') {
    const [a, b, c] = A[0], x = N.div(N.neg(b), N.mul(N.int(2), a)), y = N.add(N.mul(N.add(N.mul(a, x), b), x), c), k = a.f > 0 ? 'Min' : 'Max';
    items.push({ label: `X-Value ${k}`, v: num(x) }, { label: `Y-Value ${k}`, v: num(y) });
  }
  return new Results(items);
};
const polyGrid = (m, d) => coefGrid(m, 1, 'abcde'.slice(0, d + 1).split(''), 'EQN', showPoly(m));
const simulGrid = (m, n) => coefGrid(m, n, [...'abcde'.slice(0, n + 1)], 'EQN', showSimul(n));
function openEqn(m) {
  if (isEx(m)) {
    m.root(new Menu('', [['Simul Equation', mm => mm.push(pickN(['Simul Equation', 'Number of Unknowns?'], 2, 4, (n, x) => x.push(simulGrid(x, n))))],
      ['Polynomial', mm => mm.push(pickN(['Polynomial', 'Degree?'], 2, 4, (n, x) => x.push(polyGrid(x, n))))]], { root: true })); return;
  }
  if (m.face.id !== 'cw') {
    const a = m.face.id === 'es' ? ['anX+bnY=cn', 'anX+bnY+cnZ=dn', 'aX²+bX+c=0', 'aX³+bX²+cX+d=0'] : ['anX+bnY=cn', 'anX+..cnZ=dn', 'anX+..dnT=en', 'aX²+bX+c=0', 'aX³+..+d=0'];
    const g = m.face.id === 'es' ? [x => simulGrid(x, 2), x => simulGrid(x, 3), x => polyGrid(x, 2), x => polyGrid(x, 3)] : [x => simulGrid(x, 2), x => simulGrid(x, 3), x => simulGrid(x, 4), x => polyGrid(x, 2), x => polyGrid(x, 3)];
    m.root(new Menu('', a.map((n, i) => [n, x => x.push(g[i](x))]), { cols: 1, root: true })); return;
  }
  m.root(new Menu('', [
    ['Simul Equation', mm => mm.push(new Menu('', [2, 3, 4].map(n => [`${n} Unknowns`, x => x.push(simulGrid(x, n))])))],
    ['Polynomial', mm => mm.push(new Menu('', [['ax²+bx+c', 2], ['ax³+bx²+cx+d', 3], ['ax⁴+bx³+cx²+dx+e'.replace('⁴', '^4'), 4]].map(([t, d]) => [t, x => x.push(polyGrid(x, d))])))],
    ['Solver', mm => mm.push(new Prompt([{ label: 'Eq', expr: true, val: mm.solver || [] }], ([r], x) => { x.solver = r; startSolve(x, r); }))],
  ], { root: true }));
}
function openInequality(m) {
  const types = d => mm => mm.push(new Menu('', ['>', '<', '≥', '≤'].map(t => [`${['', '', 'ax²+bx+c', 'ax³+bx²+cx+d', 'ax^4+…+e'.replace('…', '..')][d]}${t}0`, x => x.push(coefGrid(x, 1, 'abcde'.slice(0, d + 1).split(''), 'INEQ', A => {
    const s = inequality(A[0], t), le = t === '≥' || t === '≤' ? '≤' : '<', n = v => F.numRow(v, x.set.fmt);
    if (!s.length) return new Message(['No Solution']);
    if (!s[0][0] && !s[0][1]) return new Message(['All Real Numbers']);
    return new Results(s.map(([lo, up], i) => ({ label: s.length > 1 ? `Part ${i + 1}` : 'Solution', row: lo && up && lo === up ? ['X', '=', ...n(lo)] : !lo ? ['X', le, ...n(up)] : !up ? [...n(lo), le, 'X'] : [...n(lo), le, 'X', le, ...n(up)] })));
  }))])));
  m.root(isEx(m) ? pickN(['Polynomial', 'Inequality Degree?'], 2, 4, (d, x) => types(d)(x)) : new Menu('', [2, 3, 4].map(d => [`Degree ${d}`, types(d)]), { root: true }));
}
function openTable(m) {
  const X = m.show('X'), T = m.table, cw = m.face.id === 'cw';
  const build = (f, g, [a, b, s], mm) => {
    const [A, B, S] = [a, b, s].map(real);
    if (S.f === 0 || (B.f - A.f) / S.f < 0) throw new CalcError('Argument');
    const n = Math.floor((B.f - A.f) / S.f + 1e-9) + 1; if (n > 45) throw new CalcError('Range');
    const env = mm.env(), at = (r, x) => { env.vars.X = x; try { return evaluate(parse(r), env); } catch { return 'ERROR'; } };
    const data = [...Array(n)].map((_, i) => { const x = num(N.add(A, N.mul(S, N.int(i)))); return [x, at(f, x), ...(g && g.length ? [at(g, x)] : [])]; });
    mm.push(new Grid({ cols: [X, `f(${X})`, ...(g && g.length ? [`g(${X})`] : [])], rows: () => n, get: (r, c) => data[r][c], readonly: true, tag: null, done: q => q.pop() }));
  };
  const range = (f, g) => (_, mm) => ask(mm, ['Start', 'End', 'Step'].map((l, i) => ({ label: l, val: T.range[i] })), (v, x) => { T.range = v; x.save(); build(f, g, v, x); });
  const exprs = [{ label: `f(${X})`, expr: true, val: T.f }, ...(cw || m.set.gx ? [{ label: `g(${X})`, expr: true, opt: true, val: T.g }] : [])];
  const s = cw ? new Form(exprs, ([f, g], mm) => { if (!f || !f.length) throw new CalcError('Syntax'); T.f = f; T.g = g; range(f, g)(null, mm); }, 'Set Range') : new Prompt(exprs, ([f, g], mm) => { T.f = f; T.g = g; range(f, g)(null, mm); });
  m.root(s);
}
function openDist(m) {
  m.root(new Menu('', DIST.map(([n, fields, def, fn]) => [n, mm => ask(mm, fields.map((l, i) => ({ label: l, val: val(def[i]) })), (v, x) => x.push(new Results([{ label: n === 'Inverse Normal' ? 'xInv' : 'P', v: val(Number(fn(v.map(q => real(q).f)).toPrecision(11))) }])))]), { root: true }));
}
function openRatio(m) {
  m.root(new Menu('', [['A:B=X:D', ['A', 'B', 'D'], ([a, b, d]) => N.div(N.mul(a, d), b)], ['A:B=C:X', ['A', 'B', 'C'], ([a, b, c]) => N.div(N.mul(b, c), a)]].map(([t, f, fn]) => [t, mm => ask(mm, f.map(l => ({ label: l, val: val(1) })), (v, x) => x.push(new Results([{ label: 'X', v: num(fn(v.map(real))) }])))]), { root: true }));
}
function openMathBox(m) {
  const sim = (name, sides, label) => [name, mm => ask(mm, [{ label: name === 'Dice Roll' ? 'Dice' : 'Coins', val: val(1) }, { label: 'Attempts', val: val(100) }], ([d, n], x) => {
    const k = N.asInt(real(d)), t = N.asInt(real(n)); if (!(k >= 1 && k <= 3) || !(t >= 1 && t <= 250)) throw new CalcError('Argument');
    const lo = sides === 6 ? k : 0, hi = sides === 6 ? 6 * k : k, cnt = Array(hi + 1).fill(0);
    for (let i = 0; i < t; i++) { let s = 0; for (let j = 0; j < k; j++) s += sides === 6 ? 1 + Math.floor(Math.random() * 6) : Math.floor(Math.random() * 2); cnt[s]++; }
    const rows = cnt.map((c, s) => [s, c]).slice(lo);
    x.push(new Grid({ cols: [label, 'Freq', 'Rel Fr'], rows: () => rows.length, rowNames: false, readonly: true, get: (r, c) => val(c === 0 ? rows[r][0] : c === 1 ? rows[r][1] : rows[r][1] / t), done: q => q.pop() }));
  })];
  m.root(new Menu('', [sim('Dice Roll', 6, 'Sum'), sim('Coin Toss', 2, 'Heads')], { root: true }));
}
function openSheet(m) {
  const S = m.sheet, name = (r, c) => 'ABCDE'[c] + (r + 1), busy = new Set();
  const refs = row => { // join A,1,2 -> A12 and expand Sum(A1:A5)
    const out = [];
    for (let i = 0; i < row.length; i++) {
      const t = row[i];
      if (typeof t === 'object') { out.push({ k: t.k, s: t.s.map(refs) }); continue; }
      if (/^[A-E]$/.test(t) && /^\d$/.test(row[i + 1] || '')) { let n = t; while (/^\d$/.test(row[i + 1] || '') && n.length < 3) n += row[++i]; out.push(n); continue; }
      if (t === ':' && out.length) { out.push(':'); continue; }
      out.push(t);
    }
    for (let i = out.indexOf(':'); i > 0; i = out.indexOf(':')) {
      const [a, b] = [out[i - 1], out[i + 1]], list = [];
      if (typeof a !== 'string' || typeof b !== 'string' || !/^[A-E]\d/.test(a) || !/^[A-E]\d/.test(b)) throw new CalcError('Syntax');
      for (let c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) for (let r = +a.slice(1); r <= +b.slice(1); r++) list.push(String.fromCharCode(c) + r);
      if (!list.length) throw new CalcError('Range');
      const mean = out[i - 2] === 'Mean(';
      out.splice(i - 2, 4, ...(mean ? ['(', '1', '÷', ...String(list.length), ')', '×'] : []), '(', ...list.flatMap((x, k) => (k ? ['+', x] : [x])));
    }
    return out;
  };
  const cell = ref => {
    const row = S[ref]; if (!row) { if (+ref.slice(1) < 1 || +ref.slice(1) > 45) throw new CalcError('Range'); return val(0); }
    if (busy.has(ref)) throw new CalcError('Circular');
    busy.add(ref);
    try { const e = m.env(); e.cell = cell; return evaluate(parse(refs(row[0] === '=' ? row.slice(1) : row)), e); } finally { busy.delete(ref); }
  };
  const shift = (row, dr) => { const o = []; for (let i = 0; i < row.length; i++) { const t = row[i]; if (typeof t === 'object') { o.push({ k: t.k, s: t.s.map(x => shift(x, dr)) }); continue; } o.push(t); if (/^[A-E]$/.test(t) && /^\d$/.test(row[i + 1] || '')) { let n = ''; while (/^\d$/.test(row[i + 1] || '') && n.length < 2) n += row[++i]; o.push(...String(Math.max(1, +n + dr))); } } return o; };
  m.root(new Grid({
    cols: ['A', 'B', 'C', 'D', 'E'], rows: () => 45, down: true, expr: true, tag: null,
    get: (r, c) => { const k = name(r, c); if (!S[k]) return null; try { return cell(k); } catch { return 'ERROR'; } },
    raw: (r, c) => (S[name(r, c)] && S[name(r, c)][0] === '=' ? S[name(r, c)] : null),
    set: (r, c, row) => {
      if (!row.length) return;
      if (row[0] === '=') { parse(refs(row.slice(1))); S[name(r, c)] = row; } else S[name(r, c)] = F.valueRow(evaluate(parse(row), m.env()), { mode: 'norm', n: 2 }, 'std');
    },
    del: (r, c) => { delete S[name(r, c)]; }, exit: () => {},
    tools: (mm, g) => mm.push(new Menu('', [
      ['Fill Down', x => { x.closeMenus(); ask(x, [{ label: 'Rows', val: val(5) }], ([n], y) => { const k = name(g.r, g.c), src = S[k]; if (src) for (let i = 1; i < N.asInt(real(n)) && g.r + i < 45; i++) S[name(g.r + i, g.c)] = shift(clone(src), src[0] === '=' ? i : 0); y.pop(); y.save(); }); }],
      ['Sum(', 'i:Sum('], ['Mean(', 'i:Mean('], ['Range :', 'i::'],
      ['Clear Sheet', x => { Object.keys(S).forEach(k => delete S[k]); x.save(); x.closeMenus(); }],
    ])),
  }));
}

// ---------- programs ----------
const LINEAR = { 't:frac': '⌟', 't:mixed': '⌟', 't:sqrt': '√(', 't:cbrt': '³√(', 't:pow': '^(', 't:nroot': 'ˣ√(', xp: '^(', sq: '²', lg: 'log(', nl: 'ln(', exp: 'e^(', ten: '10^(', dms: '°' };
const progText = toks => toks.map(t => (t === 'neg' ? '-' : t === '°' ? '°' : t)).join('');
class ProgEdit extends Screen {
  constructor(name, m) { super(); this.name = name; this.t = [...(m.progs[name] || '')]; this.i = 0; this.lock = false; }
  get accepts() { return true; }
  store(m) { m.progs[this.name] = progText(this.t); m.save(); }
  lines() { // [start, end) index ranges, 16 columns wide
    const out = []; let s = 0, w = 0;
    this.t.forEach((t, i) => { const n = t === '\n' ? 1 : split(t).length; if (w + n > 16) { out.push([s, i]); s = i; w = 0; } w += n; if (t === '\n') { out.push([s, i + 1]); s = i + 1; w = 0; } });
    out.push([s, this.t.length]); return out;
  }
  key(a, m) {
    const put = s => { this.t.splice(this.i, 0, s); this.i++; };
    if (a === 'exe') put('\n');
    else if (LINEAR[a]) put(LINEAR[a]);
    else if (a.startsWith('store:')) { put('→'); put(a.slice(6)); }
    else if (a.startsWith('i:')) put(a.slice(2) === 'neg' ? '-' : a.slice(2));
    else if (a === 'del') { if (this.i) this.t.splice(--this.i, 1); }
    else if (a === 'left') this.i = Math.max(0, this.i - 1);
    else if (a === 'right') this.i = Math.min(this.t.length, this.i + 1);
    else if (a === 'up' || a === 'down') {
      const L = this.lines(), k = this.lineOf(L), to = L[k + (a === 'up' ? -1 : 1)];
      if (to) this.i = Math.min(to[0] + this.i - L[k][0], to[1] - (this.t[to[1] - 1] === '\n' ? 1 : 0));
    } else if (a === 'back' || a === 'ac' || a === 'mode' || a === 'file') { this.store(m); m.pop(); if (a === 'mode' || a === 'file') return false; } else return !m.isGlobal(a);
    this.store(m);
    return true;
  }
  lineOf(L) { let k = L.findIndex(([s, e]) => this.i >= s && this.i < e); return k < 0 ? L.length - 1 : k; }
  draw(l, m) {
    const L = this.lines(), k = this.lineOf(L), top = Math.max(0, Math.min(k - 1, L.length - 4));
    this.top = this.top === undefined || k < this.top || k > this.top + 3 ? top : this.top;
    L.slice(this.top, this.top + 4).forEach(([s, e], r) => {
      let x = 0;
      for (let i = s; i <= e; i++) {
        if (i === this.i && m.blink && this.top + r === k) l.rect(Math.max(0, x - 1), r * 8, 1, 7);
        if (i < e) x = l.text(x, r * 8, this.t[i] === '\n' ? '↵' : this.t[i]);
      }
    });
  }
  status() { return ['PRGM']; }
}
class ProgRun extends Screen {
  constructor(name, m) { super(); this.name = name; this.start(m); }
  get accepts() { return !!this.input; }
  start(m) {
    this.lines = []; this.done = false; this.err = null; this.input = null; this.wait = false;
    const e = m.env(); e.cplx = true; e.setFormat = (mode, n) => { m.set.fmt = { mode, n }; }; e.getkey = () => m.held || 0;
    e.dim = m.dim; this.env = e; this.gen = run(m.progs[this.name] || '', e, n => m.progs[n]);
    this.step(m);
  }
  add(o) { this.lines.push(o); if (this.lines.length > 60) this.lines.shift(); }
  step(m, v) {
    const t0 = Date.now(); this.live = true;
    try {
      for (let r = this.gen.next(v); ; r = this.gen.next()) {
        if (r.done) { this.live = false; this.done = true; if (r.value && r.value.last && !this.shown) this.add({ v: r.value.last }); break; }
        const e = r.value; this.shown = false;
        if (e.type === 'text') { this.add({ s: e.s }); if (e.wait) { this.wait = true; break; } } else if (e.type === 'show') { this.add({ v: e.v }); this.shown = true; this.wait = true; break; } else if (e.type === 'input') { this.add({ s: e.prompt === undefined ? `${e.name}?` : `${e.prompt}?` }); this.input = new Entry(); this.old = e.old || val(0); break; } else if (e.type === 'cls') { this.lines = []; this.fixed = {}; } else if (e.type === 'locate') { this.fixed = this.fixed || {}; const s = e.s ?? fit(real(e.v).f, 10); [...s].forEach((c, i) => { this.fixed[`${e.x + i},${e.y}`] = c; }); } else if (Date.now() - t0 > 12) { m.later(() => { if (m.top === this && this.live && !this.wait && !this.input) this.step(m); }); break; }
      }
    } catch (e) { this.live = false; this.done = true; if (!(e instanceof CalcError)) console.error(e); this.err = e; }
    m.vars.Ans = this.env.vars.Ans; m.dim = this.env.dim; m.set.angle = this.env.angle; m.save(); m.repaint();
  }
  key(a, m) {
    if (a === 'ac' || a === 'back') { if (this.input && this.input.on && a === 'ac') { this.input.on = false; return true; } m.pop(); return true; }
    if (this.err) { if (a === 'left' || a === 'right') { const e = new ProgEdit(this.name, m), p = this.err.pos; if (typeof p === 'number') { let n = 0; e.i = e.t.findIndex(t => { n += t.length; return n > p; }); if (e.i < 0) e.i = e.t.length; } m.pop(); m.push(e); } return true; }
    if (a === 'exe') {
      if (this.input) {
        try { const v = this.input.on ? this.input.take(m) : this.old; this.add({ v }); this.input = null; this.step(m, v); } catch (e) { this.err = e; }
      } else if (this.wait) { this.wait = false; this.step(m); } else if (this.done) this.start(m);
      return true;
    }
    if (this.input && this.input.key(a, m)) return true;
    return !m.isGlobal(a);
  }
  draw(l, m) {
    if (this.err) { errorLines(m, this.err).forEach((s, i) => l.text(1, i * 8, s)); return; }
    const L = this.input ? [...this.lines, { input: true }] : this.lines, tall = L.slice(-4);
    let y = 0;
    const rows = tall.map(o => (o.v ? F.valueRow(o.v, m.set.fmt, m.set.out === 'line' ? 'dec' : 'std') : null));
    const hs = tall.map((o, i) => (o.v ? (() => { const b = layout(rows[i], 'main', m.show); return b.a + b.d + 2; })() : 8));
    let from = 0; while (hs.slice(from).reduce((s, h) => s + h, 0) > 33 && from < tall.length - 1) from++;
    tall.slice(from).forEach((o, i) => {
      const h = hs[from + i];
      if (o.input) { if (this.input.on) drawEditor(l, m, this.input.ed, 0, y, l.w, 8, 'main'); else drawRowRight(l, m, F.valueRow(this.old, m.set.fmt, 'dec'), 'main', y + 7); } else if (o.v) { const b = layout(rows[from + i], 'main', m.show); b.draw(l, Math.max(0, l.w - b.w), y + b.a); } else l.text(0, y, o.s);
      y += h;
    });
    Object.entries(this.fixed || {}).forEach(([k, c]) => { const [x, r] = k.split(',').map(Number); l.rect((x - 1) * 6, (r - 1) * 8, 6, 8, 0); l.text((x - 1) * 6, (r - 1) * 8, c); });
  }
  status() { return ['PRGM', this.wait ? 'Disp' : this.live && !this.input ? '■' : null]; }
}
class ProgList extends Screen {
  constructor(mode) { super(); this.mode = mode; this.sel = 0; }
  names(m) { return Object.keys(m.progs).sort(); }
  key(a, m) {
    const n = this.names(m), name = n[this.sel];
    if (this.confirm) { if (a === 'exe') { delete m.progs[this.confirm]; m.save(); this.sel = 0; } this.confirm = null; return true; }
    if (a === 'up') this.sel = Math.max(0, this.sel - 1); else if (a === 'down') this.sel = Math.min(n.length - 1, this.sel + 1);
    else if (a === 'exe' && name) { if (this.mode === 'run') m.push(new ProgRun(name, m)); else if (this.mode === 'edit') m.push(new ProgEdit(name, m)); else this.confirm = name; }
    else if (/^i:[A-Z]$/.test(a)) { const i = n.findIndex(x => x.startsWith(a[2])); if (i >= 0) this.sel = i; }
    else if (a === 'back' || a === 'ac') m.pop();
    else return !m.isGlobal(a);
    return true;
  }
  draw(l, m) {
    if (this.confirm) { l.text(0, 0, 'Delete Program?'); l.text(0, 8, this.confirm); l.text(0, 16, 'Yes:[EXE]'); l.text(0, 24, 'No :[EXIT]'); return; }
    const n = this.names(m), top = Math.max(0, Math.min(this.sel - 1, n.length - 3));
    l.text(0, 0, { run: 'Program List', edit: 'Edit Program', delete: 'Delete Program' }[this.mode]);
    if (!n.length) { l.text(0, 12, 'No programs yet'); return; }
    n.slice(top, top + 3).forEach((s, i) => { l.text(1, 9 + i * 8 - (i ? 0 : 0), s); if (top + i === this.sel) l.invert(0, 8 + i * 8, l.w, 8); });
  }
  status() { return ['PRGM', '▼▲']; }
}
class ProgName extends Screen {
  constructor() { super(); this.s = ''; }
  enter(m) { m.alphaLock = true; }
  key(a, m) {
    if (/^i:[A-Z0-9.+\-×÷]$/.test(a) && this.s.length < 12) this.s += a[2];
    else if (a === 'i: ' && this.s.length < 12) this.s += ' ';
    else if (a === 'del') this.s = this.s.slice(0, -1);
    else if (a === 'exe') { const n = this.s.trim(); if (n) { m.alphaLock = false; if (m.progs[n] === undefined) m.progs[n] = ''; m.pop(); m.push(new ProgEdit(n, m)); } } else if (a === 'back' || a === 'ac') { m.alphaLock = false; m.pop(); } else return !m.isGlobal(a);
    return true;
  }
  draw(l, m) { l.text(0, 0, 'File Name?'); const x = l.text(0, 12, `[${this.s}`); if (m.blink) l.rect(x, 12, 1, 7); l.text(74, 12, ']'); }
  status() { return ['PRGM']; }
}
const progMenu = () => new Menu('', [['NEW', m => m.push(new ProgName())], ['RUN', m => m.push(new ProgList('run'))], ['EDIT', m => m.push(new ProgList('edit'))], ['DELETE', m => m.push(new ProgList('delete'))]], { cols: 1, root: true });

const words = (...w) => w.map(x => [x.trim(), `i:${x}`]);
const HYP = ['sinh(', 'cosh(', 'tanh(', 'sinh⁻¹(', 'cosh⁻¹(', 'tanh⁻¹('];
const push = (t, items, o) => [t, m => m.push(new Menu('', items, o))];
const kNo = n => `i:k${String(n).padStart(2, '0')}`, cNo = n => `i:c${String(n).padStart(2, '0')}`;
const CONST_EX = [['Universal', 6, 9, 28, 32, 33, 37, 39], ['Electromagnetic', 7, 8, 23, 34, 36], ['Atomic&Nuclear', 1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21], ['Physico-Chem', 17, 22, 24, 25, 26, 27, 29, 30, 31], ['Adopted Values', 35, 40], ['Other', 38]];
const CONV_EX = [['Length', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 17, 18], ['Area', 11, 12], ['Volume', 13, 14, 15, 16], ['Mass', 21, 22, 23, 24], ['Velocity', 19, 20], ['Pressure', 25, 26, 27, 28, 31, 32, 35, 36], ['Energy', 33, 34, 39, 40], ['Power', 29, 30], ['Temperature', 37, 38]];
const exPick = (list, name, code) => list.map(([t, ...n]) => push(t, n.map(i => [name(i), code(i)])));
const constMenu = () => CONSTANTS.map((c, i) => [`${String(i + 1).padStart(2, '0')} ${c[2]}`, `i:k${String(i + 1).padStart(2, '0')}`]);
const convMenu = () => CONVERSIONS.map((c, i) => [c[0], `i:c${String(i + 1).padStart(2, '0')}`]);

const CATALOG = m => {
  const k = m.top.kind, extra = k === 'cplx' ? [push('Complex', words('Arg(', 'Conjg(', 'ReP(', 'ImP(', '∠'))] : k === 'base' ? null : k === 'matrix' ? [['Matrix', x => x.push(matMenu(x, 'Mat'))]] : k === 'vector' ? [['Vector', x => x.push(matMenu(x, 'Vct'))]] : k === 'stat' ? [['Statistics', x => x.push(statMenu(x))]] : [];
  if (k === 'base') return [push('Logic Operation', words('and', 'or', 'xor', 'xnor', 'Not(', 'neg('))];
  return [...extra,
    push('Func Analysis', [['Derivative', 't:diff'], ['Integration', 't:int'], ['Summation', 't:sum'], ['Product', 't:prod'], ['Remainder', 'i:÷R'], ['Logarithm(logab)', 't:logb'], ['Logarithm(log)', 'i:log('], ['Natural Log', 'i:ln(']]),
    push('Probability', [['%', 'i:%'], ['Factorial(!)', 'i:!'], ['Permutation(P)', 'i:nPr'], ['Combination(C)', 'i:nCr'], ['Random Number', 'i:Ran#'], ['Random Integer', 'i:RanInt(']]),
    push('Numeric Calc', [['Absolute Value', 't:abs'], ['GCD', 'i:GCD('], ['LCM', 'i:LCM('], ['Integer Part', 'i:Int('], ['Largest Integer', 'i:Intg('], ['Round Off', 'i:Rnd(']]),
    push('Angle/Coord/Sexa', [['Degrees', 'i:ᵈ'], ['Radians', 'i:ʳ'], ['Gradians', 'i:ᵍ'], ['Rect to Polar', 'i:Pol('], ['Polar to Rect', 'i:Rec('], ['Deg,Min,Sec', 'dms']]),
    push('Hyperbolic/Trig', [...words(...HYP), ...words('sin(', 'cos(', 'tan(', 'sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(')]),
    push('Engineer Symbol', [['milli m', 'i:s:m'], ['micro μ', 'i:s:μ'], ['nano n', 'i:s:n'], ['pico p', 'i:s:p'], ['femto f', 'i:s:f'], ['kilo k', 'i:s:k'], ['mega M', 'i:s:M'], ['giga G', 'i:s:G'], ['tera T', 'i:s:T'], ['peta P', 'i:s:P']]),
    push('Sci Constants', constMenu()), push('Unit Conversions', convMenu()),
    push('Other', [['Ans', 'i:Ans'], ['PreAns', 'i:PreAns'], ['π', 'i:π'], ['e', 'i:e'], ['√', 't:sqrt'], ['Cube Root', 't:cbrt'], ['Reciprocal', 'i:⁻¹'], ['Power', 't:pow']])];
};
const setFmt = (mode, n) => m => { m.set.fmt = { mode, n }; m.save(); m.closeMenus(); };
const setKey = (k, v) => m => { m.set[k] = v; m.save(); m.closeMenus(); };
const isSet = (k, v) => m => m.set[k] === v;
const fmtPick = mode => m => m.push(new Pick(`${mode === 'fix' ? 'Fix' : 'Sci'} 0~9?`, 1, setFmtN(mode)));
const setFmtN = mode => (n, m) => { m.set.fmt = { mode, n }; m.save(); m.closeMenus(); };
const resetItems = [
  ['Settings', m => { m.set = defaults(m.face); m.save(); m.closeMenus(); }],
  ['Variable Memory', m => { m.vars = {}; m.save(); m.closeMenus(); }],
  ['Initialize All', m => { m.wipe(); }],
];
const SETTINGS = [
  push('Calc Settings', [
    push('Input/Output', [['MathI/MathO', setKey('out', 'math'), isSet('out', 'math')], ['MathI/DecimalO', setKey('out', 'line'), isSet('out', 'line')]]),
    push('Angle Unit', [['Degree', setKey('angle', 'D'), isSet('angle', 'D')], ['Radian', setKey('angle', 'R'), isSet('angle', 'R')], ['Gradian', setKey('angle', 'G'), isSet('angle', 'G')]]),
    push('Number Format', [['Fix', fmtPick('fix')], ['Sci', fmtPick('sci')], ['Norm 1', setFmt('norm', 1), m => m.set.fmt.mode === 'norm' && m.set.fmt.n === 1], ['Norm 2', setFmt('norm', 2), m => m.set.fmt.mode === 'norm' && m.set.fmt.n === 2]]),
    push('Fraction Result', [['Mixed Fraction', setKey('frac', 'mixed'), isSet('frac', 'mixed')], ['Improper Fraction', setKey('frac', 'improper'), isSet('frac', 'improper')]]),
    push('Complex Result', [['a+bi', setKey('polar', false), isSet('polar', false)], ['r∠θ', setKey('polar', true), isSet('polar', true)]]),
  ]),
  push('Statistics', [['Frequency On', setKey('freq', true), isSet('freq', true)], ['Frequency Off', setKey('freq', false), isSet('freq', false)]]),
  push('Reset', resetItems),
];
const onOff = k => [['On', setKey(k, true)], ['Off', setKey(k, false)]];
const SETUP_EX = [
  push('Input/Output', [['MathI/MathO', setKey('out', 'math')], ['MathI/DecimalO', setKey('out', 'line')]]),
  push('Angle Unit', [['Degree', setKey('angle', 'D')], ['Radian', setKey('angle', 'R')], ['Gradian', setKey('angle', 'G')]]),
  push('Number Format', [['Fix', fmtPick('fix')], ['Sci', fmtPick('sci')], ['Norm', m => m.push(pickN('Norm', 1, 2, (n, x) => setFmtN('norm')(n, x)))]]),
  push('Fraction Result', [['ab/c', setKey('frac', 'mixed')], ['d/c', setKey('frac', 'improper')]]),
  push('Complex', [['a+bi', setKey('polar', false)], ['r∠θ', setKey('polar', true)]]),
  push('Statistics', [['Frequency On', setKey('freq', true)], ['Frequency Off', setKey('freq', false)]]),
  push('Table', [['f(x)', setKey('gx', false)], ['f(x),g(x)', setKey('gx', true)]]),
  push('Verify', onOff('verify')),
];
const ENGSYM = ['m', 'μ', 'n', 'p', 'f', 'k', 'M', 'G', 'T', 'P'].map((c, i) => [`${c} (${['milli', 'micro', 'nano', 'pico', 'femto', 'kilo', 'mega', 'giga', 'tera', 'peta'][i]})`, `i:s:${c}`]);
const OPTN = m => { // the EX option menu depends on the open app
  const k = m.top.kind, common = [push('Hyperbolic Func', words(...HYP)), push('Angle Unit', [['°', 'i:ᵈ'], ['r', 'i:ʳ'], ['g', 'i:ᵍ']]), push('Engineer Symbol', ENGSYM)];
  if (k === 'base') return new Menu('', words('and', 'or', 'xor', 'xnor', 'Not(').concat([['Neg(', 'i:neg(']]));
  if (k === 'cplx') return new Menu('', [['Argument', 'i:Arg('], ['Conjugate', 'i:Conjg('], ['Real Part', 'i:ReP('], ['Imaginary Part', 'i:ImP('], ['▸r∠θ', x => { x.set.polar = true; x.closeMenus(); }], ['▸a+bi', x => { x.set.polar = false; x.closeMenus(); }], ...common]);
  if (k === 'matrix' || k === 'vector') { const q = matMenu(m, k === 'matrix' ? 'Mat' : 'Vct'); q.items.push(...common); return q; }
  if (k === 'stat') { const q = exStat(m); q.items.push(...common); return q; }
  return new Menu('', common);
};
const SETUP = [
  ['MthIO', setKey('out', 'math')], ['LineIO', setKey('out', 'line')], ['Deg', setKey('angle', 'D')], ['Rad', setKey('angle', 'R')], ['Gra', setKey('angle', 'G')],
  ['Fix', fmtPick('fix')], ['Sci', fmtPick('sci')], ['Norm', m => m.push(new Pick('Norm 1~2?', 1, (n, x) => { if (n === 1 || n === 2) setFmtN('norm')(n, x); }))],
  ['ab/c', setKey('frac', 'mixed')], ['d/c', setKey('frac', 'improper')], push('CMPLX', [['a+bi', setKey('polar', false)], ['r∠θ', setKey('polar', true)]], { cols: 1 }),
  ['STAT', m => m.push(new Menu('', [['Freq ON', setKey('freq', true)], ['Freq OFF', setKey('freq', false)]], { cols: 1 }))],
];
const FUNCTION = [
  push('MATH', [['∫dX', 't:int'], ['d/dX', 't:diff'], ['Σ(', 't:sum'], ...words('Pol(', 'Rec(', 'Ran#', 'RanInt(', '!', 'nPr', 'nCr', 'Abs(', 'Int(', 'Frac(', 'Intg('), ['logab', 't:logb'], ['x³', 'i:³'], ...words(...HYP)]),
  push('COMPLX', words('Arg(', 'Conjg(', 'ReP(', 'ImP(')),
  push('PROG', [...words('?', '→', '⇒', 'Goto ', 'Lbl ', 'Isz ', 'Dsz ', 'If ', 'Then ', 'Else ', 'IfEnd', 'For ', ' To ', ' Step ', 'Next', 'While ', 'WhileEnd', 'Do', 'LpWhile ', 'Break', 'Return', 'Stop', '=', '≠', '>', '<', '≥', '≤', ' And ', ' Or ', 'Cls', 'Locate ', 'Getkey', '◢', ':', '"')]),
  ['CONST', m => m.act2('const')], push('ANGLE', [['°', 'i:ᵈ'], ['r', 'i:ʳ'], ['g', 'i:ᵍ'], ...words('Deg', 'Rad', 'Gra')]), ['CLR', m => m.act2('clr')], ['STAT', m => { if (m.top0().kind === 'stat') m.push(statMenu(m)); }],
  ['MATRIX', m => m.push(matMenu(m, 'Mat'))],
];

const defaults = f => ({ out: 'math', angle: 'D', fmt: { mode: 'norm', n: 1 }, frac: 'improper', polar: false, freq: false, verify: false, gx: f.id === 'es' || f.id === 'ex' });
const SAMPLES = {
  'QUADRATIC': '"A"?→A:"B"?→B:"C"?→C\nB²-4A×C→D\nIf D<0\nThen "NO REAL ROOT"\nElse (-B+√(D))÷(2A)◢\n(-B-√(D))÷(2A)◢\nIfEnd',
  'PRIME TEST': '"N"?→N\n2→K\nWhile K²≤N\nIf Frac(N÷K)=0:Then "DIVIDES BY":K◢\nReturn:IfEnd\nK+1→K\nWhileEnd\n"PRIME"',
};

export class Machine {
  constructor(face, saved, hooks) {
    this.face = face; this.hooks = hooks; this.lcd = new LCD(face.lcd.cols, face.lcd.rows);
    this.show = makeShow(face, CONSTANTS, CONVERSIONS); this.blink = true; this.off = false; this.held = 0;
    this.reset(); if (saved) this.restore(saved);
    this.boot();
  }
  reset() {
    this.vars = {}; this.mats = {}; this.funcs = {}; this.set = defaults(this.face); this.stat = { type: 0, rows: [] }; this.sheet = {}; this.dim = undefined;
    this.table = { f: null, g: null, range: [val(1), val(5), val(1)] }; this.coef = {}; this.history = []; this.progs = this.face.id === 'prg' ? { ...SAMPLES } : {}; this.solver = null;
    this.shift = this.alpha = this.alphaLock = false; this.pending = null;
  }
  wipe() { this.reset(); this.save(); this.boot(); }
  boot() { this.stack = [this.face.start === 'home' ? new Home() : new Calc()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  top0() { return [...this.stack].reverse().find(s => !(s instanceof Menu)) || this.top; }
  push(s) { this.stack.push(s); if (s.enter) s.enter(this); }
  pop() { if (this.stack.length > 1) this.stack.pop(); }
  root(s) { this.stack = this.face.id === 'cw' ? [this.stack[0] instanceof Home ? this.stack[0] : new Home(), s] : [s]; if (s.enter) s.enter(this); }
  closeMenus() { while (this.stack.length > 1 && (this.top instanceof Menu || this.top instanceof Pick) && !(this.top.opt && this.top.opt.root)) this.stack.pop(); }
  ans(v) { this.vars.PreAns = this.vars.Ans; this.vars.Ans = v; }
  env() { const m = this; return { vars: this.vars, mats: this.mats, funcs: this.funcs, angle: this.set.angle, cplx: !!this.face.allComplex, dim: this.dim, round: f => F.roundTo(f, m.set.fmt) }; }
  later(f) { this.hooks.later(f); }
  repaint() { this.hooks.repaint(); }

  open(name) {
    this.app = name;
    const calc = k => () => this.root(new Calc(k));
    ({ Calculate: calc('comp'), Complex: calc('cplx'), 'Base-N': calc('base'), Matrix: () => openMatrix(this, 'Mat'), Vector: () => openMatrix(this, 'Vct'), Statistics: () => openStat(this),
      Distribution: () => openDist(this), Spreadsheet: () => openSheet(this), Table: () => openTable(this), Equation: () => openEqn(this), Inequality: () => openInequality(this), Ratio: () => openRatio(this), 'Math Box': () => openMathBox(this),
      SD: () => openStat(this, 0), REG: () => openStat(this, 1), PROG: () => this.root(progMenu()) })[name]();
  }
  modeMenu() {
    const o = n => m => { m.stack = [m.stack[0]]; m.open(n); };
    if (isEx(this)) return new IconMenu();
    const L = this.face.id === 'es' ? [['COMP', 'Calculate'], ['CMPLX', 'Complex'], ['STAT', 'Statistics'], ['BASE-N', 'Base-N'], ['EQN', 'Equation'], ['MATRIX', 'Matrix'], ['TABLE', 'Table'], ['VECTOR', 'Vector'], ['INEQ', 'Inequality'], ['RATIO', 'Ratio'], ['DIST', 'Distribution']]
      : [['COMP', 'Calculate'], ['BASE-N', 'Base-N'], ['SD', 'SD'], ['REG', 'REG'], ['PROG', 'PROG'], ['TABLE', 'Table'], ['EQN', 'Equation'], ['MATRIX', 'Matrix'], ['MEMORY', null]];
    return new Menu('', L.map(([n, k]) => [n, k ? o(k) : m => m.push(new Menu('', resetItems, { cols: 1 }))]));
  }
  isGlobal(a) { return ['home', 'mode', 'setup', 'settings', 'on', 'off', 'catalog', 'function', 'variable', 'clr', 'const', 'conv', 'file', 'fmla', 'shift', 'matmenu', 'vctmenu', 'statmenu', 'cplxmenu', 'basemenu', 'hyp', 'drg', 'sto', 'rcl', 'tools', 'qr'].includes(a); }

  press(k) { // k is a key tuple from the face
    const [, , , , act, , sh, , al] = k;
    if (this.off) { if (act === 'on' || (this.face.id === 'prg' && act === 'ac')) { this.off = false; this.boot(); } return; }
    if (act === 'shift') { this.shift = !this.shift; this.alpha = false; return; }
    if (act === 'alpha' && !this.shift) { this.alpha = !this.alpha; if (this.alphaLock) { this.alphaLock = this.alpha = false; } return; }
    const s = this.shift, a = this.alpha || this.alphaLock;
    this.shift = this.alpha = false;
    const code = s ? sh ?? act : a ? al ?? act : act;
    if (this.pending) { // STO / RCL wait for a letter
      const p = this.pending, v = al && /^i:[A-Z]$/.test(al) ? al[2] : null; this.pending = null;
      if (v) { this.act(`${p}:${v}`); return; }
      if (act === 'ac') return;
    }
    if (code) this.act(code);
  }
  act(a) {
    this.blink = true;
    if (this.top.key(a, this)) return;
    this.act2(a);
  }
  act2(a) {
    const menu = (items, o) => this.push(new Menu('', items, o));
    switch (a) {
      case 'home': this.boot(); break;
      case 'mode': this.closeMenus(); if (this.top instanceof IconMenu) break; this.push(this.modeMenu()); break;
      case 'setup': this.closeMenus(); if (this.top instanceof IconMenu) this.pop(); menu(isEx(this) ? SETUP_EX : SETUP); break;
      case 'settings': this.closeMenus(); menu(SETTINGS); break;
      case 'on': this.closeMenus(); if (this.face.id === 'cw') this.act('ac'); else this.boot(); break;
      case 'off': this.off = true; this.shift = this.alpha = false; break;
      case 'back': this.pop(); break;
      case 'ac': this.closeMenus(); break;
      case 'sto': this.pending = 'store'; break;
      case 'rcl': this.pending = 'recall'; break;
      case 'alock': this.alphaLock = !this.alphaLock; break;
      case 'qr': if (this.hooks.graph) this.hooks.graph(); break; // the maker's QR code opens an online graph; here the graph is built in
      case 'hyp': if (this.top.accepts) menu(words(...HYP)); break;
      case 'drg': if (this.top.accepts) menu([['°', 'i:ᵈ'], ['r', 'i:ʳ'], ['g', 'i:ᵍ']]); break;
      case 'const': case 'conv': {
        if (!this.top0().accepts) break;
        const c = a === 'const';
        if (isEx(this)) { menu(c ? exPick(CONST_EX, i => `${CONSTANTS[i - 1][0]} ${CONSTANTS[i - 1][2]}`, kNo) : exPick(CONV_EX, i => CONVERSIONS[i - 1][0], cNo)); break; }
        this.push(new Pick(c ? ['CONSTANT', 'Number 01~40?'] : ['CONVERSION', 'Number 01~40?'], 2, (n, m) => { if (n < 1 || n > 40) { m.pop(); return; } m.closeMenus(); m.act(`i:${c ? 'k' : 'c'}${String(n).padStart(2, '0')}`); })); break;
      }
      case 'clr': menu(resetItems, { cols: 1 }); break;
      case 'matmenu': if (this.top.kind === 'matrix') this.push(matMenu(this, 'Mat')); break;
      case 'vctmenu': if (this.top.kind === 'vector') this.push(matMenu(this, 'Vct')); break;
      case 'statmenu': if (this.top.kind === 'stat') this.push(statMenu(this)); break;
      case 'cplxmenu': if (this.top.kind === 'cplx') menu([['Arg', 'i:Arg('], ['Conjg', 'i:Conjg('], ['▸r∠θ', m => { m.set.polar = true; m.closeMenus(); }], ['▸a+bi', m => { m.set.polar = false; m.closeMenus(); }]], { cols: 1 }); break;
      case 'basemenu': if (this.top.kind === 'base') menu(words('and', 'or', 'xor', 'xnor', 'Not(', 'neg(')); break;
      case 'catalog': if (this.top.accepts) menu(CATALOG(this)); break;
      case 'variable': this.varMenu(); break;
      case 'function': if (this.face.id === 'prg') { if (this.top.accepts) menu(FUNCTION); } else this.funcMenu(); break;
      case 'recalllist': this.push(new VarList()); this.pending = 'recall'; break;
      case 'tools': if (isEx(this)) { if (this.top.accepts) this.push(OPTN(this)); } else if (this.top instanceof Calc) {
        const k = this.top.kind;
        if (k === 'matrix' || k === 'vector') this.push(matMenu(this, k === 'matrix' ? 'Mat' : 'Vct'));
        else if (k === 'stat') this.push(statResults());
        else menu([[this.set.verify ? 'Verify Off' : 'Verify On', m => { m.set.verify = !m.set.verify; m.save(); m.closeMenus(); }]]);
      } break;
      case 'file': this.root(progMenu()); this.push(new ProgList('run')); break;
      case 'fmla': menu(FORMULAS.map(([n, t]) => [n, m => { m.root(new Calc()); const c = m.top; c.ed.load(lex(t)); m.push(new CalcPrompt(c.ed.value(), c)); }]), { cols: 1 }); break;
      default: break;
    }
  }
  varMenu() {
    const m = this, calc = this.top instanceof Calc ? this.top : null, can = this.top.accepts;
    const text = v => { const x = m.vars[v]; return !x ? '0' : isReal(x) ? fit(x.r.f, 11) : `${fit(x.r.f, 5)}+${fit(x.i.f, 5)}i`; };
    this.push(new Menu('', ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'Z'].map(v => [`${m.show(v)}=${text(v)}`, x => x.push(new Menu('', [
      ...(can ? [['Recall', `i:${v}`]] : []), ...(calc ? [['Store', y => { y.closeMenus(); calc.key(`store:${v}`, y); }]] : []),
      ['Edit', y => { y.closeMenus(); y.push(new Prompt([{ label: m.show(v), val: m.vars[v] || val(0) }], ([q], z) => { z.vars[v] = q; z.save(); z.pop(); })); }],
    ]))])));
  }
  funcMenu() {
    const def = k => m => { m.closeMenus(); m.push(new Prompt([{ label: `${k}(x)`, expr: true, val: m.funcs[k] || [] }], ([r], x) => { x.funcs[k] = r; x.save(); x.pop(); })); };
    this.push(new Menu('', [...(this.top.accepts ? [['f(x)', 'i:f('], ['g(x)', 'i:g(']] : []), ['Define f(x)', def('f')], ['Define g(x)', def('g')]]));
  }

  // Used by the pages around the calculator.
  graphable() { // rows holding X: what is on the display, else the defined functions
    const c = this.top0(), has = r => JSON.stringify(r || '').includes('"X"'), row = c instanceof Calc ? c.ed.value() : [], cut = row.indexOf('=');
    if (has(row) && c.kind === 'comp' && !row.includes(':')) return cut < 0 ? [row] : [row.slice(0, cut), row.slice(cut + 1)];
    const t = this.top0() instanceof Calc ? [] : [this.table.f, this.table.g].filter(has); return t.length ? t : [this.funcs.f, this.funcs.g].filter(has);
  }
  recall(h) { // puts a line from the history back on the display
    const same = this.top0() instanceof Calc && this.top0().kind === h.kind;
    this.off = false;
    if (same) while (this.top !== this.top0()) this.stack.pop(); else this.root(new Calc(h.kind));
    const c = this.top; if (h.base) c.base = h.base; c.edit(); c.ed.load(h.row); c.h = -1;
  }
  formula(text) { this.off = false; this.root(new Calc()); const c = this.top; c.ed.load(lex(text)); this.push(new CalcPrompt(c.ed.value(), c)); }
  runProgram(name) { this.off = false; this.root(progMenu()); this.push(new ProgList('run')); this.push(new ProgRun(name, this)); }

  draw() { this.lcd.clear(); if (!this.off) this.top.draw(this.lcd, this); return this.lcd; }
  indicators() {
    if (this.off) return [];
    const s = this.set, own = (this.top0().status ? this.top0().status(this) : []).concat(this.top !== this.top0() && this.top.status ? this.top.status(this) : []);
    const has = x => own.includes(x);
    return [
      [0.01, this.shift ? 'S' : '', true], [0.055, this.alpha || this.alphaLock ? 'A' : '', true], [0.105, this.vars.M && this.vars.M.r.f !== 0 ? 'M' : ''],
      [0.15, this.pending ? (this.pending === 'store' ? 'STO' : 'RCL') : ''], [0.25, own.find(x => x && !['▼▲', 'Disp', 'Math', '■'].includes(x)) || ''],
      [0.46, s.angle, true], [0.53, s.fmt.mode === 'fix' ? 'FIX' : s.fmt.mode === 'sci' ? 'SCI' : ''], [0.64, has('Math') ? (isEx(this) ? '√▯' : 'Math') : ''], [0.78, has('▼▲') ? '▼▲' : ''], [0.88, has('Disp') ? 'Disp' : has('■') ? '■' : ''],
    ].filter(x => x[1]);
  }

  save() { this.hooks.save(this.snapshot()); }
  snapshot() {
    const v = x => (!x ? null : x.t === 'n' ? { n: [x.r.f, x.i.f] } : { t: x.t, a: x.a.map(r => (Array.isArray(r) ? r.map(v) : v(r))) });
    const all = o => Object.fromEntries(Object.entries(o).filter(([, x]) => x).map(([k, x]) => [k, v(x)]));
    return { vars: all(this.vars), mats: all(this.mats), funcs: Object.fromEntries(Object.entries(this.funcs).map(([k, r]) => [k, clone(r)])), set: this.set, stat: this.stat, sheet: Object.fromEntries(Object.entries(this.sheet).map(([k, r]) => [k, clone(r)])), progs: this.progs, history: this.history.map(h => ({ ...h, row: clone(h.row), out: h.out && clone(h.out) })) };
  }
  restore(s) {
    const v = x => (!x ? undefined : x.n ? num(N.fromSigned(x.n[0]), N.fromSigned(x.n[1])) : { t: x.t, a: x.a.map(r => (Array.isArray(r) ? r.map(v) : v(r))) });
    const all = o => Object.fromEntries(Object.entries(o || {}).map(([k, x]) => [k, v(x)]));
    this.vars = all(s.vars); this.mats = all(s.mats); this.funcs = s.funcs || {}; Object.assign(this.set, s.set); this.stat = s.stat || this.stat; this.sheet = s.sheet || {}; if (s.progs) this.progs = s.progs; this.history = Array.isArray(s.history) ? s.history : [];
  }
}
export { compile };
