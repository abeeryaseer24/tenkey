import { FACES } from './faces.js';
import { Machine, compile } from './machine.js';
import { legend, spoken } from './labels.js';

const stage = document.getElementById('stage'), $ = id => document.getElementById(id);
const store = { get: k => { try { return JSON.parse(localStorage.getItem(`tenkey.${k}`)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`tenkey.${k}`, JSON.stringify(v)); } catch { /* private mode */ } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

class Unit {
  constructor(face) {
    this.face = face;
    let queued = 0;
    this.m = new Machine(face, store.get(face.id), {
      save: s => { clearTimeout(queued); queued = setTimeout(() => store.set(face.id, s), 150); },
      repaint: () => this.paint(), later: f => setTimeout(f, 0),
    });
    this.build();
  }
  build() {
    const f = this.face, root = this.root = el('section', `face ${f.id}`), at = (e, x, y) => { e.style.left = `calc(${x} * var(--u))`; e.style.top = `calc(${y} * var(--u))`; return e; };
    root.setAttribute('aria-label', `${f.name} calculator`);
    root.style.setProperty('--w', f.w); root.style.setProperty('--h', f.h);
    root.append(el('div', 'shell'), el('div', 'panel'), el('div', 'bezel'));
    if (f.id !== 'prg') root.append(el('div', 'solar'));
    const name = el('button', 'name', `<strong>Tenkey</strong><span>${f.name.replace('ES', 'ES PLUS')}</span>`);
    name.type = 'button'; name.setAttribute('aria-label', `${f.name}. Change calculator`); name.onclick = openModels; root.append(name);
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
    const box = at(el('div', 'lcd'), f.lcd.x, f.lcd.y); box.style.width = `calc(${f.lcd.w} * var(--u))`; box.style.height = `calc(${f.lcd.h} * var(--u))`;
    this.cv = el('canvas'); this.cv.setAttribute('role', 'img'); box.append(this.cv); root.append(box);
    f.keys.forEach((k, i) => this.key(root, k, i, at));
    stage.append(root);
  }
  key(root, k, i, at) {
    const [x, y, cls, label, act, sh, shAct, al, , green, top] = k, f = this.face, c = cls.split(' ')[0], size = f.size[c];
    const b = at(el('button', `key ${cls}`), x, y); b.type = 'button';
    if (size) { b.style.width = `calc(${size[0]} * var(--u))`; b.style.height = `calc(${size[1]} * var(--u))`; }
    if (f.id === 'es' && (act === 'del' || act === 'ac')) b.classList.add('or');
    if (f.id === 'prg') { const t = { shift: 'tone-y', alpha: 'tone-r', fmla: 'tone-w', calc: 'tone-w', solve: 'tone-w', file: 'tone-w', del: 'gy', ac: 'gy', exe: 'pr' }[act]; if (t) b.classList.add(t); }
    const kind = /^[A-Z]{2,}/.test(label) || label === 'Ans' ? 'word' : /10|\{e10\}/.test(label) || label === '{format}' ? 'fmt' : /^[×÷+−=]$/.test(label) ? 'op' : '';
    b.append(el('span', 'cap', c === 'n' ? `<span class="${kind}">${legend(label)}</span>` : legend(label)));
    b.setAttribute('aria-label', spoken(label, act));
    b.dataset.legend = label;
    if (f.id === 'cw') {
      const h = size ? size[1] : 100, w = size ? size[0] : 100;
      if (sh && !shAct) root.append(at(el('span', `lab top${act === 'shift' ? ' gold' : ''}`, sh), x, act === 'on' || act === 'home' ? 819 : act === 'settings' ? 960 : 1131));
      else if (sh) { root.append(at(el('span', 'lab sh', legend(sh)), x - w / 2 - 12, y - h / 2 + (c === 'n' ? 3 : -1)), at(el('span', 'tick'), x - w / 2 - 13, y - h / 2 + (c === 'n' ? 5 : 2))); }
    } else {
      const t = [], hex = al && /^[A-F]$/.test(al), es = f.id === 'es', red = es ? 'r' : 'r2';
      const mark = { MATRIX: 'br bk', VECTOR: 'br bk', STAT: 'br bk', CMPLX: 'br pu', BASE: 'br' }[sh] || '';
      if (top) t.push(`<span class="k0">${top}</span>`);
      if (sh) t.push(`<span class="y ${es ? mark : ''}">${legend(sh)}</span>`);
      if (green) t.push(`<span class="gr">${green}</span>`);
      if (al) t.push(`<span class="${es && al === '<i>i</i>' ? 'pu' : red}${hex ? ' br' : ''}">${al}</span>`);
      if (t.length) { const L = el('span', `labs${t.length === 1 && (!al || c !== 'n') ? ' solo' : ''}`, t.join('')); if (!es && al && t.length === 1) L.style.justifyContent = 'flex-end'; b.append(L); }
    }
    this.wire(b, k, i);
    root.append(b);
  }
  wire(b, k, i) {
    const repeat = ['left', 'right', 'up', 'down', 'del'].includes(k[4]);
    let t1, t2;
    const press = () => { this.m.press(k); this.paint(); active = this; current = this.face.id; };
    const end = () => { clearTimeout(t1); clearInterval(t2); b.classList.remove('down'); this.m.held = 0; };
    b.addEventListener('pointerdown', e => {
      if (e.button) return; e.preventDefault(); end();
      b.classList.add('down'); if (navigator.vibrate) navigator.vibrate(8);
      this.m.held = i + 11; press();
      if (repeat) t1 = setTimeout(() => { t2 = setInterval(press, 90); }, 420);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, end));
    b.addEventListener('click', e => { if (e.detail === 0) press(); }); // keyboard and assistive tech
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  resize(u) { this.root.style.setProperty('--u', `${u}px`); this.u = u; this.paint(); }
  paint() {
    if (!this.u || this.root.hidden) return;
    const f = this.face, L = f.lcd, dpr = Math.min(4, devicePixelRatio || 1), W = L.w * this.u * dpr;
    const dot = Math.max(1, Math.ceil((W * 0.95) / L.cols)), w = Math.round((dot * L.cols) / 0.95), h = Math.round((w * L.h) / L.w);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const c = this.cv.getContext('2d'), sh = h * L.status, lcd = this.m.draw();
    c.clearRect(0, 0, w, h);
    c.save(); c.translate(Math.round((w - dot * L.cols) / 2), Math.round(sh + Math.max(0, h * 0.985 - sh - dot * L.rows) / 2)); lcd.paint(c, dot, L.ink); c.restore();
    c.fillStyle = L.ink; c.textBaseline = 'middle';
    const fs = sh * 0.62; c.font = `600 ${fs}px Barlow, sans-serif`;
    for (const [x, t, boxed] of this.m.indicators()) {
      const px = w * (0.025 + x * 0.95), tw = c.measureText(t).width;
      if (boxed) { c.fillRect(px - fs * 0.16, sh * 0.2, tw + fs * 0.32, fs * 1.12); c.fillStyle = getComputedStyle(this.cv.parentNode).backgroundColor === 'rgba(0, 0, 0, 0)' ? '#d8e6e0' : '#d6e4da'; c.fillText(t, px, sh * 0.2 + fs * 0.6); c.fillStyle = L.ink; } else c.fillText(t, px, sh * 0.2 + fs * 0.6);
    }
  }
}

const units = FACES.map(f => new Unit(f));
let current = store.get('face') || 'cw', active = units[0];

function fitStage() {
  // Tablets in landscape have room for all three; anything narrower shows one.
  const W = stage.clientWidth, H = stage.clientHeight, gaps = 28 * 4;
  const total = units.reduce((s, x) => s + (x.face.w * (H - 24)) / x.face.h, 0), shrink = Math.min(1, (W - gaps) / total), all = shrink >= 0.72;
  document.body.classList.toggle('one', !all);
  document.body.dataset.face = current;
  for (const x of units) {
    const { w, h, id } = x.face, pad = W > 600 ? 24 : 0;
    x.root.hidden = !all && id !== current; x.root.style.display = x.root.hidden ? 'none' : '';
    x.resize(all ? (shrink * (H - 24)) / h : Math.min((W - pad) / w, (H - pad) / h));
  }
  active = units.find(x => x.face.id === current);
  document.querySelector('meta[name=theme-color]').content = all ? '#c3c7ca' : { cw: '#121214', es: '#5c5278', prg: '#1d1d20' }[current];
}
function choose(id) { current = id; store.set('face', id); fitStage(); }

// ---------- sheets ----------
document.querySelectorAll('dialog .close').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
const ABOUT = { cw: 'Thirteen apps, textbook display', es: 'The classic with MODE and REPLAY', prg: 'Write and run your own programs' };
function openModels() {
  const list = $('model-list'); list.textContent = '';
  FACES.forEach(f => {
    const b = el('button', '', `<span class="chip ${f.id}"></span><span><strong>${f.name.replace('ES', 'ES PLUS')}</strong><small>${f.kind}. ${ABOUT[f.id]}</small></span>`);
    b.type = 'button'; if (f.id === current) b.setAttribute('aria-current', 'true');
    b.onclick = () => { $('models').close(); choose(f.id); }; list.append(b);
  });
  $('models').showModal();
}
const prg = units.find(x => x.face.id === 'prg').m;
const clean = s => s.replace(/\r/g, '').replace(/->/g, '→').replace(/=>/g, '⇒').replace(/<>/g, '≠').replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/\*/g, '×').replace(/(\d)E([-+]?\d)/g, '$1ᴇ$2');
function showProgram(name) {
  const pick = $('prog-pick'); pick.textContent = '';
  Object.keys(prg.progs).sort().forEach(n => pick.append(new Option(n, n, false, n === name)));
  $('prog-name').value = name || ''; $('prog-text').value = name ? prg.progs[name] : ''; $('prog-note').textContent = ''; $('prog-note').classList.remove('bad');
}
$('edit-programs').onclick = () => { $('models').close(); showProgram(Object.keys(prg.progs).sort()[0]); $('programs').showModal(); };
$('prog-pick').onchange = e => showProgram(e.target.value);
$('prog-new').onclick = () => { showProgram(''); $('prog-pick').selectedIndex = -1; $('prog-name').focus(); };
$('prog-save').onclick = () => {
  const name = $('prog-name').value.trim().toUpperCase(), src = clean($('prog-text').value), old = $('prog-pick').value;
  if (!name) { $('prog-note').textContent = 'Give the program a name first.'; $('prog-note').classList.add('bad'); return; }
  let note = 'Saved.';
  try { compile(src); } catch (e) { note = `Saved, but line ${src.slice(0, typeof e.pos === 'number' ? e.pos : 0).split('\n').length} has a syntax error.`; }
  if (old && old !== name) delete prg.progs[old];
  prg.progs[name] = src; prg.save(); showProgram(name); $('prog-note').textContent = note; $('prog-note').classList.toggle('bad', note !== 'Saved.');
};
$('prog-delete').onclick = () => { const n = $('prog-pick').value; if (!n) return; delete prg.progs[n]; prg.save(); showProgram(Object.keys(prg.progs).sort()[0]); $('prog-note').textContent = `${n} deleted.`; };

// ---------- hardware keyboard ----------
const KEYS = { '*': 'i:×', '/': 'i:÷', '-': 'i:-', '+': 'i:+', '(': 'i:(', ')': 'i:)', '.': 'i:.', ',': 'i:,', '=': 'exe', Enter: 'exe', Backspace: 'del', Escape: 'ac', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '^': 't:pow', '!': 'i:!' };
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const focus = document.activeElement; if (e.key === 'Enter' && focus && focus.matches('.key:focus-visible, .name:focus-visible')) return;
  const a = /^\d$/.test(e.key) ? `i:${e.key}` : KEYS[e.key]; if (!a || active.m.off) return;
  e.preventDefault(); active.m.act(a); active.paint();
});

setInterval(() => units.forEach(x => { if (!x.root.hidden && x.m.top.accepts) { x.m.blink = !x.m.blink; x.paint(); } }), 530);
addEventListener('resize', fitStage);
fitStage(); document.fonts.ready.then(fitStage);
// Local development skips the cache unless ?sw is in the address.
if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search === '?sw')) navigator.serviceWorker.register('sw.js');
