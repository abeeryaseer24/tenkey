// The Graph page: up to three lines, drawn on a sheet you can drag, zoom and trace.
import { button, el, store, text } from './dom.js';
import { curve, points, short, ticks, usesAngle } from './graph.js';

export function graphPage({ bar, icon, seed }) {
  const was = store.get('graph') || {}, lines = seed || (Array.isArray(was.lines) ? was.lines : ['x^2-4', '', '']); while (lines.length < 3) lines.push('');
  let angle = was.angle === 'D' ? 'D' : 'R', fs = [], view, trace = null, late = 0, frame = 0, W = 0, H = 0;
  const p = el('main', 'page graph'), box = el('div', 'plot'), cv = el('canvas'), read = el('p', 'read'), form = el('div', 'curves'), list = el('div', 'keypoints'), zoom = el('div', 'zoom');
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); read.setAttribute('role', 'status');
  const inputs = lines.map((s, i) => {
    const l = el('label', `curve c${i + 1}`), t = el('input', 'field'); t.value = s; t.placeholder = i ? 'Another line' : 'x^2-4'; t.setAttribute('aria-label', `Line ${i + 1}, y equals`); t.autocapitalize = 'off'; t.autocomplete = 'off'; t.spellcheck = false; t.enterKeyHint = 'done';
    t.oninput = () => { lines[i] = t.value; build(); }; t.onkeydown = e => { if (e.key === 'Enter') t.blur(); }; l.append(text('span', '', 'y ='), t); form.append(l); return t;
  });
  const keys = el('div', 'symbols'); let field = inputs[0]; inputs.forEach(t => { t.onfocus = () => { field = t; }; });
  ['x', '^', '²', '√(', '(', ')', 'π', 'e^(', 'sin(', 'cos(', 'tan(', 'ln(', 'log(', 'Abs(', '/', '*'].forEach(k => { const b = button('', k.replace(/\($/, k === '(' ? '(' : ''), () => { field.focus(); field.setRangeText(k, field.selectionStart, field.selectionEnd, 'end'); field.dispatchEvent(new Event('input')); }); b.onpointerdown = e => e.preventDefault(); keys.append(b); });
  const units = button('btn', '', () => { angle = angle === 'R' ? 'D' : 'R'; view = null; build(); });
  const css = n => getComputedStyle(p).getPropertyValue(n).trim();
  const px = x => ((x - view.x0) / (view.x1 - view.x0)) * W, py = y => H - ((y - view.y0) / (view.y1 - view.y0)) * H, ux = q => view.x0 + (q / W) * (view.x1 - view.x0), uy = q => view.y1 - (q / H) * (view.y1 - view.y0);
  const standard = () => { const r = angle === 'D' && lines.some(usesAngle) ? 360 : W < 500 ? 6 : 10; if (r === 360) return { x0: -r, x1: r, y0: -3, y1: 3 }; const k = (r * H) / W; return { x0: -r, x1: r, y0: -k, y1: k }; };
  function fit() { // choose the height so the lines fill the sheet, ignoring runaway ends
    const ys = []; fs.forEach(f => { if (f) for (let i = 0; i <= 300; i++) { const y = f(ux((i / 300) * W)); if (Number.isFinite(y)) ys.push(y); } }); if (!ys.length) return;
    ys.sort((a, b) => a - b); let a = ys[Math.floor(ys.length * 0.04)], b = ys[Math.ceil((ys.length - 1) * 0.96)]; if (b - a < 1e-9) { a -= 1; b += 1; } const m = (b - a) * 0.15; view = { ...view, y0: a - m, y1: b + m }; changed();
  }
  function build() {
    fs = lines.map((s, i) => { let f = null, bad = false; try { f = curve(s, angle); } catch { bad = true; } inputs[i].setAttribute('aria-invalid', String(bad)); return f; });
    if (trace) trace = fs[trace.line] ? { line: trace.line, x: trace.x } : null;
    units.hidden = !lines.some(usesAngle); units.textContent = angle === 'R' ? 'Angles in radians' : 'Angles in degrees'; units.setAttribute('aria-label', `${units.textContent}. Change`);
    store.set('graph', { lines, angle }); if (!view && W) view = standard(); changed();
  }
  function changed() { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); clearTimeout(late); late = setTimeout(name, 220); }
  function draw() {
    if (!W || !view) return; const g = cv.getContext('2d'), d = cv.width / W; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const ink = css('--ink'), grid = css('--grid'), soft = css('--soft'), X = Math.min(W - 1, Math.max(0, px(0))), Y = Math.min(H - 1, Math.max(0, py(0)));
    g.lineWidth = 1; g.font = '500 13px Barlow, sans-serif'; g.fillStyle = soft; const tx = ticks(view.x0, view.x1, W / 60), ty = ticks(view.y0, view.y1, H / 48);
    g.strokeStyle = grid; g.beginPath(); tx.forEach(v => { const q = Math.round(px(v)) + 0.5; g.moveTo(q, 0); g.lineTo(q, H); }); ty.forEach(v => { const q = Math.round(py(v)) + 0.5; g.moveTo(0, q); g.lineTo(W, q); }); g.stroke();
    g.strokeStyle = soft; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, H); g.moveTo(0, Y); g.lineTo(W, Y); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'top'; tx.forEach(v => { if (v && px(v) > 16 && px(v) < W - 16) g.fillText(short(v), px(v), Y > H - 22 ? Y - 18 : Y + 5); });
    const left = X > W - 40; g.textAlign = left ? 'right' : 'left'; g.textBaseline = 'middle'; ty.forEach(v => { if (v && py(v) > 10 && py(v) < H - 10) g.fillText(short(v), left ? X - 6 : X + 6, py(v)); });
    g.lineWidth = 2.5; g.lineJoin = 'round';
    fs.forEach((f, i) => {
      if (!f) return; g.strokeStyle = css(`--c${i + 1}`); g.beginPath(); let pen = false, last = NaN;
      for (let q = -1; q <= W + 1; q += 1) {
        const y = f(ux(q)), s = Number.isFinite(y) ? Math.max(-4 * H, Math.min(5 * H, py(y))) : NaN; if (Number.isNaN(s)) { pen = false; last = NaN; continue; }
        const jump = pen && Math.abs(s - last) > H * 0.6 && (() => { const m = py(f(ux(q - 0.5))); return !(m >= Math.min(s, last) - 1 && m <= Math.max(s, last) + 1) || (Math.abs(m - s) < 1 || Math.abs(m - last) < 1); })();
        if (pen && !jump) g.lineTo(q, s); else g.moveTo(q, s); pen = true; last = s;
      }
      g.stroke();
    });
    if (trace) { const y = trace.y ?? fs[trace.line](trace.x); if (Number.isFinite(y)) { g.beginPath(); g.arc(px(trace.x), py(y), 6, 0, 7); g.fillStyle = css(`--c${trace.line + 1}`); g.fill(); g.lineWidth = 2; g.strokeStyle = css('--plate'); g.stroke(); } read.textContent = `Line ${trace.line + 1}:  x = ${short(trace.x)},  y = ${short(Math.abs(y) < (view.y1 - view.y0) * 1e-9 ? 0 : y)}`; read.style.color = ink; } else { read.textContent = fs.some(Boolean) ? 'Tap a line to read its values. Drag to move, pinch to zoom.' : 'Type a line, for example x^2-4.'; read.style.color = ''; }
    cv.setAttribute('aria-label', `Graph from x = ${short(view.x0)} to ${short(view.x1)}. Arrow keys follow a line.`);
  }
  function name() { // the points worth knowing, as a list you can tap
    if (!view || !p.isConnected) return; const found = points(fs, view.x0, view.x1), some = found.slice(0, 24); list.textContent = ''; if (!fs.some(Boolean)) return;
    list.append(text('h2', '', 'Points on screen')); if (!some.length) list.append(text('p', 'empty', 'None between the two sides of the sheet.'));
    some.forEach(q => { const b = button(`point c${q.line + 1}`, '', () => { trace = { line: q.line, x: q.x, y: q.y }; if (q.y < view.y0 || q.y > view.y1) { const h = (view.y1 - view.y0) / 2; view = { ...view, y0: q.y - h, y1: q.y + h }; } changed(); box.scrollIntoView({ block: 'nearest' }); }); b.append(el('i'), text('span', '', q.what), text('strong', '', `(${short(q.x)}, ${short(q.y)})`)); list.append(b); });
    if (found.length > some.length) list.append(text('p', 'empty', 'Zoom in to see the rest.'));
  }
  const scale = (k, qx = W / 2, qy = H / 2) => { const x = ux(qx), y = uy(qy), w = (view.x1 - view.x0) * k; if (w < 1e-6 || w > 1e7) return; view = { x0: x - (x - view.x0) * k, x1: x + (view.x1 - x) * k, y0: y - (y - view.y0) * k, y1: y + (view.y1 - y) * k }; changed(); };
  const zoomer = (label, s, run) => { const b = button('btn', s, run); b.setAttribute('aria-label', label); return b; };
  zoom.append(zoomer('Zoom in', '+', () => scale(0.6)), zoomer('Zoom out', '−', () => scale(1 / 0.6)), zoomer('Fit the height to the lines', 'Fit', fit), zoomer('Back to the standard view', 'Reset', () => { view = standard(); trace = null; changed(); }));
  // One finger moves the sheet, two zoom it, a tap reads the nearest line.
  const down = new Map(); let moved = 0; const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { if (e.button) return; cv.setPointerCapture(e.pointerId); if (!down.size) moved = 0; else moved = 99; down.set(e.pointerId, spot(e)); };
  cv.onpointermove = e => {
    const a = down.get(e.pointerId); if (!a || !view) return; const b = spot(e), other = [...down].find(([k]) => k !== e.pointerId); moved += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (other) { const o = other[1], k = Math.hypot(a[0] - o[0], a[1] - o[1]) / Math.max(8, Math.hypot(b[0] - o[0], b[1] - o[1])); scale(k, (b[0] + o[0]) / 2, (b[1] + o[1]) / 2); }
    if (other || moved > 6) { const dx = ((a[0] - b[0]) / W) * (view.x1 - view.x0) / (other ? 2 : 1), dy = ((b[1] - a[1]) / H) * (view.y1 - view.y0) / (other ? 2 : 1); view = { x0: view.x0 + dx, x1: view.x1 + dx, y0: view.y0 + dy, y1: view.y1 + dy }; changed(); }
    down.set(e.pointerId, b);
  };
  cv.onpointerup = e => { if (down.delete(e.pointerId) && moved <= 6 && view) { const [qx, qy] = spot(e), x = ux(qx); let best = null, gap = Infinity; fs.forEach((f, i) => { const y = f ? f(x) : NaN, d = Math.abs(py(y) - qy); if (d < gap) { gap = d; best = i; } }); trace = best === null ? null : { line: best, x }; changed(); } };
  cv.onpointercancel = e => down.delete(e.pointerId);
  cv.addEventListener('wheel', e => { e.preventDefault(); scale(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), ...spot(e)); }, { passive: false });
  cv.onkeydown = e => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { const line = trace ? trace.line : fs.findIndex(Boolean); if (line >= 0) { trace = { line, x: (trace ? trace.x : (view.x0 + view.x1) / 2) + step * (view.x1 - view.x0) / 200 }; changed(); } } else if (e.key === '+' || e.key === '=') scale(0.8); else if (e.key === '-') scale(1.25); else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const on = fs.map((f, i) => (f ? i : -1)).filter(i => i >= 0); if (trace && on.length) { trace = { x: trace.x, line: on[(on.indexOf(trace.line) + (e.key === 'ArrowUp' ? on.length - 1 : 1)) % on.length] }; changed(); } } else return; e.preventDefault(); };
  const size = () => { const w = box.clientWidth, h = box.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w || !h) return; if (view && W && (w !== W || h !== H)) { const k = ((view.y1 - view.y0) * (h / H) * (W / w)) / 2, m = (view.y0 + view.y1) / 2; view = { ...view, y0: m - k, y1: m + k }; } W = w; H = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); if (!view) view = standard(); changed(); };
  const side = el('div', 'panel2'); side.append(form, keys, units, list); box.append(cv, zoom);
  const main = el('div', 'sheetside'); main.append(box, read); p.append(bar('Graph', '#/'), main, side);
  const watch = new ResizeObserver(size), dark = matchMedia('(prefers-color-scheme: dark)'); dark.addEventListener('change', changed);
  document.fonts.ready.then(changed); build(); queueMicrotask(() => watch.observe(box));
  return { el: p, leave: () => { watch.disconnect(); clearTimeout(late); cancelAnimationFrame(frame); dark.removeEventListener('change', changed); } };
}
