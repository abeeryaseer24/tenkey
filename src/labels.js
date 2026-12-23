// Keycap legends that no font carries, drawn as small outline icons.
const svg = (w, body) => `<svg viewBox="0 0 ${w} 24" aria-hidden="true">${body}</svg>`;
const solid = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const open = (x, y, w, h, s = 1.8) => `<rect x="${x + s / 2}" y="${y + s / 2}" width="${w - s}" height="${h - s}" fill="none" stroke="currentColor" stroke-width="${s}"/>`;
const line = (d, s = 2.2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"/>`;
const sharp = (d, s = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${s}"/>`;
const ICONS = {
  frac: svg(24, solid(6, 0, 12, 8.5) + solid(1, 11, 22, 2) + open(6, 15.5, 12, 8.5)),
  mixed: svg(32, solid(0, 8, 11, 8) + open(18, 0, 10, 8) + solid(14, 11, 18, 2) + open(18, 16, 10, 8)),
  sqrt: svg(28, sharp('M1 14l3-1.5 4.5 9L13 3h2', 2.2) + solid(15, 9, 13, 13)),
  cbrt: svg(28, sharp('M3 15l2.6-1.3 4.2 8L14 4.500h14', 2.2) + solid(17, 9, 9, 12) + '<text x="0" y="9" font-size="11">3</text>'),
  nroot: svg(30, solid(0, 1, 8, 7) + sharp('M4 15l2.600-1.300 4 8L15 4.500h14', 2.200) + open(18, 9, 10, 12)),
  pow: svg(26, solid(0, 8, 16, 16) + open(18, 0, 8, 9)),
  inv: svg(34, solid(0, 11, 12, 12) + '<text x="13" y="11" font-size="17">−1</text>'),
  sq: svg(28, solid(0, 8, 16, 16) + '<text x="18" y="11" font-size="16">2</text>'),
  pw: '<svg viewBox="0 0 11 24" style="height:.8em" aria-hidden="true"><rect x="1" y="-3" width="10" height="9"/></svg>',
  logb: `log${svg(22, solid(1, 14, 8, 8) + open(12, 3, 9, 18))}`,
  e10: `×10${svg(9, solid(0, -4, 9, 8))}`,
  int: svg(34, line('M11 2.500c-1-2-4-2-4.500 2L4 20c-.6 3-3 3-4 1.500', 2) + open(12, -1, 7, 8, 1.600) + open(8, 17, 7, 7, 1.600) + solid(21, 8, 13, 8)),
  diff: svg(32, '<text x="1" y="9" font-size="12" font-style="italic">d</text>' + solid(0, 11, 14, 1.800) + '<text x="0" y="23" font-size="12" font-style="italic">dx</text>' + solid(18, 8, 13, 8)),
  sum: svg(28, sharp('M12 5H2l5 7-5 7h10', 2) + solid(4, -2, 6, 4.500) + open(4, 21, 7, 4.500, 1.300) + solid(16, 8, 12, 8)),
  abc: '<svg viewBox="0 0 58 24" style="height:1.050em" aria-hidden="true"><text x="0" y="17" font-size="15">a</text><text x="10" y="10" font-size="13">b</text><rect x="10" y="12" width="9" height="1.600"/><text x="11" y="23" font-size="13">c</text><path d="M25 9h12M25 14h12M28 6l-4 5.500 4 5.500M34 6l4 5.500-4 5.500" fill="none" stroke="currentColor" stroke-width="1.800"/><text x="43" y="10" font-size="13">d</text><rect x="43" y="12" width="9" height="1.600"/><text x="44" y="23" font-size="13">c</text></svg>',
  home: svg(26, line('M2 12L13 2l11 10M4.500 11v11h17V11')), sliders: svg(28, line('M1 5h26M1 12h26M1 19h26M18 2.500v5M9 9.500v5M20 16.500v5', 2.400)),
  back: svg(28, line('M9 2L2 8l7 6M3 8h15c9 0 9 13 0 13H8')), up: svg(24, line('M4 19l8-14 8 14', 2.600)), down: svg(24, line('M4 5l8 14 8-14', 2.600)),
  left: svg(24, line('M19 5L4 12l15 7', 2.600)), right: svg(24, line('M5 5l15 7-15 7', 2.600)), pgup: svg(26, line('M2 12L13 3l11 9M2 22l11-9 11 9', 2.600)), pgdn: svg(26, line('M2 2l11 9 11-9M2 12l11 9 11-9', 2.600)),
  shift: svg(24, line('M12 1L3 11h4.500v12h9V11H21z', 1.800)),
  var: svg(38, line('M1 7h11M9 3.500L12.500 7 9 10.500M13 16H2M5.500 12.500L2 16l3.500 3.500', 1.800) + sharp('M17 9V1.500h20v21H17V19', 1.900) + '<text x="20" y="18" font-size="21" font-style="italic" font-family="Times New Roman,serif">x</text>'),
  book: svg(32, line('M16 6L3 2v16l13 4 13-4V2zM16 6v16', 2.200)), dots: svg(34, '<g fill="none" stroke="currentColor" stroke-width="2.600"><circle cx="5" cy="12" r="3.300"/><circle cx="17" cy="12" r="3.300"/><circle cx="29" cy="12" r="3.300"/></g>'),
  del: svg(34, '<path fill-rule="evenodd" d="M9.500 2.500H33v19H9.500L1 12zM15 7l5 5-5 5 2.200 2.200 5-5 5 5L29.400 17l-5-5 5-5-2.200-2.200-5 5-5-5z"/>'),
  format: '<svg viewBox="0 0 92 84" style="height:1.950em" aria-hidden="true"><text x="46" y="53" font-size="32" text-anchor="middle">FORMAT</text><path d="M18 20C32 6 58 6 72 17M74 64C60 78 34 78 20 67" fill="none" stroke="currentColor" stroke-width="4"/><path d="M78 23l-14-2 9-11zM14 61l14 2-9 11z"/></svg>',
  tup: svg(24, line('M9 13h6', 2)), tdown: svg(24, '<path d="M7 9h10l-5 8z" fill="none" stroke="currentColor" stroke-width="1.800"/>'), tleft: svg(24, line('M15 8l-7 4 7 4', 2)), tright: svg(24, line('M9 8l7 4-7 4', 2)),
  oup: svg(24, sharp('M5 18L12 6l7 12z', 1.900)), odown: svg(24, sharp('M5 6l7 12 7-12z', 1.900)), oleft: svg(24, sharp('M18 5L6 12l12 7z', 1.900)), oright: svg(24, sharp('M6 5l12 7-12 7z', 1.900)),
};
export const legend = s => s.replace(/\{(\w+)\}/g, (_, k) => ICONS[k]);
const SPOKEN = { '{frac}': 'fraction', '{sqrt}': 'square root', '{pow}': 'power', '{sq}': 'square', '{logb}': 'log base', '{del}': 'delete', '{e10}': 'times ten to the power', '{format}': 'format', '{int}': 'integral', '{dots}': 'tools', '{var}': 'variable', '{book}': 'catalog', '{shift}': 'shift', '{up}': 'up', '{down}': 'down' };
export const spoken = (s, act) => SPOKEN[s] || s.replace(/<[^>]+>|[{}]/g, '').replace('<i>x</i>', 'x') || act;
