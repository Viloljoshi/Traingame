// Roofs that span platforms and tracks together: train sheds, station decks with halls on top, wide canopies.
import { chance, frame, mix, plate, shade } from './paint.js';
import { own, uv } from './signs.js';
import { span, spanKinds } from './spans.js';
import { gable, vault } from './walls.js';

const OVER = 8.35; // underside of anything over the wires
/** one hall as in public/data/station_looks.json */
export function* hall(k, h, style, info) {
  const f = frame(h.x, h.y, info.level(h.x, h.y), h.a);
  const deck = h.k === 'deck';
  const low = deck ? 7.95 : h.over ? OVER : 4.9;
  k.light(0.4);
  pillars(k, h, f, low, style, info);
  yield;
  if (span(k, h, f, low, style)) return;
  if (deck) yield* station(k, h, f, style);
  else if (h.k === 'shed' || h.k === 'gable') ridges(k, h, f, low, style);
  else sheets(k, h, f, low, style);
}
function pillars(k, h, f, low, style, info) {
  const old = h.k === 'shed' || h.k === 'gable';
  for (let i = 0; i < h.p.length; i += 2) {
    const [x, y] = [h.p[i], h.p[i + 1]];
    const z = info.ground(x, y);
    const tall = f.z + low - z;
    if (h.k === 'deck' || spanKinds.includes(h.k)) k.frame.box(x, y, z, 0.6, 0.6, tall, h.a, '#c2bbab', '');
    else k.frame.box(x, y, z, 0.3, 0.3, tall, h.a, style.col, '');
    k.frame.box(x, y, z, 0.8, 0.8, 1, h.a, style.base);
    // brackets that spread the load to the roof, short ones across so that they stay out of the way of trains
    if (old)
      for (const s of [-1, 1])
        for (const [a, o] of [
          [s, 0],
          [0, s],
        ]) {
          const [c, n] = [Math.cos(h.a), Math.sin(h.a)];
          k.small.bar([x, y, z + tall - 1.5], [x + c * a * 1.5 + n * o * 0.42, y + n * a * 1.5 - c * o * 0.42, z + tall], 0.11, style.col);
        }
  }
}
/** train shed: ridge beside ridge along the tracks, with trusses, glazed strips and louvres on the ridges */
function ridges(k, h, f, low, style) {
  const n = Math.max(1, Math.round(h.w / 13));
  const w = h.w / n;
  const rise = Math.min(3.6, w * 0.27);
  for (let i = 0; i < n; i++) {
    const g = frame(...f.at(0, -h.w / 2 + w * (i + 0.5)), h.a);
    gable(k, g, h.l, w, low, rise, i % 2 ? shade(h.c, 0.93) : h.c, { eave: 0.05, end: shade(h.c, 0.7) });
    if (h.l > 30) gable(k, { ...frame(g.x, g.y, g.z + low + rise - 0.35, h.a) }, h.l * 0.94, 2.2, 0.7, 0.5, shade(h.c, 0.85), { eave: 0.2, end: '#6d675e' });
    for (let a = -h.l / 2 + 2; a < h.l / 2; a += 7) {
      k.frame.bar(g.at(a, -w / 2, low - 0.1), g.at(a, w / 2, low - 0.1), 0.16, style.col);
      for (const s of [-1, 1]) {
        k.small.bar(g.at(a, (s * w) / 2, low), g.at(a, 0, low + rise - 0.2), 0.13, style.col);
        k.small.bar(g.at(a, s * w * 0.25, low - 0.1), g.at(a, s * w * 0.25, low + rise * 0.5), 0.09, style.col);
        k.small.bar(g.at(a, s * w * 0.25, low + rise * 0.5), g.at(a, 0, low - 0.1), 0.09, style.col);
      }
      k.glow.box(...g.at(a, 0, low - 0.5), 1.3, 0.12, 0.06, h.a, '#fff4dc');
    }
    // rows of roof lights let the day in
    for (const s of [-1, 1])
      for (let a = -h.l / 2 + 5; a < h.l / 2 - 5; a += 9) {
        const at = (e, t) => g.at(e, s * (w / 2) * (1 - t), low + rise * t + 0.05);
        k.small.quad(at(a, 0.3), at(a + 3, 0.3), at(a + 3, 0.62), at(a, 0.62), '#d8dcd4');
      }
  }
  for (const s of [-1, 1])
    k.sheet.quad(
      f.at(-h.l / 2, (s * h.w) / 2, low - 0.9),
      f.at(h.l / 2, (s * h.w) / 2, low - 0.9),
      f.at(h.l / 2, (s * h.w) / 2, low + 0.05),
      f.at(-h.l / 2, (s * h.w) / 2, low + 0.05),
      shade(h.c, 0.8),
    );
}
/** a wide sheet of ribbed roof, nearly flat, dipping to a gutter in the middle where it is a butterfly */
function sheets(k, h, f, low, style) {
  const n = Math.max(1, Math.round(h.l / 6));
  const dip = h.k === 'butterfly' ? 0.7 : 0;
  const tilt = h.k === 'cantilever' ? 0.6 : 0;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-h.l / 2 + (h.l * i) / n, -h.l / 2 + (h.l * (i + 1)) / n];
    const hex = shade(h.c, 0.94 + 0.1 * chance(h.x, i));
    const [z0, z1, z2] = [low + 0.3 + dip, low + 0.3, low + 0.3 + dip + tilt];
    const half = h.w / 2;
    for (const [o, p, y, z] of [
      [-half, 0, z0, z1 + tilt / 2],
      [0, half, z1 + tilt / 2, z2],
    ])
      k.sheet.quad(f.at(a, o, y), f.at(b, o, y), f.at(b, p, z), f.at(a, p, z), hex, [
        [a / 4, o / 4],
        [b / 4, o / 4],
        [b / 4, p / 4],
        [a / 4, p / 4],
      ]);
    k.frame.bar(f.at(a, -half, z0 - 0.15), f.at(a, 0, z1 + tilt / 2 - 0.15), 0.18, style.col);
    k.frame.bar(f.at(a, 0, z1 + tilt / 2 - 0.15), f.at(a, half, z2 - 0.15), 0.18, style.col);
    for (let o = -half + 3; o < half; o += 6) k.glow.box(...f.at((a + b) / 2, o, low), 1.2, 0.08, 0.06, h.a, '#f3f8ff');
  }
  for (const s of [-1, 1]) k.frame.bar(f.at(-h.l / 2, (s * h.w) / 2, low + 0.25 + dip), f.at(h.l / 2, (s * h.w) / 2, low + 0.25 + dip), 0.3, style.col);
}
/** a new station deck: slab over the tracks, glazed and panelled hall on it, louvres or vaults on top */
function* station(k, h, f, style) {
  const [l, w] = [h.l, h.w];
  const top = 12.6;
  k.frame.box(...f.at(0, 0, 7.95), l, w, 0.65, h.a, '#b7b1a3');
  for (const s of [-1, 1]) {
    const yaw = h.a - (s * Math.PI) / 2;
    const n = Math.max(2, Math.round(l / 4));
    for (let i = 0; i < n; i++) {
      const p = f.at(-l / 2 + (l * (i + 0.5)) / n, s * (w / 2 - 0.05), 8.6);
      k.sign.lit = 0.8;
      if (i % 4 === 3)
        k.sheet.quad(
          f.at(-l / 2 + (l * i) / n, s * (w / 2 - 0.05), 8.6),
          f.at(-l / 2 + (l * (i + 1)) / n, s * (w / 2 - 0.05), 8.6),
          f.at(-l / 2 + (l * (i + 1)) / n, s * (w / 2 - 0.05), top),
          f.at(-l / 2 + (l * i) / n, s * (w / 2 - 0.05), top),
          (style.panel || ['#8d9aa0'])[0],
        );
      else plate(k.sign, p, yaw, l / n, top - 8.6, uv('glass'), '#dfe7ea');
    }
    plate(k.name, f.at(0, s * (w / 2 + 0.12), 7.98), yaw, 9, 0.62, own.strip);
  }
  yield;
  for (const s of [-1, 1]) {
    const n = Math.max(2, Math.round(w / 4));
    for (let i = 0; i < n; i++)
      plate(k.sign, f.at(s * (l / 2 - 0.05), -w / 2 + (w * (i + 0.5)) / n, 8.6), h.a + (s > 0 ? 0 : Math.PI), w / n, top - 8.6, uv('glass'), '#dfe7ea');
  }
  if (style.extra?.includes('vaults') && !h.r) {
    const n = Math.max(1, Math.round(l / 11.8));
    for (let i = 0; i < n; i++)
      vault(k, { ...frame(...f.at(-l / 2 + (l * (i + 0.5)) / n, 0), h.a + Math.PI / 2) }, w + 1.6, l / n - 0.3, top, 3.2, shade(h.c, i % 2 ? 1.05 : 0.97));
    return;
  }
  const n = Math.max(1, Math.round(l / 5.5));
  for (let i = 0; i < n; i++) {
    const [a, b] = [-l / 2 - 0.6 + ((l + 1.2) * i) / n, -l / 2 - 0.6 + ((l + 1.2) * (i + 1)) / n];
    const half = w / 2 + 0.9;
    for (const s of [-1, 1])
      k.sheet.quad(f.at(a, s * half, top), f.at(b, s * half, top), f.at(b, 0, top + 0.9), f.at(a, 0, top + 0.9), i % 5 === 4 ? shade(h.c, 1.15) : h.c);
    // louvre strips
    if (h.r && i % 2 === 0)
      for (const s of [-1, 1]) k.small.box(...f.at((a + b) / 2, s * w * 0.24, top + 0.35), (b - a) * 0.75, w * 0.3, 0.55, h.a, mix(h.c, '#23262b', 0.55));
  }
  ringOf(k, f, l + 1.2, w + 1.8, top - 0.25, style.col);
}
function ringOf(k, f, l, w, z, hex) {
  for (const s of [-1, 1]) {
    k.frame.bar(f.at(-l / 2, (s * w) / 2, z), f.at(l / 2, (s * w) / 2, z), 0.45, hex, 0.16);
    k.frame.bar(f.at((s * l) / 2, -w / 2, z), f.at((s * l) / 2, w / 2, z), 0.45, hex, 0.16);
  }
}
