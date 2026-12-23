// Structured expression editor: rows of tokens and templates with one cursor.
export const SLOTS = { frac: 2, mixed: 3, sqrt: 1, cbrt: 1, nroot: 2, pow: 1, abs: 1, logb: 2, int: 3, diff: 2, sum: 3, prod: 3 };
const UP = { frac: { 1: 0 }, mixed: { 2: 1, 0: 1 }, int: { 1: 2, 0: 2 }, sum: { 1: 0, 0: 2 }, prod: { 1: 0, 0: 2 }, nroot: { 1: 0 }, logb: { 0: 1 }, diff: { 1: 0 } };
const DOWN = { frac: { 0: 1 }, mixed: { 1: 2, 0: 2 }, int: { 2: 1, 0: 1 }, sum: { 2: 0, 0: 1 }, prod: { 2: 0, 0: 1 }, nroot: { 0: 1 }, logb: { 1: 0 }, diff: { 0: 1 } };

export const clone = row => row.map(t => (typeof t === 'string' ? t : { k: t.k, s: t.s.map(clone) }));
const link = (row, up = null) => {
  row.up = up;
  row.forEach(t => { if (typeof t === 'object') { t.in = row; t.s.forEach((r, i) => link(r, { node: t, slot: i })); } });
  return row;
};
const size = row => row.reduce((n, t) => n + (typeof t === 'string' ? 1 : 1 + t.s.reduce((m, r) => m + size(r), 0)), 0);
const OPERAND = t => typeof t === 'object' || /^(\d|\.|h[A-F]|[A-Z]|π|e|i|Ans|k\d\d|²|³|⁻¹|!|°)$/.test(t);

export class Editor {
  constructor(row = []) { this.load(row); this.max = 199; }
  load(row, end = true) { this.root = link(clone(row)); this.row = this.root; this.i = end ? row.length : 0; }
  get empty() { return !this.root.length; }
  value() { return clone(this.root); }
  place(row, i) { this.row = row; this.i = i; }
  full(n = 1) { return size(this.root) + n > this.max; }

  put(...ts) { if (this.full(ts.length)) return; this.row.splice(this.i, 0, ...ts); this.i += ts.length; }
  template(k) {
    if (this.full(3)) return;
    const node = { k, s: [...Array(SLOTS[k])].map(() => []) };
    if (k === 'frac') { // the operand just typed becomes the numerator
      let j = this.i, depth = 0;
      while (j > 0) {
        const t = this.row[j - 1];
        if (t === ')') depth++;
        else if (depth && typeof t === 'string' && t.endsWith('(')) { depth--; if (!depth && t !== '(') { j--; break; } }
        else if (!depth && !OPERAND(t)) break;
        j--;
        if (!depth && t === '(') break;
      }
      if (depth === 0) { node.s[0] = this.row.splice(j, this.i - j); this.i = j; }
    }
    this.row.splice(this.i, 0, node);
    link(this.root);
    this.place(node.s[node.s[0].length ? 1 : 0], 0);
  }
  del() {
    if (this.i > 0) {
      const t = this.row[this.i - 1];
      if (typeof t === 'object' && t.s.some(r => r.length)) { const r = t.s[t.s.length - 1]; this.place(r, r.length); return; }
      this.row.splice(--this.i, 1);
      return;
    }
    const u = this.row.up;
    if (!u) { if (this.row.length) this.row.shift(); return; }
    const { node } = u, host = node.in, at = host.indexOf(node), flat = node.s.flat();
    const before = node.s.slice(0, u.slot).flat().length;
    host.splice(at, 1, ...flat);
    link(this.root); this.place(host, at + before);
  }
  left() {
    if (this.i > 0) {
      const t = this.row[this.i - 1];
      if (typeof t === 'object') { const r = t.s[t.s.length - 1]; this.place(r, r.length); } else this.i--;
      return;
    }
    const u = this.row.up;
    if (!u) this.i = this.row.length;
    else if (u.slot > 0) { const r = u.node.s[u.slot - 1]; this.place(r, r.length); }
    else this.place(u.node.in, u.node.in.indexOf(u.node));
  }
  right() {
    if (this.i < this.row.length) {
      const t = this.row[this.i];
      if (typeof t === 'object') this.place(t.s[0], 0); else this.i++;
      return;
    }
    const u = this.row.up;
    if (!u) this.i = 0;
    else if (u.slot < u.node.s.length - 1) this.place(u.node.s[u.slot + 1], 0);
    else this.place(u.node.in, u.node.in.indexOf(u.node) + 1);
  }
  vertical(dir) {
    const map = dir < 0 ? UP : DOWN;
    for (let u = this.row.up; u; u = u.node.in.up) {
      const to = map[u.node.k] && map[u.node.k][u.slot];
      if (to !== undefined) { const r = u.node.s[to]; this.place(r, Math.min(this.i, r.length)); return true; }
      if (u.node.k === 'pow' && dir > 0) { this.place(u.node.in, u.node.in.indexOf(u.node) + 1); return true; }
    }
    return false;
  }
}
