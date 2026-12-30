// The things that stand and hang on platforms: benches, bins, fire boxes, displays, clocks, boards, lifts.
import { TOP } from './plan.js';

const STEEL = { rough: 0.32, metal: 0.8, grime: 0.05 };
const PAINT = { rough: 0.45, grime: 0.08 };

/** seats in a row on one steel beam, facing the side `face` */
export function bench(k, d, o, h, face, lit = 1, hex = '#8b9296', seats = 4) {
  const w = 0.54;
  const m = k.small.look({ lit, ...STEEL });
  m.box(d, o, h + 0.3, seats * w, 0.07, 0.06, '#7b8286');
  for (const e of [-1, 1]) {
    m.box(d + e * (seats * w * 0.33), o, h, 0.06, 0.06, 0.32, '#7b8286', '');
    m.box(d + e * (seats * w * 0.33), o, h, 0.06, 0.5, 0.03, '#7b8286');
  }
  m.look({ lit, rough: 0.4, metal: 0.4, grime: 0.05 });
  for (let i = 0; i < seats; i++) {
    const c = d + (i - (seats - 1) / 2) * w;
    m.box(c, o + face * 0.02, h + 0.4, w - 0.05, 0.44, 0.035, hex);
    m.quad(
      [c - w / 2 + 0.03, o - face * 0.2, h + 0.44],
      [c + w / 2 - 0.03, o - face * 0.2, h + 0.44],
      [c + w / 2 - 0.03, o - face * 0.3, h + 0.86],
      [c - w / 2 + 0.03, o - face * 0.3, h + 0.86],
      hex,
    );
  }
}
/** two bins, for dry and wet litter */
export function bins(k, d, o, h, lit = 1) {
  for (const [e, hex] of [
    [-1, '#2470b5'],
    [1, '#2c8a4b'],
  ]) {
    // prettier-ignore
    k.small.look({ lit, ...STEEL }).tube(d + e * 0.24, o, h, 0.19, 0.72, '#c3c8cb', 12);
    k.small.look({ lit, ...PAINT }).tube(d + e * 0.24, o, h + 0.72, 0.2, 0.14, hex, 12, 0.15);
  }
}
/** hose cabinet and extinguisher against a wall whose front faces `face` */
export function fireBox(k, d, o, h, face, art, lit = 1) {
  k.small.look({ lit, ...PAINT }).box(d, o + face * 0.12, h + 0.35, 0.8, 0.24, 1.1, '#c1261f');
  k.sign.look({ lit, rough: 0.5, grime: 0 }).board(d, o + face * 0.245, h + 0.72, 0.56, 0.56, face, art.icon.fire);
  k.small.look({ lit, rough: 0.3 }).tube(d + 0.62, o + face * 0.14, h + 0.12, 0.085, 0.5, '#c1261f', 10, 0.075);
}
/** two-sided display hung across the platform, for the platform in row `cell` */
export function display(k, d, o, h, art, cell, ceiling, { w = 1.55, lit = 1 } = {}) {
  const tall = (w * 192) / 512;
  k.small.look({ lit: lit * 0.6, rough: 0.5, grime: 0 }).box(d, o, h - 0.05, 0.16, w + 0.12, tall + 0.1, '#23282b');
  for (const e of [-1, 1]) {
    k.panel.look({ lit: 1.9, rough: 0.7, grime: 0 }).banner(d + e * 0.09, o, h, w, tall, e, art.panel[cell]);
    k.small.look({ lit, ...STEEL }).box(d, o + e * w * 0.3, h + tall, 0.04, 0.04, Math.max(0.02, ceiling - h - tall), '#8b9296', '');
  }
}
/** board hung across the platform with a picture on each side */
export function hanging(k, d, o, h, w, tall, front, back, ceiling, lit = 1.5) {
  k.small.look({ lit: 0.6, rough: 0.5, grime: 0 }).box(d, o, h - 0.03, 0.12, w + 0.06, tall + 0.06, '#23282b');
  k.sign.look({ lit, rough: 0.6, grime: 0 });
  k.sign.banner(d + 0.065, o, h, w, tall, 1, front);
  k.sign.banner(d - 0.065, o, h, w, tall, -1, back);
  for (const e of [-1, 1]) k.small.look({ lit: 1, ...STEEL }).box(d, o + e * w * 0.36, h + tall, 0.035, 0.035, Math.max(0.02, ceiling - h - tall), '#8b9296', '');
}
/** clock with two faces; the time comes from the live sheet */
export function clock(k, d, o, h, art, ceiling, lit = 1) {
  k.small.look({ lit: 0.6, rough: 0.5 }).box(d, o, h - 0.04, 0.13, 0.9, 0.5, '#1c2023');
  for (const e of [-1, 1]) k.panel.look({ lit: 1.8, rough: 0.7, grime: 0 }).banner(d + e * 0.07, o, h, 0.82, 0.41, e, art.panel.clock);
  k.small.look({ lit, ...STEEL }).box(d, o, h + 0.44, 0.05, 0.05, Math.max(0.02, ceiling - h - 0.44), '#8b9296', '');
}
/** free-standing panel with a map or notice on both sides */
export function panel(k, d, o, h, w, tall, a, b, lit = 1.3) {
  k.small.look({ lit: 1, ...STEEL }).box(d, o, h, w + 0.14, 0.16, tall + 0.62, '#aab1b5', 't');
  k.sign.look({ lit, rough: 0.4, grime: 0 });
  k.sign.board(d, o + 0.085, h + 0.5, w, tall, 1, a);
  k.sign.board(d, o - 0.085, h + 0.5, w, tall, -1, b);
}
/** glass lift shaft from h0 to h1 with its doors towards +d and a car standing in it at `car` */
export function lift(k, d, o, h0, h1, art, { w = 2.2, lit = 1, car = h0, frame = '#c9ced1' } = {}) {
  const m = k.main.look({ lit, ...STEEL });
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(d + (a * w) / 2, o + (b * w) / 2, h0, 0.12, 0.12, h1 - h0, frame, '');
  for (let h = h0 + 2.5; h < h1 - 0.5; h += 2.5)
    for (const b of [-1, 1]) (m.box(d, o + (b * w) / 2, h, w, 0.09, 0.09, frame), m.box(d + (b * w) / 2, o, h, 0.09, w, 0.09, frame));
  m.box(d, o, h1, w + 0.3, w + 0.3, 0.18, frame);
  const g = k.glass.look({ lit: 0.4, rough: 0.04, grime: 0, clear: 0.15 });
  for (const s of [-1, 1])
    (g.wall(d - w / 2, d + w / 2, o + (s * w) / 2, h0 + 0.1, h1, s, '#bfd8d6', 9), g.end(d + (s * w) / 2, o - w / 2, o + w / 2, h0 + 2.3, h1, s, '#bfd8d6'));
  k.main.look({ lit: lit * 1.2, rough: 0.4, metal: 0.5, grime: 0 }).box(d, o, car + 0.05, w - 0.5, w - 0.5, 2.35, '#dfe3e4');
  for (const s of [-1, 1]) {
    m.look({ lit, ...STEEL }).box(d + (s * w) / 2, o, h0, 0.08, w - 0.7, 2.25, '#b3b9bd', '');
    k.small.look({ lit: 0.5 }).box(d + s * (w / 2 + 0.045), o, h0, 0.01, 0.02, 2.2, '#33383b', '');
    k.sign.look({ lit: 1.4, rough: 0.5, grime: 0 }).banner(d + s * (w / 2 + 0.07), o, h0 + 2.4, 0.42, 0.42, s, art.icon.lift);
  }
}
