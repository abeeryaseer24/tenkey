import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES } from '../src/faces.js';
import { Machine } from '../src/machine.js';
import { rowText } from '../src/format.js';

// Unexpected exceptions are shown as an error screen; in tests they must fail loudly.
console.error = e => { throw e; };

const make = id => {
  const face = FACES.find(f => f.id === id);
  const m = new Machine(face, null, { save() {}, repaint() {}, later: f => m.queue.push(f) });
  m.queue = [];
  // Presses a key by what is printed on it: "sin", or "S:..." / "A:..." via SHIFT / ALPHA.
  m.tap = (...acts) => {
    for (const a of acts) {
      const hit = face.keys.find(k => k[4] === a);
      if (hit) m.press(hit);
      else {
        const s = face.keys.find(k => k[6] === a), al = face.keys.find(k => k[8] === a);
        assert.ok(s || al, `${id} has no key for ${a}`);
        m.press(face.keys.find(k => k[4] === (s ? 'shift' : 'alpha'))); m.press(s || al);
      }
      m.draw(); while (m.queue.length) m.queue.shift()();
    }
    return m;
  };
  m.type = s => m.tap(...[...s].map(c => (c === '-' ? 'i:-' : `i:${c}`)));
  m.out = () => rowText(m.top.resultRow(m));
  return m;
};

test('every key on every face can be pressed in every state without crashing', () => {
  for (const f of FACES) {
    const m = make(f.id), special = f.keys.filter(k => ['shift', 'alpha'].includes(k[4]));
    const seedKeys = [[], ['i:1', 'i:+', 'i:2', 'exe'], ['mode'], ['tools'], ['const'], ['recalllist'], ['setup'], ['settings'], ['catalog'], ['variable'], ['function'], ['file'], ['fmla']];
    for (const seed of seedKeys) for (const pre of [null, ...special]) for (const k of f.keys) {
      m.wipe(); m.off = false; if (f.id === 'cw' && seed.length < 4 && !seed.length) m.open('Calculate');
      if (seed.some(a => !f.keys.some(q => q[4] === a || q[6] === a))) continue;
      m.tap(...seed); if (pre) m.press(pre); m.press(k); m.draw(); m.indicators();
    }
  }
});

test('every home app and mode opens and survives random keys', () => {
  let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  const apps = { ex: ['Calculate', 'Complex', 'Base-N', 'Matrix', 'Vector', 'Statistics', 'Distribution', 'Spreadsheet', 'Table', 'Equation', 'Inequality', 'Ratio'], cw: ['Calculate', 'Statistics', 'Distribution', 'Spreadsheet', 'Table', 'Equation', 'Inequality', 'Complex', 'Base-N', 'Matrix', 'Vector', 'Ratio', 'Math Box'], es: ['Statistics', 'Complex', 'Base-N', 'Equation', 'Matrix', 'Table', 'Vector'], prg: ['SD', 'REG', 'PROG', 'Table', 'Equation', 'Matrix'] };
  for (const f of FACES) for (const app of apps[f.id]) for (let run = 0; run < 12; run++) {
    const m = make(f.id); m.open(app); const trail = [app];
    const keys = f.keys.filter(k => !['home', 'on', 'mode'].includes(k[4]));
    for (let i = 0; i < 120; i++) {
      const k = keys[rnd(keys.length)]; trail.push(k[4]);
      try { m.press(k); m.off = false; m.draw(); m.indicators(); m.snapshot(); } catch (e) { e.message += ` after ${trail.slice(-12).join(' ')} in ${app}`; throw e; }
      if (m.queue.length > 5) m.queue.length = 0;
    }
  }
});

test('991CW: textbook entry and format changes', () => {
  const m = make('cw').tap('ok');
  m.tap('t:frac', 'i:1', 'down', 'i:3', 'right', 'i:+').tap('i:1', 't:frac', 'i:6', 'exe');
  assert.equal(m.out(), '(1)/(2)');
  m.tap('ac', 't:sqrt', 'i:8', 'exe'); assert.equal(m.out(), '2√2');
  m.tap('approx'); assert.equal(m.out(), '2.828427125');
  m.tap('i:×', 'i:2', 'approx'); assert.equal(m.out(), '5.656854249');
  m.tap('ac').type('1014').tap('exe', 'format', 'down', 'down', 'ok'); assert.equal(m.out(), '2×3×13^2');
  m.tap('ac', 'i:2', 'e10', 'i:3', 'exe'); assert.equal(m.out(), '2000');
});

test('991CW: variables, functions and catalogue', () => {
  const m = make('cw').tap('ok').type('12').tap('exe', 'variable', 'ok', 'ok');
  assert.equal(m.vars.A, undefined);
  m.tap('ac').type('12').tap('exe', 'variable', 'ok', 'down', 'ok'); assert.equal(m.vars.A.r.f, 12);
  m.tap('ac', 'i:A', 'i:²', 'exe'); assert.equal(m.out(), '144');
  m.tap('function', 'down', 'down', 'ok', 'i:X', 'i:²', 'i:+', 'i:1', 'exe');
  m.tap('ac', 'function', 'ok', 'i:3', 'i:)', 'exe'); assert.equal(m.out(), '10');
  m.tap('ac', 'catalog', 'ok', 'down', 'ok', 'i:X', 'down', 'i:0', 'up', 'exe');
});

test('991CW: equations, inequalities, table, statistics, spreadsheet', () => {
  const m = make('cw');
  m.open('Equation'); m.tap('down', 'ok', 'ok', 'i:1', 'exe').type('-5').tap('exe', 'i:6', 'exe', 'exe');
  assert.deepEqual(m.top.items.slice(0, 2).map(i => i.v.r.f), [3, 2]);
  m.open('Statistics'); m.tap('ok'); for (const x of '12345') m.tap(`i:${x}`, 'exe');
  m.tap('ok', 'ok'); assert.equal(m.top.items[0][1], 3);
  m.open('Spreadsheet'); m.tap('i:7', 'exe', 'i:8', 'exe', 'i:=', 'i:A', 'i:1', 'i:+', 'i:A', 'i:2', 'exe');
  assert.equal(m.top.o.get(2, 0).r.f, 15);
  m.tap('i:=', 'tools', 'down', 'ok', 'i:A', 'i:1', 'tools', 'down', 'down', 'down', 'ok', 'i:A', 'i:3', 'i:)', 'exe');
  assert.equal(m.top.o.get(3, 0).r.f, 30);
  m.open('Table'); m.tap('ok', 'i:X', 'i:²', 'exe', 'down', 'ok'); m.tap('down', 'down', 'down', 'ok');
  assert.equal(m.top.o.get(4, 1).r.f, 25);
});

test('991ES: classic key sequences', () => {
  const m = make('es');
  m.tap('i:sin(', 'i:6', 'i:0', 'i:)', 'exe'); assert.equal(m.out(), '(√3)/(2)');
  m.tap('sd'); assert.equal(m.out(), '0.8660254038');
  m.tap('ac', 'i:5', 'i:!', 'exe'); assert.equal(m.out(), '120');
  m.tap('ac', 'i:3', 'exe', 'sto', 'i:A', 'ac', 'i:A', 'sq', 'exe'); assert.equal(m.out(), '9');
  m.tap('ac', 'i:X', 'sq', 'i:=', 'i:2', 'solve', 'i:1', 'exe'); assert.ok(Math.abs(m.vars.X.r.f - Math.SQRT2) < 1e-9);
  m.tap('ac', 'ac', 'i:X', 'sq', 'calc', 'i:7', 'exe'); assert.equal(m.out(), '49');
  m.tap('mode', 'i:2', 'i:(', 'i:1', 'i:+', 'i:i', 'i:)', 'sq', 'exe'); assert.equal(m.out(), '2i');
  m.tap('mode', 'i:4', 'xp', 'i:A', 'i:F', 'i:+', 'i:1', 'exe'); assert.equal(m.out(), 'B0');
  m.tap('nl'); assert.equal(m.out(), '260');
  m.tap('mode', 'i:1', 'const', 'i:2', 'i:8', 'exe'); assert.equal(m.out(), '299792458');
  m.tap('ac', 'i:1', 'i:÷', 'i:0', 'exe'); assert.equal(m.top.err.kind, 'Math');
  m.tap('left'); assert.equal(m.top.err, null);
});

test('991ES: matrices and saved state', () => {
  const m = make('es').tap('mode', 'i:6', 'i:1', 'i:5');
  for (const x of '1234') m.tap(`i:${x}`, 'exe');
  m.tap('ac', 'matmenu', 'i:7', 'matmenu', 'i:3', 'i:)', 'exe'); assert.equal(m.out(), '-2');
  m.vars.B = m.vars.Ans;
  const back = new Machine(m.face, JSON.parse(JSON.stringify(m.snapshot())), { save() {}, repaint() {}, later() {} });
  assert.equal(back.vars.B.r.f, -2); assert.equal(back.mats.MatA.a[1][0].r.f, 3);
});

test('5800P: write a program on the keypad and run it', () => {
  const m = make('prg').tap('mode', 'i:5', 'i:1');
  m.press(m.face.keys.find(k => k[8] === 'i:A')); m.tap('exe');
  assert.deepEqual(Object.keys(m.progs).includes('A'), true);
  m.tap('function', 'i:3', 'i:1', 'sto', 'i:R', 'i::', 'i:π', 'i:R', 'sq', 'exe', 'back');
  assert.equal(m.progs.A, '?→R:πR²\n');
  m.tap('i:2', 'exe', 'i:2', 'exe'); assert.ok(m.vars.Ans && Math.abs(m.vars.Ans.r.f - 4 * Math.PI) < 1e-9);
});

test('5800P: sample programs and formulas', () => {
  const m = make('prg').tap('file', 'down', 'exe'); // QUADRATIC is second
  m.tap('i:1', 'exe', 'i:neg', 'i:5', 'exe', 'i:6', 'exe'); assert.equal(m.top.lines.at(-1).v.r.f, 3);
  m.tap('exe'); assert.equal(m.top.lines.at(-1).v.r.f, 2);
  m.tap('back', 'mode', 'i:1', 'fmla', 'down', 'i:2', 'i:8', 'exe', 'i:7', 'exe', 'i:9', 'exe');
});

test('991EX: icon menu, OPTN, prompts and memory', () => {
  const m = make('ex');
  m.tap('i:sin(', 'i:6', 'i:0', 'i:)', 'exe'); assert.equal(m.out(), '(√3)/(2)');
  m.tap('sd'); assert.equal(m.out(), '0.8660254038');
  m.tap('ac', 'i:7', 'exe', 'sto', 'i:A', 'ac', 'recalllist', 'i:A', 'sq', 'exe'); assert.equal(m.out(), '49');
  m.tap('ac', 'undo', 'exe'); assert.equal(m.out(), '49');
  m.tap('ac', 'i:X', 'sq', 'calc', 'i:5', 'exe'); assert.equal(m.out(), '25');
  m.tap('ac', 'i:X', 'sq', 'i:=', 'i:2', 'solve', 'i:1', 'exe'); assert.ok(Math.abs(m.vars.X.r.f - Math.SQRT2) < 1e-9);
  m.tap('ac', 'ac', 'const', 'i:1', 'i:3', 'exe'); assert.equal(m.out(), '299792458');
  m.tap('mode', 'i:2', 'i:(', 'i:1', 'i:+', 'i:i', 'i:)', 'sq', 'exe'); assert.equal(m.out(), '2i');
  m.tap('ac', 'i:2', 'angeng', 'i:6', 'i:0', 'exe'); assert.equal(m.out(), '1+√3i');
  m.tap('mode', 'i:3', 'xp', 'i:neg', 'i:tan(', 'i:+', 'i:1', 'exe'); assert.equal(m.out(), 'B0');
  m.tap('i:⁻¹', 'exe'); assert.equal(m.out(), 'C');
  m.tap('mode', 'i:4', 'i:1', 'i:2', 'i:2'); for (const x of '1234') m.tap(`i:${x}`, 'exe');
  m.tap('ac', 'tools', 'down', 'down', 'i:1'); assert.equal(m.top.kind, 'matrix');
  m.tap('ac', 'tools', 'down', 'i:4', 'tools', 'i:3', 'i:)', 'exe'); assert.equal(m.out(), '-2');
});

test('991EX: statistics, table, equation and inequality', () => {
  const m = make('ex').tap('mode', 'i:6', 'i:1'); for (const x of '12345') m.tap(`i:${x}`, 'exe');
  m.tap('tools', 'i:3'); assert.equal(m.top.items[0][1], 3);
  m.tap('mode', 'i:9', 'i:X', 'sq', 'exe', 'exe', 'exe', 'exe', 'exe'); assert.equal(m.top.o.get(4, 1).r.f, 25);
  m.tap('mode', 'i:neg', 'i:2', 'i:2', 'i:1', 'exe').type('-5').tap('exe', 'i:6', 'exe', 'exe');
  assert.deepEqual(m.top.items.slice(0, 2).map(i => i.v.r.f), [3, 2]);
  m.tap('mode', 'dms', 'i:2', 'i:2', 'i:1', 'exe').type('-5').tap('exe', 'i:6', 'exe', 'exe'); assert.equal(m.top.items.length, 1);
  m.tap('mode', 'i:⁻¹', 'i:1', 'i:2', 'exe', 'i:4', 'exe', 'i:6', 'exe'); assert.equal(m.top.items[0].v.r.f, 3);
});
test('menu names are kept as type, and wiping an area removes them', async () => {
  const { LCD } = await import('../src/lcd.js'), l = new LCD(192, 63);
  l.text(4, 3, 'Statistics', 'menu'); l.text(4, 40, 'Table', 'menu'); assert.deepEqual(l.words.map(w => w.s), ['Statistics', 'Table']);
  l.rect(0, 30, 192, 33, 0); assert.deepEqual(l.words.map(w => w.s), ['Statistics']); l.clear(); assert.equal(l.words.length, 0);
});
