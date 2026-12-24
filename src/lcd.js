// Dot-matrix framebuffer and fonts. 5x7 glyphs are stored as column bytes, bit 0 on top.
const HEX = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0000050300 001C224100 0041221C00 '
  + '2A1C7F1C2A 08083E0808 0050300000 0808080808 0060600000 2010080402 3E4141413E 00427F4000 4261514946 2141454B31 '
  + '1814127F10 2745454539 3C4A494930 0171090503 3649494936 064949291E 0036360000 0056360000 0814224100 1414141414 '
  + '0041221408 0201510906 3E415D594E 7E1111117E 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415132 '
  + '7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F020C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E '
  + '7F09192946 2649494932 01017F0101 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6151494543 007F414100 '
  + '0204081020 0041417F00 0402010204 4040404040 0003070800 2054545478 7F48444438 3844444428 384444487F 3854545418 '
  + '087E090102 0C5252523E 7F08040478 00447D4000 2040443D00 7F10284400 00417F4000 7C04780478 7C08040478 3844444438 '
  + '7C14141408 081414187C 7C08040408 4854545424 043F444020 3C4040207C 1C2040201C 3C4030403C 4428102844 0C5050503C '
  + '4464544C44 0008364100 0000770000 0041360800 0201020402';
const G = {};
HEX.split(' ').forEach((h, i) => { G[String.fromCharCode(32 + i)] = h.match(/../g).map(b => parseInt(b, 16)); });
const art = (name, rows) => {
  const w = Math.max(...rows.split('/').map(r => r.length));
  G[name] = [...Array(w)].map((_, x) => rows.split('/').reduce((b, r, y) => b | (r[x] === '#' ? 1 << y : 0), 0));
};
art('π', '...../...../#####/.#.#./.#.#./.#.#./.#..#'); art('×', '...../#...#/.#.#./..#../.#.#./#...#/.....');
art('÷', '...../..#../...../#####/...../..#../.....'); art('→', '...../..#../...#./#####/...#./..#../.....');
art('←', '...../..#../.#.../#####/.#.../..#../.....'); art('▸', '#..../##.../###../####./###../##.../#....');
art('∠', '...../...../...#./..#../.#.../#####/.....'); art('°', '.##../#..#./#..#./.##../...../...../.....');
art('′', '..#../..#../.#.../...../...../...../.....'); art('″', '.#.#./.#.#./#.#../...../...../...../.....');
art('θ', '.###./#...#/#...#/#####/#...#/#...#/.###.'); art('◢', '...../....#/...##/..###/.####/#####/.....');
art('↵', '...../....#/..#.#/.#..#/#####/.#.../..#..'); art('≠', '...../...#./#####/..#../#####/.#.../.....');
art('≤', '...#./..#../.#.../..#../...#./...../.###.'); art('≥', '.#.../..#../...#./..#../.#.../...../.###.');
art('⇒', '...../..#../###../...##/###../..#../.....'); art('√', '..###/..#../..#../..#../#.#../.##../..#..');
art('Σ', '#####/#..../.#.../..#../.#.../#..../#####'); art('∫', '..##./..#.#/..#../..#../..#../#.#../.##..');
art('σ', '...../...../.####/#..#./#..#./#..#./.##..'); art('μ', '...../...../#..#./#..#./#..#./###.#/#....');
art('λ', '##.../..#../..#../.#.#./#...#/#...#/.....'); art('α', '...../...../.##.#/#..#./#..#./#..#./.##.#');
art('γ', '...../#...#/#...#/.#.#./..#../..#../..#..'); art('ε', '...../...../.###./#..../.##../#..../.###.');
art('Φ', '..#../.###./#.#.#/#.#.#/#.#.#/.###./..#..'); art('ħ', '.#.../###../.#.../.###./.#..#/.#..#/.#..#');
art('∞', '...../...../.#.#./#.#.#/#.#.#/.#.#./.....'); art('•', '...../...../.##../.##../...../...../.....');
art('²', '###../..#../###../#..../###../...../.....'); art('³', '###../..#../###../..#../###../...../.....');
art('⁻', '...../...../###../...../...../...../.....'); art('¹', '.#.../##.../.#.../.#.../###../...../.....');
art('₁', '...../...../...../.#.../##.../.#.../.#...'); art('₂', '...../...../...../##.../..#../.#.../###..');
art('₃', '...../...../...../##.../.#.../..#../##...'); art('₄', '...../...../...../#.#../#.#../###../..#..');
art('₀', '...../...../...../###../#.#../#.#../###..'); art('x̄', '.###./...../#...#/.#.#./..#../.#.#./#...#');
art('ȳ', '.###./...../#..#./#..#./.###./...#./.##..'); art('x̂', '..#../.#.#./...../#..#./.##../.##../#..#.');
art('ŷ', '..#../.#.#./...../#..#./.###./...#./.##..'); art('ᵈ', '..#../..#../.##../#.#../.##../...../.....');
art('ʳ', '...../#.#../##.../#..../#..../...../.....'); art('ᵍ', '.##../#.#../.##../..#../##.../...../.....');
art('ˣ', '#.#../.#../#.#../...../...../...../.....'); art('⌟', '....#/....#/....#/....#/....#/#####/.....');
art('neg', '...../...../...../####./...../...../.....'); art('𝐏', '####./#...#/#...#/####./#..../#..../#....');
art('𝐂', '.###./#...#/#..../#..../#..../#...#/.###.'); art('𝑖', '...#./...../..##./...#./..#../..#../..##.');
art('ℯ', '...../...../..##./.#..#/.###./.#.../..##.'); art('▲', '...../..#../.###./#####/...../...../.....');
art('▼', '...../...../...../#####/.###./..#../.....'); art('ᴇ', '...../...../####./#..../###../#..../####.');
art('Π', '#####/.#.#./.#.#./.#.#./.#.#./.#.#./.#.#.');

const S = {}; // 3x5
const sm = (k, r) => { S[k] = [0, 1, 2].map(x => [...r].reduce((b, d, y) => b | ((parseInt(d, 8) >> (2 - x)) & 1) << y, 0)); };
('0:75557 1:26227 2:71747 3:71717 4:55711 5:74717 6:74757 7:71122 8:75757 9:75717 A:25755 B:65656 C:34443 D:65556 E:74647 F:74644 '
  + 'G:34553 H:55755 I:72227 J:11152 K:55655 L:44447 M:57755 N:65555 O:25552 P:65644 Q:25563 R:65655 S:34216 T:72222 U:55557 V:55552 W:55775 X:55255 Y:55222 Z:71247 '
  + 'a:03557 b:46556 c:03443 d:13553 e:02743 f:12722 g:03531 h:46555 i:20222 j:10112 k:45665 l:62227 m:07755 n:06555 o:02552 p:06564 q:03531 r:03444 s:03616 t:27221 u:05557 v:05552 w:05577 x:05225 y:05531 z:07247 '
  + '+:02720 neg:00700 -:00700 .:00002 =:07070 (:12221 ):42224 ,:00024 ×:05250 ÷:20702 /:11244 °:25200 ′:22000 ″:55000 π:07555 !:22202 <:12421 >:42124 [:32223 ]:62226 √:11152 Σ:74247 θ:25752 𝑖:20222 ℯ:02743 •:00200 ²:71747 ∠:01270')
  .split(' ').forEach(s => { const i = s.lastIndexOf(':'); sm(s.slice(0, i), s.slice(i + 1)); });
S[' '] = [0, 0, 0];
S.π = [1, 31, 1, 31, 1];

// Tall face: 5x7 stretched to 10 rows, as on the high-resolution models.
const MAP = [0, 1, 1, 2, 3, 3, 4, 5, 5, 6];
const stretch = cols => cols.map(c => MAP.reduce((b, r, y) => b | ((c >> r) & 1) << y, 0));
// Letters with real descenders, 4 x 12.
const LOW = {};
Object.entries({
  p: '../../../###./#..#/#..#/#..#/#..#/#..#/###./#.../#...', q: '../../../.###/#..#/#..#/#..#/#..#/#..#/.###/...#/...#',
  g: '../../../.###/#..#/#..#/#..#/#..#/#..#/.###/...#/###.', y: '../../../#..#/#..#/#..#/#..#/#..#/#..#/.###/...#/###.',
}).forEach(([k, r]) => { LOW[k] = [0, 1, 2, 3].map(x => r.split('/').reduce((b, s, y) => b | (s[x] === '#' ? 1 << y : 0), 0)); });
// Raised and lowered figures drawn at their own size: stretching the 3-dot ones leaves them unreadable.
Object.entries({
  '²': '.##./#..#/...#/..#./.#../####', '³': '###./...#/.##./...#/...#/###.', '¹': '.#./##./.#./.#./.#./###', '⁻': '.../.../.../###',
  '₀': '..../..../..../..../..../.##./#..#/#..#/#..#/#..#/.##.', '₁': '.../.../.../.../.../.#./##./.#./.#./.#./###', '₂': '..../..../..../..../..../.##./#..#/...#/..#./.#../####',
  '₃': '..../..../..../..../..../###./...#/.##./...#/...#/###.', '₄': '..../..../..../..../..../#..#/#..#/#..#/####/...#/...#',
}).forEach(([k, r]) => { LOW[k] = [...r.split('/')[0]].map((_, x) => r.split('/').reduce((b, s, y) => b | (s[x] === '#' ? 1 << y : 0), 0)); });
const NARROW = new Set('abcdeghnopqrsuyzABCDEFGHOPRSUZ023568 9');
const trim = cols => { const a = cols.findIndex(Boolean); if (a < 0) return [0, 0, 0]; let b = cols.length; while (!cols[b - 1]) b--; return cols.slice(a, b); };

// Working-line face: the tall letters widened from 5 to 7 columns.
const widen = g => (g.length === 5 ? [0, 1, 1, 2, 3, 3, 4].map(i => g[i]) : g);
const THIN = new Set('1il.,!:|′″°²³⁻¹₀₁₂₃₄()[]');

export const FONTS = {
  calc: { h: 10, a: 5, get: c => (THIN.has(c) ? trim(FONTS.tall.get(c)) : widen(FONTS.tall.get(c))), gap: 1 },
  main: { h: 7, a: 3, get: c => G[c] || G['?'], gap: 1 },
  tall: { h: 10, a: 5, get: c => LOW[c] || stretch(G[c] || G['?']), gap: 1 },
  small: { h: 5, a: 2, get: c => S[c] || S[c.toUpperCase()] || [7, 5, 7], gap: 1 },
  menu: { h: 10, a: 5, get: c => { if (LOW[c]) return LOW[c]; const g = G[c] || G['?']; return stretch(c === 't' ? g.slice(0, 4) : NARROW.has(c) ? g.filter((_, i) => i !== 2) : trim(g)); }, gap: 1 },
};
const cache = new Map();
const glyph = (font, c) => {
  let m = cache.get(font); if (!m) cache.set(font, m = new Map());
  let g = m.get(c); if (!g) m.set(c, g = FONTS[font].get(c));
  return g;
};
// Splits text into glyph names, keeping combining marks attached.
export const split = s => (Array.isArray(s) ? s : s === 'neg' ? ['neg'] : [...s].reduce((o, c) => { if (/[\u0304\u0302]/.test(c)) o[o.length - 1] += c; else o.push(c); return o; }, []));
export const textW = (s, font) => split(s).reduce((w, c) => w + glyph(font, c).length + 1, 0);

export class LCD {
  constructor(w, h) { this.w = w; this.h = h; this.b = new Uint8Array(w * h); this.clear(); }
  clear() { this.b.fill(0); this.clip = null; this.words = []; this.flips = []; }
  px(x, y, v = 1) {
    const c = this.clip;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || (c && (x < c[0] || y < c[1] || x >= c[2] || y >= c[3]))) return;
    this.b[y * this.w + x] = v;
  }
  rect(x, y, w, h, v = 1) {
    if (!v) this.words = this.words.filter(t => t.x < x || t.x >= x + w || t.y + 5 < y || t.y + 5 >= y + h);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, v);
  }
  box(x, y, w, h) { this.rect(x, y, w, 1); this.rect(x, y + h - 1, w, 1); this.rect(x, y, 1, h); this.rect(x + w - 1, y, 1, h); }
  invert(x, y, w, h) { this.flips.push([x, y, w, h]); for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.b[j * this.w + i] ^= 1; }
  text(x, y, s, font = 'main') {
    // Menu names are set in smooth type: squeezed into four dots a letter they are hard to read.
    if (font === 'menu' && typeof s === 'string') { const w = textW(s, font) - 1; this.words.push({ x, y, s, w }); return x + w + 1; }
    for (const c of split(s)) {
      const g = glyph(font, c);
      for (let i = 0; i < g.length; i++) for (let j = 0; j < 12; j++) if ((g[i] >> j) & 1) this.px(x + i, y + j);
      x += g.length + 1;
    }
    return x;
  }
  right(y, s, font = 'main', edge = this.w) { this.text(edge - textW(s, font), y, s, font); }
  center(y, s, font = 'main') { this.text(Math.round((this.w - textW(s, font)) / 2), y, s, font); }
  art(x, y, rows) { rows.split('/').forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') this.px(x + i, y + j); })); }
  paint(ctx, dot, ink) {
    const gap = dot >= 7 ? 1 : 0;
    ctx.fillStyle = ink; ctx.beginPath(); // one path, so dots that touch leave no seam at fractional sizes
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.b[y * this.w + x]) ctx.rect(x * dot, y * dot, dot - gap, dot - gap);
    ctx.fill();
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = `600 ${dot * 11.6}px Barlow, sans-serif`;
    for (const t of this.words) {
      const cx = t.x + t.w / 2, cy = t.y + 5, light = this.flips.filter(([x, y, w, h]) => cx >= x && cx < x + w && cy >= y && cy < y + h).length % 2;
      const real = ctx.measureText(t.s).width, k = Math.min(1.06, (t.w * dot) / real);
      ctx.save(); if (light) ctx.globalCompositeOperation = 'destination-out'; // cut out of the dark bar
      ctx.translate(t.x * dot, (t.y + 9.3) * dot); ctx.scale(k, 1); ctx.fillText(t.s, 0, 0); ctx.restore();
    }
  }
}
