import { FACES } from './faces.js';
import { compile } from './machine.js';
import { CONSTANTS, CONVERSIONS } from './tables.js';
import { GROUPS, typeset } from './formulas.js';
import { rowText } from './format.js';
import { layout, makeShow } from './mathview.js';
import { LCD } from './lcd.js';
import { Unit, title } from './unit.js';
import { Machine } from './machine.js';
import { plain } from './graph.js';
import { graphPage } from './graphpage.js';
import { installed, prompt, steps } from './install.js';
import { GUIDE } from './guide.js';
import { button, el, store, text } from './dom.js';

const app = document.getElementById('app'), show = makeShow({ lowerXYZ: true }, CONSTANTS, CONVERSIONS);
const ABOUT = { ex: 'Twelve apps, OPTN key, spreadsheet', cw: 'The newest layout, with Catalog and Tools', es: 'The classic, with MODE and REPLAY', prg: 'Write and run your own programs' };
const SKIN = { ex: '#1b1c1d', cw: '#121214', es: '#4d4568', prg: '#1d1d20' };
const prefs = { sound: false, vibrate: true, awake: false, resume: false, ...store.get('prefs') };
const face = id => FACES.find(f => f.id === id);

// ---------- key feedback ----------
let audio;
const click = () => {
  if (prefs.vibrate && navigator.vibrate) navigator.vibrate(8);
  if (!prefs.sound) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
  const n = audio.createBufferSource(), b = audio.createBuffer(1, 480, audio.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 50) * 0.28;
  n.buffer = b; n.connect(audio.destination); n.start();
};
const units = new Map(), unit = id => { if (!units.has(id)) units.set(id, new Unit(face(id), click)); return units.get(id); };
let active = null; // the calculator on screen, if any
let lock = null;
const awake = async () => { try { if (prefs.awake && active && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => { lock = null; }; } else if ((!prefs.awake || !active) && lock) lock.release(); } catch { /* not supported or refused */ } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });

// ---------- page furniture ----------
const ICON = {
  back: '<path d="M15 4l-8 8 8 8"/>', more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>', down: '<path d="M6 9l6 6 6-6"/>', next: '<path d="M9 5l7 7-7 7"/>', copy: '<path d="M9 9h11v11H9zM15 9V4H4v11h5"/>', get: '<path d="M12 4v11M7.5 10.500l4.500 4.500 4.500-4.500M5 20h14"/>', close: '<path d="M5 5l14 14M19 5L5 19"/>',
};
const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const iconButton = (n, label, onclick) => { const b = el('button', 'tap', icon(n)); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = onclick; return b; };
const go = h => { location.hash = h; };
const up = h => () => { if (history.state && history.state.inside) history.back(); else { history.replaceState({}, '', h); route(); } };
function bar(name, back, extra) {
  const h = el('header', 'bar'); if (back) h.append(iconButton('back', 'Back', up(back)));
  h.append(text('h1', '', name)); if (extra) h.append(extra); return h;
}
const row = (name, note, onclick) => { const b = button('row', '', onclick), t = el('span', 'grow'); t.append(text('strong', '', name)); if (note) t.append(text('small', '', note)); b.append(t); b.insertAdjacentHTML('beforeend', icon('next')); return b; };
function sheet(name, fill) {
  const d = el('dialog', 'sheet'), h = el('div', 'bar'); h.append(text('h2', '', name), iconButton('close', 'Close', () => d.close()));
  d.append(h); fill(d); d.setAttribute('aria-label', name); d.onclose = () => d.remove(); d.onclick = e => { if (e.target === d) d.close(); };
  document.body.append(d); d.showModal(); return d;
}
const ask = (name, note, yes, done) => sheet(name, d => { d.append(text('p', '', note)); const f = el('div', 'actions'); f.append(button('btn', 'Cancel', () => d.close()), button('btn danger', yes, () => { d.close(); done(); })); d.append(f); });
let timer; const say = s => { let t = document.querySelector('.said'); if (!t) { t = el('div', 'said'); t.setAttribute('role', 'status'); } (document.querySelector('dialog[open]') || document.body).append(t); t.textContent = s; clearTimeout(timer); timer = setTimeout(() => t.remove(), 2600); };
async function install() {
  const done = await prompt(); if (done !== null) return;
  sheet('Install Tenkey', d => { const o = el('ol', 'steps'); steps('Tenkey').forEach(s => o.append(text('li', '', s))); d.append(o, text('p', 'lead', 'It then opens full screen from its own icon, and works with no connection.')); });
}
const maths = r => { // an expression drawn with the calculator's own dots
  const b = layout(r, 'main', show), l = new LCD(b.w + 1, b.a + b.d + 1), c = el('canvas'); b.draw(l, 0, b.a);
  c.width = l.w * 4; c.height = l.h * 4; c.style.width = `${l.w * 2}px`; c.style.height = `${l.h * 2}px`; c.setAttribute('role', 'img'); c.setAttribute('aria-label', rowText(r));
  lcdInk(c, l); return c;
};
const lcdInk = (c, l) => l.paint(c.getContext('2d'), 4, getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#16181a');

// ---------- pages ----------
function home() {
  const p = el('main', 'page home'), more = iconButton('more', 'Formulas, guide and settings', () => sheet('More', d => {
    for (const [n, note, h] of [['Graph', 'Draw lines and read their key points', '#/graph'], ['Formulas', 'Thirty ready to fill in', '#/formulas'], ['Guide', 'The keys people ask about', '#/guide'], ['Settings', 'Sound, screen, backup', '#/settings']]) d.append(row(n, note, () => { d.close(); go(h); }));
  }));
  p.append(bar('Tenkey', null, more));
  const box = el('div', 'models'); p.append(text('p', 'lead', 'Choose a model'), box); app.append(p);
  const get = row('Install Tenkey', 'Opens from your home screen, works offline', install); get.classList.add('get'); get.lastElementChild.remove(); get.insertAdjacentHTML('afterbegin', icon('get')); const offer = () => { get.hidden = installed(); }; offer(); addEventListener('installable', offer); p.append(get);
  const fill = () => { box.textContent = ''; models(box, id => go(`#/calc/${id}`)); };
  fill(); document.fonts.ready.then(() => p.isConnected && fill());
  return { colour: null, leave: () => removeEventListener('installable', offer) };
}
const KINDS = [['Scientific', ['ex', 'cw', 'es']], ['Programmable', ['prg']]];
function models(into, choose, now) { // the list of models, by kind
  for (const [kind, ids] of KINDS) {
    const g = el('section', 'kind'); g.append(text('h2', '', kind));
    for (const id of ids) {
      const f = face(id), b = row(title(f), ABOUT[id], () => choose(id)), pic = el('span', 'mini'); b.classList.add('model');
      pic.append(unit(id).still(Math.min(60 / f.w, 108 / f.h))); b.prepend(pic);
      if (id === now) { b.setAttribute('aria-current', 'true'); b.lastElementChild.remove(); b.append(text('em', '', 'Open')); }
      g.append(b);
    }
    into.append(g);
  }
}

function calc(id) {
  if (!face(id)) return home();
  const x = active = unit(id), p = el('main', 'page calc'), side = el('aside', 'side'), stage = el('div', 'stage');
  store.set('last', id); p.dataset.face = id;
  const graph = x.ongraph = () => { const got = x.m.graphable().map(r => plain(r, x.m.vars)).filter(Boolean); seed = got.length ? got : null; go('#/graph'); };
  const more = iconButton('more', 'History and more', () => sheet(title(x.face), d => {
    const to = (n, note, f) => d.append(row(n, note, () => { d.close(); f(); }));
    to('History', 'Tap a line to use it again', () => sheet('History', s => past(s, x, () => s.close())));
    if (id === 'prg') to('Programs', 'Type, edit and run as text', () => go('#/programs'));
    to('Graph', 'Draws the f(x) on the display', graph); to('Formulas', '', () => go('#/formulas')); to('Guide', '', () => go(`#/guide/${id}`)); to('Settings', '', () => go('#/settings'));
  }));
  const head = bar('', '#/', more), change = button('switcher', '', () => sheet('Choose a model', d => models(d, to => { d.close(); if (to !== id) { history.replaceState(history.state, '', `#/calc/${to}`); route(); } }, id)));
  change.append(text('span', '', title(x.face))); change.insertAdjacentHTML('beforeend', icon('down')); change.setAttribute('aria-label', `${title(x.face)}. Change model`); head.querySelector('h1').append(change);
  p.append(head, stage, side); stage.append(x.root); app.append(p);
  let shown = '';
  const refresh = () => { if (side.clientWidth) { const k = JSON.stringify(x.m.history.slice(0, 3)) + x.m.history.length; if (k !== shown) { shown = k; side.textContent = ''; side.append(text('h2', '', 'History')); past(side, x, () => x.paint()); } } };
  const fit = () => { const { w, h } = x.face; x.resize(Math.min(stage.clientWidth / w, stage.clientHeight / h)); refresh(); };
  x.onpaint = refresh; fit(); document.fonts.ready.then(() => p.isConnected && fit()); awake();
  return { resize: fit, colour: SKIN[id], leave: () => { x.onpaint = x.ongraph = null; active = null; awake(); } };
}
function past(into, x, done) {
  const list = x.m.history;
  if (!list.length) { into.append(text('p', 'empty', 'Nothing yet. Every calculation you finish is kept here.')); return; }
  const ul = el('div', 'past');
  list.forEach(h => {
    const b = el('button', 'line'); b.type = 'button'; b.onclick = () => { x.m.recall(h); x.paint(); done(); };
    try { const e = el('span', 'sum'); e.append(maths(h.row)); b.append(e); if (h.out) { const o = el('span', 'out'); o.append(maths(h.out)); b.append(o); } } catch { b.textContent = rowText(h.row); }
    const e = el('div', 'entry'); e.append(b);
    if (h.out) { const s = rowText(h.out); const c = iconButton('copy', `Copy ${s}`, async () => { try { await navigator.clipboard.writeText(s); say(`Copied ${s}`); } catch { say('This browser does not allow copying'); } }); e.append(c); }
    ul.append(e);
  });
  const f = el('div', 'actions');
  f.append(button('btn', 'Clear history', () => { x.m.history = []; x.m.save(); x.paint(); done(); }));
  into.append(ul, f);
}

function formulas() {
  const p = el('main', 'page plain'), open = t => { const id = store.get('last') || 'ex', x = unit(id); x.m.formula(t); go(`#/calc/${id}`); };
  p.append(bar('Formulas', '#/'), text('p', 'lead', 'Choose one and the calculator asks for each value.')); app.append(p);
  for (const [name, all] of GROUPS) {
    const s = el('section', 'formulas'); s.append(text('h2', '', name));
    all.forEach(([, title, t, about]) => { const b = button('formula', '', () => open(t)); b.append(text('strong', '', title), typeset(t), text('small', '', about)); s.append(b); });
    p.append(s);
  }
  return {};
}
let seed = null; // lines handed over by a calculator
function graph() { const g = graphPage({ bar, icon, seed }); seed = null; app.append(g.el); return g; }
function guide(id) {
  const p = el('main', 'page plain'); p.append(bar('Guide', '#/')); app.append(p);
  for (const f of FACES) {
    const d = el('details'); d.open = f.id === id; d.append(text('summary', '', title(f)));
    const dl = el('dl'); GUIDE[f.id].forEach(([what, keys]) => { const k = el('dd'); keys.split('  ').forEach(s => k.append(/^[a-z].*\s/.test(s) ? text('span', '', s) : text('kbd', '', s))); dl.append(text('dt', '', what), k); }); d.append(dl); p.append(d);
  }
  const d = el('details'); d.append(text('summary', '', 'Put it on your home screen'), button('btn', 'Install Tenkey', install)); p.append(d);
  p.append(text('p', 'lead', 'Tenkey is independent and not made or endorsed by Casio. An app is not accepted in exams.'));
  return {};
}
function settings() {
  const p = el('main', 'page plain'), list = el('div', 'list'); p.append(bar('Settings', '#/'), list); app.append(p);
  const sw = (k, name, note) => { const l = el('label', 'row'), t = el('span', 'grow'), i = el('input', 'switch'); i.type = 'checkbox'; i.setAttribute('role', 'switch'); i.checked = prefs[k]; i.onchange = () => { prefs[k] = i.checked; store.set('prefs', prefs); click(); }; t.append(text('strong', '', name), text('small', '', note)); l.append(t, i); list.append(l); };
  sw('sound', 'Key sound', 'A short click on each press');
  if (navigator.vibrate) sw('vibrate', 'Key vibration', 'A light tap on each press');
  if (navigator.wakeLock) sw('awake', 'Keep the screen on', 'While a calculator is open');
  sw('resume', 'Start with the last calculator', 'Skips the list when the app opens');
  if (!installed()) list.append(row('Install Tenkey', 'Opens from your home screen, works offline', install));
  list.append(row('Back up', 'Saves memories, history and programs to a file', backup), row('Restore a backup', 'Replaces what is on this device', restore));
  const f = el('div', 'actions'); f.append(button('btn danger', 'Erase everything', () => ask('Erase everything?', 'Memories, history, programs, tables and settings on this device are removed. This cannot be undone.', 'Erase', () => { units.clear(); store.clear(); location.replace('./'); }))); p.append(f);
  return {};
}

// ---------- backup ----------
const KEEP = ['prefs', 'last', 'graph', ...FACES.map(f => f.id)];
async function backup() {
  const data = Object.fromEntries(KEEP.map(k => [k, store.get(k)]).filter(([, v]) => v !== null)), f = new File([JSON.stringify({ app: 'tenkey', version: 1, made: new Date().toISOString(), data })], `Tenkey backup ${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('Backup saved to your downloads');
}
function restore() {
  const i = el('input'); i.type = 'file'; i.accept = '.json,application/json'; i.hidden = true; document.body.append(i); i.oncancel = () => i.remove();
  i.onchange = async () => {
    const file = i.files[0]; i.remove(); if (!file) return; let data;
    try { const s = JSON.parse(await file.text()); if (s.app !== 'tenkey' || !s.data) throw 0; data = s.data; for (const f of FACES) if (data[f.id]) { const m = new Machine(f, data[f.id], { save() {}, repaint() {}, later() {} }); m.snapshot(); m.draw(); } } catch { sheet('That is not a Tenkey backup', d => d.append(text('p', '', 'Choose the file named “Tenkey backup” that you saved from Settings. Nothing was changed.'))); return; }
    ask('Restore this backup?', 'Memories, history, programs and settings on this device are replaced by the ones in the file.', 'Restore', () => { units.clear(); store.clear(); KEEP.forEach(k => { if (data[k] !== undefined) store.set(k, data[k]); }); location.replace('./'); });
  };
  i.click();
}

// ---------- programs for the 5800P ----------
const clean = s => s.replace(/\r/g, '').replace(/->/g, '→').replace(/=>/g, '⇒').replace(/<>/g, '≠').replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/\*/g, '×').replace(/(\d)E([-+]?\d)/g, '$1ᴇ$2');
const link = n => `#/programs/${encodeURIComponent(n)}`;
function programs(name) {
  const m = unit('prg').m, p = el('main', 'page plain');
  if (name === undefined) {
    p.append(bar('Programs', '#/calc/prg'), text('p', 'lead', 'These are the programs stored in the 5800P.')); const list = el('div', 'list'); p.append(list); app.append(p);
    Object.keys(m.progs).sort().forEach(n => { const c = m.progs[n].split('\n').filter(Boolean).length; list.append(row(n, `${c} ${c === 1 ? 'line' : 'lines'}`, () => go(link(n)))); });
    const f = el('div', 'actions'); f.append(button('btn main', 'New program', () => go('#/programs/'))); p.append(f); return {};
  }
  const n = el('input', 'field'), t = el('textarea', 'field code'), note = el('p', 'note'); note.setAttribute('role', 'status');
  n.value = name; n.maxLength = 12; n.placeholder = 'Name'; n.setAttribute('aria-label', 'Program name'); n.autocapitalize = 'characters'; n.spellcheck = false;
  t.value = m.progs[name] || ''; t.setAttribute('aria-label', 'Program'); t.spellcheck = false; t.autocapitalize = 'off'; t.placeholder = '"R"?→R\nπR²◢';
  const save = () => {
    const to = n.value.trim().toUpperCase(), s = clean(t.value); note.classList.remove('bad');
    if (!to) { note.textContent = 'Give the program a name first.'; note.classList.add('bad'); n.focus(); return null; }
    if (to !== name && m.progs[to] !== undefined) { note.textContent = `${to} already exists. Choose another name.`; note.classList.add('bad'); return null; }
    let bad = null; try { compile(s); } catch (e) { bad = s.slice(0, typeof e.pos === 'number' ? e.pos : 0).split('\n').length; }
    if (name && name !== to) delete m.progs[name];
    m.progs[to] = s; m.save(); t.value = s; n.value = to; if (name !== to) { name = to; history.replaceState(history.state, '', link(to)); }
    note.textContent = bad ? `Saved, but line ${bad} has a syntax error.` : 'Saved.'; note.classList.toggle('bad', !!bad); return bad ? null : to;
  };
  const keys = el('div', 'symbols'); ['→', '◢', '?', '⇒', ':', '"', '×', '÷', '²', '√(', 'π', '≠', '≤', '≥', 'If ', 'Then ', 'Else ', 'IfEnd', 'For ', ' To ', 'Next', 'While ', 'WhileEnd', 'Goto ', 'Lbl '].forEach(k => { const b = button('', k.trim(), () => { t.setRangeText(k, t.selectionStart, t.selectionEnd, 'end'); t.focus(); }); b.onpointerdown = e => e.preventDefault(); keys.append(b); });
  const f = el('div', 'actions');
  f.append(button('btn main', 'Save', save), button('btn', 'Run', () => { const s = save(); if (s) { m.runProgram(s); go('#/calc/prg'); } }));
  if (name) f.append(button('btn danger', 'Delete', () => ask(`Delete ${name}?`, 'The program is removed from the 5800P.', 'Delete', () => { delete m.progs[name]; m.save(); up('#/programs')(); })));
  p.append(bar(name || 'New program', '#/programs'), n, keys, t, note, f); app.append(p);
  return {};
}

// ---------- routes ----------
let view = {};
function route() {
  const [, page, ...rest] = location.hash.split('/'), arg = rest.length ? decodeURIComponent(rest.join('/')) : undefined;
  document.querySelectorAll('dialog').forEach(d => d.close());
  if (view.leave) view.leave();
  app.textContent = '';
  view = ({ calc, graph, formulas, guide, settings, programs }[page] || home)(arg);
  document.querySelector('meta[name=theme-color]').content = view.colour || (matchMedia('(prefers-color-scheme: dark)').matches ? '#17191b' : '#dfe2e3');
  document.body.style.background = view.colour || '';
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { if (!history.state) history.replaceState({ inside: true }, ''); route(); });
addEventListener('resize', () => view.resize && view.resize());

// ---------- hardware keyboard ----------
const KEYS = { '*': 'i:×', '/': 'i:÷', '-': 'i:-', '+': 'i:+', '(': 'i:(', ')': 'i:)', '.': 'i:.', ',': 'i:,', '=': 'exe', Enter: 'exe', Backspace: 'del', Escape: 'ac', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '^': 't:pow', '!': 'i:!' };
addEventListener('keydown', e => {
  if (!active || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const focus = document.activeElement; if (e.key === 'Enter' && focus && focus.matches('button:focus-visible')) return;
  const a = /^\d$/.test(e.key) ? `i:${e.key}` : KEYS[e.key]; if (!a || active.m.off) return;
  e.preventDefault(); active.m.act(a); active.paint();
});
setInterval(() => { if (active && active.m.top.accepts) { active.m.blink = !active.m.blink; active.paint(); } }, 530);

if (!location.hash && prefs.resume && store.get('last')) history.replaceState(null, '', `#/calc/${store.get('last')}`);
route();
// Local development skips the cache unless ?sw is in the address.
if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search === '?sw')) navigator.serviceWorker.register('sw.js');
