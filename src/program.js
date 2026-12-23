// Interpreter for the programmable model's language. run() is a generator:
// it yields {type:'input'|'show'|'text'|'tick'|'cls'|'locate'} and receives input values.
import { CalcError } from './num.js';
import { parse, evaluate, lex, num, real } from './eval.js';
import { int } from './num.js';

const KEYWORDS = ['IfEnd', 'If', 'Then', 'Else', 'For', 'To', 'Step', 'Next', 'WhileEnd', 'While', 'Do', 'LpWhile', 'Lbl', 'Goto', 'Prog', 'Break', 'Return', 'Stop', 'Cls', 'Locate', 'Isz', 'Dsz', 'Deg', 'Rad', 'Gra', 'Fix', 'Sci', 'Norm', 'ClrMemory', 'ClrStat'];
const KW = new RegExp(`^(${KEYWORDS.join('|')})(?![a-z(])`);
const syn = pos => { throw new CalcError('Syntax', pos); };

// Source text -> flat list of statements.
export function compile(src) {
  const parts = []; // {t: text, end: separator, pos}
  let buf = '', quote = false, start = 0;
  const flush = (end, i) => { if (buf.trim() || end === '◢') parts.push({ t: buf.trim(), end, pos: start }); buf = ''; start = i + 1; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"') { quote = !quote; buf += c; continue; }
    if (!quote) {
      if (c === ':' || c === '\n' || c === '◢') { flush(c, i); continue; }
      if (c === '⇒') { parts.push({ t: buf.trim(), end: '⇒', pos: start }); buf = ''; start = i + 1; continue; }
      const m = /^(Then|Else)(?![a-z])/.exec(src.slice(i));
      if (m && (i === 0 || !/[A-Za-z]/.test(src[i - 1]) || /[A-Z0-9]/.test(src[i - 1]))) {
        flush('', i - 1); parts.push({ t: m[0], end: '', pos: i }); i += 3; start = i + 1; continue;
      }
    }
    buf += c;
  }
  flush('', src.length);

  const ast = (s, pos) => { try { return parse(lex(s)); } catch (e) { e.pos = pos; throw e; } };
  const code = parts.map(p => {
    const { t, end, pos } = p, m = KW.exec(t), st = { pos, show: end === '◢' };
    if (end === '⇒') return { ...st, op: 'when', c: ast(t, pos) };
    if (!m) {
      const q = /^(?:"([^"]*)"\s*)?\?\s*(?:→\s*)?([A-Z])$/.exec(t);
      if (q) return { ...st, op: 'input', prompt: q[1], v: q[2] };
      if (/^"[^"]*"$/.test(t)) return { ...st, op: 'text', s: t.slice(1, -1) };
      if (!t) return { ...st, op: 'last' };
      return { ...st, op: 'expr', e: ast(t, pos) };
    }
    const op = m[0], rest = t.slice(op.length).trim();
    switch (op) {
      case 'If': case 'While': case 'LpWhile': return { ...st, op, c: ast(rest, pos) };
      case 'For': {
        const f = /^(.+?)→\s*([A-Z])\s*To(.+?)(?:Step(.+))?$/.exec(rest);
        if (!f) syn(pos);
        return { ...st, op, from: ast(f[1], pos), v: f[2], to: ast(f[3], pos), step: f[4] ? ast(f[4], pos) : null };
      }
      case 'Lbl': case 'Goto': if (!/^([0-9]{1,2}|[A-Z])$/.test(rest)) syn(pos); return { ...st, op, n: rest };
      case 'Prog': { const q = /^"([^"]+)"$/.exec(rest); if (!q) syn(pos); return { ...st, op, n: q[1] }; }
      case 'Isz': case 'Dsz': if (!/^[A-Z]$/.test(rest)) syn(pos); return { ...st, op, v: rest };
      case 'Fix': case 'Sci': case 'Norm': if (!/^\d$/.test(rest)) syn(pos); return { ...st, op, n: Number(rest) };
      case 'Locate': {
        const a = /^([^,]+),([^,]+),(.+)$/.exec(rest); if (!a) syn(pos);
        const s = /^"([^"]*)"$/.exec(a[3].trim());
        return { ...st, op, x: ast(a[1], pos), y: ast(a[2], pos), s: s ? s[1] : null, e: s ? null : ast(a[3], pos) };
      }
      default: if (rest) syn(pos); return { ...st, op };
    }
  });

  // Match blocks.
  const stack = [], pop = (i, ...ops) => { const j = stack.pop(); if (j === undefined || !ops.includes(code[j].op)) syn(code[i].pos); return j; };
  code.forEach((s, i) => {
    if (['If', 'For', 'While', 'Do'].includes(s.op)) stack.push(i);
    if (s.op === 'Then' && (i === 0 || code[i - 1].op !== 'If')) syn(s.pos);
    if (s.op === 'Else') { const j = pop(i, 'If'); code[j].else = i; s.iff = j; stack.push(i); }
    if (s.op === 'IfEnd') { const j = pop(i, 'If', 'Else'); code[j].end = i; if (code[j].op === 'Else') code[code[j].iff].end = i; }
    if (s.op === 'Next') { const j = pop(i, 'For'); code[j].end = i; s.top = j; }
    if (s.op === 'WhileEnd') { const j = pop(i, 'While'); code[j].end = i; s.top = j; }
    if (s.op === 'LpWhile') { const j = pop(i, 'Do'); code[j].end = i; s.top = j; }
  });
  if (stack.length) syn(code[stack.pop()].pos);
  return code;
}

export function* run(src, env, getProgram, depth = 0) {
  if (depth > 10) throw new CalcError('Stack');
  const code = compile(src), truth = e => real(evaluate(e, env)).f !== 0;
  const loops = new Map();
  let last = null, ticks = 0;
  const exitLoop = pc => { // innermost loop around pc
    let best = -1;
    code.forEach((s, i) => { if (['For', 'While', 'Do'].includes(s.op) && i < pc && s.end > pc) best = i; });
    if (best < 0) syn(code[pc].pos);
    return code[best].end + 1;
  };
  for (let pc = 0; pc < code.length;) {
    const s = code[pc];
    if (++ticks % 200 === 0) yield { type: 'tick' };
    try {
      let next = pc + 1;
      switch (s.op) {
        case 'expr': last = evaluate(s.e, env); if (last.t === 'n') env.vars.Ans = last; break;
        case 'last': break;
        case 'text': yield { type: 'text', s: s.s, wait: s.show }; break;
        case 'input': { const v = yield { type: 'input', prompt: s.prompt, name: s.v, old: env.vars[s.v] }; if (v) env.vars[s.v] = v; break; }
        case 'when': if (!truth(s.c)) next = pc + 2; break;
        case 'If': if (!truth(s.c)) next = (s.else ?? s.end) + 1; break;
        case 'Else': next = s.end + 1; break;
        case 'For': {
          const from = evaluate(s.from, env), to = real(evaluate(s.to, env)).f, step = s.step ? real(evaluate(s.step, env)).f : 1;
          if (step === 0) throw new CalcError('Argument');
          env.vars[s.v] = from; loops.set(pc, { to, step });
          if (step > 0 ? from.r.f > to : from.r.f < to) next = s.end + 1;
          break;
        }
        case 'Next': {
          const f = code[s.top], l = loops.get(s.top); if (!l) syn(s.pos);
          const v = evaluate(parse([f.v, '+', '(', ...lex(String(l.step)), ')']), env);
          env.vars[f.v] = v;
          if (l.step > 0 ? v.r.f <= l.to : v.r.f >= l.to) next = s.top + 1;
          break;
        }
        case 'While': if (!truth(s.c)) next = s.end + 1; break;
        case 'WhileEnd': next = s.top; break;
        case 'LpWhile': if (truth(s.c)) next = s.top + 1; break;
        case 'Break': next = exitLoop(pc); break;
        case 'Goto': { const j = code.findIndex(x => x.op === 'Lbl' && x.n === s.n); if (j < 0) throw new CalcError('Go'); next = j + 1; break; }
        case 'Isz': case 'Dsz': {
          const v = evaluate(parse([s.v, s.op === 'Isz' ? '+' : '-', '1']), env); env.vars[s.v] = v;
          if (v.r.f === 0) next = pc + 2;
          break;
        }
        case 'Prog': {
          const p = getProgram(s.n); if (p === undefined) throw new CalcError('Go');
          const r = yield* run(p, env, getProgram, depth + 1);
          if (r.stop) return r;
          if (r.last) last = r.last;
          break;
        }
        case 'Return': return { last };
        case 'Stop': return { last, stop: true };
        case 'Cls': yield { type: 'cls' }; break;
        case 'Locate': yield { type: 'locate', x: real(evaluate(s.x, env)).f, y: real(evaluate(s.y, env)).f, s: s.s, v: s.e && evaluate(s.e, env) }; break;
        case 'Deg': case 'Rad': case 'Gra': env.angle = s.op[0]; break;
        case 'Fix': case 'Sci': case 'Norm': env.setFormat(s.op.toLowerCase(), s.n); break;
        case 'ClrMemory': Object.keys(env.vars).forEach(k => { env.vars[k] = num(int(0)); }); break;
        default: break;
      }
      if (s.show && s.op !== 'text' && last) yield { type: 'show', v: last };
      pc = next;
    } catch (e) { if (e instanceof CalcError && typeof e.pos !== 'number') e.pos = s.pos; throw e; }
  }
  return { last };
}
