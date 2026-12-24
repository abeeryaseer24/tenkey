// Textbook layout of a row on the dot matrix. Boxes are measured around a
// maths axis: `a` rows above it, `d` rows below it.
import { split, textW, FONTS } from './lcd.js';

const SHOW = {
  nPr: '𝐏', nCr: '𝐂', i: '𝑖', e: 'ℯ', '÷R': '÷R', '⁻¹': '⁻¹', neg: 'neg', '▸t': '▸t', ra: 'a', rb: 'b', rc: 'c', rr: 'r',
  and: 'and', or: 'or', xor: 'xor', xnor: 'xnor', DimZ: 'DimZ', 'e^(': 'ℯ^(', '10^(': '10^(',
};
export function makeShow(face, constants, conversions) {
  return t => {
    if (SHOW[t]) return SHOW[t];
    if (/^h[A-F]$/.test(t)) return t[1];
    if (/^k\d\d$/.test(t)) return constants[Number(t.slice(1)) - 1][0];
    if (/^c\d\d$/.test(t)) return conversions[Number(t.slice(1)) - 1][0];
    if (t.startsWith('s:')) return t.slice(2);
    if (face.lowerXYZ && /^[XYZ]$/.test(t)) return t.toLowerCase();
    return t;
  };
}

// A square, cube or inverse is set like any other power, so every exponent has the same size and height.
const RAISED = { '²': ['2'], '³': ['3'], '⁻¹': ['neg', '1'] }, high = font => font === 'calc' || font === 'tall';
const raise = (X, prev, font) => {
  const hi = high(font), lift = prev.a - (hi ? 3 : 1), gap = hi ? 1 : 0;
  return { w: X.w + gap, a: lift + height(X) - 1, d: 0, draw(l, x, y) { X.draw(l, x + gap, y - lift - X.d); } };
};
const small = { calc: 'main', main: 'small', tall: 'main', small: 'small' };

export function layout(row, font, show, cur) {
  const F = FONTS[font], base = { a: F.a, d: F.h - 1 - F.a };
  if (!row.length) {
    const w = font === 'small' ? 3 : 5, me = cur && cur.row === row;
    return { w: w + 1, ...base, draw(l, x, y) { if (row.up) l.box(x, y - base.a, w, F.h); if (me) cur.at = [x, y - base.a, F.h]; } };
  }
  const items = [];
  let w = 0, a = base.a, d = base.d, prev = base;
  row.forEach(t => {
    const b = typeof t === 'string' ? (RAISED[t] ? raise(glyphs(RAISED[t], small[font]), prev, font) : glyphs(show(t), font)) : template(t, font, show, cur, prev);
    items.push([w, b]); w += b.w; a = Math.max(a, b.a); d = Math.max(d, b.d); prev = b;
  });
  return {
    w, a, d,
    draw(l, x, y) {
      items.forEach(([dx, b], i) => {
        if (cur && cur.row === row && cur.i === i) cur.at = [x + dx - 1, y - base.a, F.h];
        b.draw(l, x + dx, y);
      });
      if (cur && cur.row === row && cur.i >= row.length) cur.at = [x + w, y - base.a, F.h];
    },
  };
}
const glyphs = (s, font) => {
  const g = split(s), F = FONTS[font];
  return { w: textW(g, font), a: F.a, d: F.h - 1 - F.a, draw(l, x, y) { l.text(x, y - F.a, g, font); } };
};
const height = b => b.a + b.d + 1;

function template(n, font, show, cur, prev) {
  const sm = small[font], L = (r, f = font) => layout(r, f, show, cur);
  const s = n.s;
  switch (n.k) {
    case 'frac': case 'mixed': {
      const [p, r] = n.k === 'frac' ? s : s.slice(1), P = L(p), R = L(r), W = n.k === 'mixed' ? L(s[0]) : null;
      const off = W ? W.w : 0, w = Math.max(P.w, R.w) + 1;
      return {
        w: off + w + 2, a: Math.max(height(P) + 1, W ? W.a : 0), d: Math.max(height(R) + 1, W ? W.d : 0),
        draw(l, x, y) {
          if (W) W.draw(l, x, y);
          x += off; l.rect(x, y, w, 1);
          P.draw(l, x + ((w - P.w + 1) >> 1), y - 2 - P.d); R.draw(l, x + ((w - R.w + 1) >> 1), y + 2 + R.a);
        },
      };
    }
    case 'sqrt': case 'cbrt': case 'nroot': {
      const X = L(s[s.length - 1]), I = n.k === 'cbrt' ? layout(['3'], sm, show) : n.k === 'nroot' ? L(s[0], sm) : null;
      const off = I ? Math.max(0, I.w - 2) : 0, a = X.a + 2;
      return {
        w: off + X.w + 5, a: Math.max(a, I ? height(I) + 1 : 0), d: X.d,
        draw(l, x, y) {
          if (I) I.draw(l, x, y - (I.d + 2) + (X.d > 4 ? X.d - 4 : 0));
          x += off;
          const top = y - a, bot = y + X.d;
          l.rect(x + 3, top, 1, bot - top + 1); l.rect(x + 3, top, X.w + 1, 1);
          l.px(x + 2, bot - 1); l.px(x + 1, bot - 2); l.px(x, bot - 1 - 1);
          X.draw(l, x + 5, y);
        },
      };
    }
    case 'pow': return raise(L(s[0], sm), prev, font);
    case 'abs': {
      const X = L(s[0]);
      return { w: X.w + 5, a: X.a + 1, d: X.d + 1, draw(l, x, y) { l.rect(x, y - X.a - 1, 1, height(X) + 2); X.draw(l, x + 2, y); l.rect(x + X.w + 2, y - X.a - 1, 1, height(X) + 2); } };
    }
    case 'logb': {
      const T = glyphs('log', font), B = L(s[0], sm), P = glyphs('(', font), X = L(s[1]), Q = glyphs(')', font), drop = T.d + 1;
      return {
        w: T.w + B.w + P.w + X.w + Q.w, a: Math.max(T.a, X.a), d: Math.max(drop + B.d, X.d),
        draw(l, x, y) { T.draw(l, x, y); x += T.w; B.draw(l, x, y + drop); x += B.w; P.draw(l, x, y); x += P.w; X.draw(l, x, y); Q.draw(l, x + X.w, y); },
      };
    }
    case 'int': {
      const X = L(s[0]), A = L(s[1], sm), B = L(s[2], sm), D = glyphs('dx', font);
      const a = Math.max(X.a + 1, height(B) + 1), d = Math.max(X.d + 1, height(A) + 1), lw = Math.max(A.w, B.w);
      return {
        w: 5 + lw + X.w + D.w + 1, a, d,
        draw(l, x, y) {
          l.rect(x + 2, y - a + 1, 1, a + d - 1); l.px(x + 3, y - a); l.px(x + 4, y - a + 1); l.px(x + 1, y + d); l.px(x, y + d - 1);
          B.draw(l, x + 5, y - a + B.a); A.draw(l, x + 5, y + d - A.d);
          X.draw(l, x + 5 + lw, y); D.draw(l, x + 5 + lw + X.w, y);
        },
      };
    }
    case 'diff': {
      const H = template({ k: 'frac', s: [['d'], ['d', 'X']] }, sm, () => '', null, prev);
      const F = template({ k: 'frac', s: [[...'d'], [...'dx']] }, sm, t => t, null, prev), P = glyphs('(', font), X = L(s[0]), Q = glyphs(')', font), T = glyphs(['x', '='], sm), V = L(s[1], sm);
      const bar = Math.max(X.a, 4) + 1, low = Math.max(X.d, 3) + 1;
      return {
        w: F.w + P.w + X.w + Q.w + 2 + T.w + V.w, a: Math.max(F.a, bar), d: Math.max(F.d, low + V.d, H.d),
        draw(l, x, y) {
          F.draw(l, x, y); x += F.w; P.draw(l, x, y); x += P.w; X.draw(l, x, y); x += X.w; Q.draw(l, x, y); x += Q.w;
          l.rect(x, y - bar, 1, bar + low); T.draw(l, x + 2, y + low); V.draw(l, x + 2 + T.w, y + low);
        },
      };
    }
    case 'sum': case 'prod': {
      const G = glyphs(n.k === 'sum' ? 'Σ' : 'Π', font), X = L(s[0]), T = glyphs(['x', '='], sm), A = L(s[1], sm), B = L(s[2], sm);
      const P = glyphs('(', font), Q = glyphs(')', font), lw = Math.max(G.w, T.w + A.w, B.w);
      return {
        w: lw + P.w + X.w + Q.w, a: Math.max(X.a, G.a + 1 + height(B)), d: Math.max(X.d, G.d + 1 + height(A)),
        draw(l, x, y) {
          G.draw(l, x + ((lw - G.w) >> 1), y); B.draw(l, x + ((lw - B.w) >> 1), y - G.a - 2 - B.d + 1);
          const ly = y + G.d + 1 + A.a; T.draw(l, x, ly); A.draw(l, x + T.w, ly);
          x += lw; P.draw(l, x, y); x += P.w; X.draw(l, x, y); Q.draw(l, x + X.w, y);
        },
      };
    }
    default: return glyphs('?', font);
  }
}
