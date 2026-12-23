// One calculator body: builds the face, wires its keys and paints its display.
import { Machine } from './machine.js';
import { legend, spoken } from './labels.js';
import { el, store } from './dom.js';

export const title = f => f.name.replace('ES', 'ES PLUS');
const LENS = '<svg width="0" height="0" aria-hidden="true"><clipPath id="lens" clipPathUnits="objectBoundingBox"><path d="M.3 .03Q.5-.03 .7 .03Q.78 .06 .95 .36Q1.03 .5 .95 .64Q.78 .94 .7 .97Q.5 1.03 .3 .97Q.22 .94 .05 .64Q-.03 .5 .05 .36Q.22 .06 .3 .03Z"/></clipPath></svg>';

export class Unit {
  constructor(face, onpress) {
    this.face = face; this.onpress = onpress;
    let queued = 0;
    this.m = new Machine(face, store.get(face.id), {
      save: s => { clearTimeout(queued); queued = setTimeout(() => store.set(face.id, s), 150); },
      repaint: () => this.paint(), graph: () => this.ongraph && this.ongraph(), later: f => setTimeout(f, 0),
    });
    this.build();
  }
  build() {
    const f = this.face, root = this.root = el('section', `face ${f.id}`), at = (e, x, y) => { e.style.left = `calc(${x} * var(--u))`; e.style.top = `calc(${y} * var(--u))`; return e; };
    root.setAttribute('aria-label', `${f.name} calculator`);
    root.style.setProperty('--w', f.w); root.style.setProperty('--h', f.h);
    root.append(el('div', 'shell'), el('div', 'panel'), el('div', 'bezel'));
    if (f.id !== 'prg') root.append(el('div', 'solar'));
    const name = el('div', 'name', `<strong>Tenkey</strong><span>${title(f)}</span>`);
    root.append(name);
    if (f.id === 'cw') { // recess behind the cursor keys
      const c = (x, y, w, h) => { const e = at(el('div', 'cross'), x, y); e.style.width = `calc(${w} * var(--u))`; e.style.height = `calc(${h} * var(--u))`; e.style.borderRadius = 'calc(8 * var(--u))'; root.append(e); };
      c(582, 900, 96, 290); c(470, 995, 320, 94);
    }
    if (f.id === 'es') root.append(el('div', 'replay', '<span>REPLAY</span>'));
    if (f.id === 'prg') root.append(el('div', 'oval', '<span>REPLAY</span>'));
    // Printing and mould lines that are part of the body.
    if (f.id === 'cw') root.append(el('div', 'mark', 'TENKEY'));
    if (f.id === 'es') {
      root.append(el('div', 'mark', 'NATURAL DISPLAY'), el('div', 'power', 'TWO WAY POWER'));
      root.append(el('div', 'ridge', '<svg viewBox="0 0 1325 2650" aria-hidden="true"><g fill="none" stroke-linecap="round"><path d="M62 800V950C66 1030 140 1066 262 1078C380 1090 436 1094 476 1136C530 1240 592 1276 660 1276S790 1240 844 1136C884 1094 940 1090 1058 1078C1180 1066 1254 1030 1258 950V800" stroke="#8f9095" stroke-width="5"/><path d="M62 800V950C66 1030 140 1066 262 1078C380 1090 436 1094 476 1136C530 1240 592 1276 660 1276S790 1240 844 1136C884 1094 940 1090 1058 1078C1180 1066 1254 1030 1258 950V800" stroke="#f4f4f6" stroke-width="5" transform="translate(0 6)"/></g></svg>'));
    }
    if (f.id === 'prg') root.append(el('div', 'mark', 'PROGRAMMABLE'));
    if (f.id === 'ex') root.append(el('div', 'mark', 'HI-RES'), el('div', 'glare', LENS));
    const box = at(el('div', 'lcd'), f.lcd.x, f.lcd.y); box.style.width = `calc(${f.lcd.w} * var(--u))`; box.style.height = `calc(${f.lcd.h} * var(--u))`;
    this.cv = el('canvas'); this.cv.setAttribute('role', 'img'); box.append(this.cv); root.append(box);
    f.keys.forEach((k, i) => this.key(root, k, i, at));
  }
  key(root, k, i, at) {
    const [x, y, cls, label, act, sh, shAct, al, , green, top] = k, f = this.face, c = cls.split(' ')[0], size = f.size[c];
    const b = at(el('button', `key ${cls}`), x, y); b.type = 'button';
    if (size) { b.style.width = `calc(${size[0]} * var(--u))`; b.style.height = `calc(${size[1]} * var(--u))`; }
    if (f.id === 'es' && (act === 'del' || act === 'ac')) b.classList.add('or');
    if (f.id === 'ex') { const t = { del: 'bl', ac: 'bl tr', 'i:7': 'tl', 'i:0': 'dl', exe: 'dr', sto: 'dl', mplus: 'dr' }[act]; if (t) b.classList.add(...t.split(' ')); }
    if (f.id === 'prg') { const t = { shift: 'tone-y', alpha: 'tone-r', fmla: 'tone-w', calc: 'tone-w', solve: 'tone-w', file: 'tone-w', del: 'gy', ac: 'gy', exe: 'pr' }[act]; if (t) b.classList.add(t); }
    const kind = /^[A-Z]{2,}/.test(label) || label === 'Ans' ? 'word' : /10|\{e10\}/.test(label) || label === '{format}' ? 'fmt' : /^[×÷+−=]$/.test(label) ? 'op' : '';
    b.append(el('span', 'cap', c === 'n' ? `<span class="${kind}">${legend(label)}</span>` : `<span>${legend(label)}</span>`));
    b.setAttribute('aria-label', spoken(label, act));
    b.dataset.legend = label;
    if (f.id === 'cw') {
      const h = size ? size[1] : 100, w = size ? size[0] : 100;
      if (sh && !shAct) root.append(at(el('span', `lab top${act === 'shift' ? ' gold' : ''}`, sh), x, act === 'on' || act === 'home' ? 819 : act === 'settings' ? 960 : 1131));
      else if (sh) { root.append(at(el('span', 'lab sh', legend(sh)), x - w / 2 - 12, y - h / 2 + (c === 'n' ? 3 : -1)), at(el('span', 'tick'), x - w / 2 - 13, y - h / 2 + (c === 'n' ? 5 : 2))); }
    } else {
      const t = [], hex = al && /^[A-F]$/.test(al), es = f.id === 'es', red = es ? 'r' : 'r2';
      const mark = { MATRIX: 'br bk', VECTOR: 'br bk', STAT: 'br bk', CMPLX: 'br pu', BASE: 'br' }[sh] || '';
      if (top) t.push(`<span class="${f.id === 'ex' && act === 'alpha' ? red : 'k0'}">${top}</span>`);
      if (sh) t.push(`<span class="y ${es ? mark : ''}">${legend(sh)}</span>`);
      if (act === 'eng' && f.id === 'ex') t.unshift('<span class="pu br">∠</span>');
      if (green) t.push(`<span class="gr">${green}</span>`);
      if (al) t.push(`<span class="${f.id !== 'prg' && al === '<i>i</i>' ? 'pu' : red}${hex ? ' br' : ''}">${al}</span>`);
      if (t.length) { const L = el('span', `labs${t.length === 1 && (!al || c !== 'n') ? ' solo' : ''}`, t.join('')); if (f.id === 'prg' && al && t.length === 1) L.style.justifyContent = 'flex-end'; b.append(L); }
    }
    this.wire(b, k, i);
    root.append(b);
  }
  wire(b, k, i) {
    const repeat = ['left', 'right', 'up', 'down', 'del'].includes(k[4]);
    let t1, t2;
    const press = () => { this.m.press(k); this.paint(); };
    const end = () => { clearTimeout(t1); clearInterval(t2); b.classList.remove('down'); this.m.held = 0; };
    b.addEventListener('pointerdown', e => {
      if (e.button) return; e.preventDefault(); end();
      b.classList.add('down'); this.onpress();
      this.m.held = i + 11; press();
      if (repeat) t1 = setTimeout(() => { t2 = setInterval(press, 90); }, 420);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, end));
    b.addEventListener('click', e => { if (e.detail === 0) press(); }); // keyboard and assistive tech
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  // A still picture of the calculator for the picker.
  still(u) {
    const was = this.u; this.resize(u);
    const c = this.root.cloneNode(true), cv = c.querySelector('canvas'); cv.width = this.cv.width; cv.height = this.cv.height; cv.getContext('2d').drawImage(this.cv, 0, 0);
    c.querySelectorAll('button').forEach(b => { const d = el('div', b.className); d.style.cssText = b.style.cssText; d.dataset.legend = b.dataset.legend; d.append(...b.childNodes); b.replaceWith(d); });
    c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true');
    if (was) this.resize(was);
    return c;
  }
  resize(u) { this.root.style.setProperty('--u', `${u}px`); this.u = u; this.paint(); }
  paint() {
    if (!this.u) return;
    if (this.onpaint) this.onpaint();
    const f = this.face, L = f.lcd, dpr = Math.min(4, devicePixelRatio || 1), W = L.w * this.u * dpr;
    // Large dots get whole pixels. Small ones match the screen exactly, because letting the browser rescale them blurs the text.
    const exact = (W * 0.95) / L.cols, dot = exact < 4 ? exact : Math.ceil(exact), w = Math.round((dot * L.cols) / 0.95), h = Math.round((w * L.h) / L.w);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const c = this.cv.getContext('2d'), sh = h * L.status, lcd = this.m.draw();
    c.clearRect(0, 0, w, h);
    c.save(); c.translate(Math.round((w - dot * L.cols) / 2), Math.round(sh + Math.max(0, h * 0.985 - sh - dot * L.rows) / 2)); lcd.paint(c, dot, L.ink); c.restore();
    c.fillStyle = L.ink; c.textBaseline = 'middle';
    const fs = sh * 0.62; c.font = `600 ${fs}px Barlow, sans-serif`;
    for (const [x, t, boxed] of this.m.indicators()) {
      const px = w * (0.025 + x * 0.95), tw = c.measureText(t).width;
      if (boxed) { c.fillRect(px - fs * 0.16, sh * 0.2, tw + fs * 0.32, fs * 1.12); c.fillStyle = '#d8e6e0'; c.fillText(t, px, sh * 0.2 + fs * 0.6); c.fillStyle = L.ink; } else c.fillText(t, px, sh * 0.2 + fs * 0.6);
    }
  }
}
