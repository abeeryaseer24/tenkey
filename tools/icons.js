// Renders the app icons: node tools/icons.js
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function shade(x, y) { // unit square -> rgb
  let c = mix([52, 54, 58], [10, 10, 12], Math.min(1, y * 1.3));
  const box = (l, t, r, b, k) => { const dx = Math.max(l + k - x, 0, x - (r - k)), dy = Math.max(t + k - y, 0, y - (b - k)); return Math.hypot(dx, dy) <= k; };
  if (box(0.17, 0.16, 0.83, 0.4, 0.03)) c = [216, 230, 223];
  if (box(0.6, 0.325, 0.78, 0.35, 0.005) || box(0.6, 0.27, 0.78, 0.295, 0.005)) c = [16, 24, 22];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
    const d = Math.hypot(x - (0.265 + k * 0.235), y - (0.555 + r * 0.225));
    if (d < 0.092) c = mix(r === 0 && k === 0 ? [222, 200, 98] : [104, 113, 118], r === 0 && k === 0 ? [170, 145, 48] : [68, 75, 79], (y - (0.463 + r * 0.225)) / 0.184);
  }
  return c;
}
export function png(size, f, ss = 4) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const s = [0, 0, 0];
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) f((x + (i + 0.5) / ss) / size, (y + (j + 0.5) / ss) / size).forEach((v, k) => { s[k] += v; });
    s.forEach((v, k) => { raw[y * (size * 3 + 1) + 1 + x * 3 + k] = Math.round(v / ss / ss); });
  }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(size); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [180, 192, 512]) writeFileSync(new URL(`../icons/${s}.png`, import.meta.url), png(s, shade));
