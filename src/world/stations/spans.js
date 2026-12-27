// The great roofs of the Navi Mumbai stations, each over every platform and track at once: coffered concrete, ribs, vaults, pyramids, offices and car parks.
import { chance, frame, mix, plate, shade } from './paint.js';
import { uv } from './signs.js';
import { flat, ring, vault, walls } from './walls.js';

const CONCRETE = '#b1aa9c';
const LAMP = '#f3f8ff';

/** rows of tube lights below a roof */
function lamps(k, h, f, z) {
  for (let a = -h.l / 2 + 6; a < h.l / 2; a += 12) for (let o = -h.w / 2 + 4; o < h.w / 2; o += 7.5) k.glow.box(...f.at(a, o, z), 1.3, 0.1, 0.06, f.yaw, LAMP);
}
/** a flat slab with a parapet */
function slab(k, h, f, z, hex, thick = 0.5) {
  k.frame.box(...f.at(0, 0, z), h.l, h.w, thick, f.yaw, hex);
  ring(k, f, h.l, h.w, z - 0.2, thick + 1, 0.2, shade(hex, 0.92));
}
/** bent sheet across the tracks, from `a` to `b` along them; `z(t)` its height at t (-1 to 1) of the width */
function strip(k, f, a, b, w, z, hex, n = 12) {
  for (let i = 0; i < n; i++) {
    const [s, t] = [-1 + (2 * i) / n, -1 + (2 * (i + 1)) / n];
    const at = (e, q) => f.at(e, (q * w) / 2, z(q));
    k.frame.quad(at(a, s), at(b, s), at(b, t), at(a, t), shade(hex, 0.93 + 0.07 * Math.abs(s)));
  }
}
/** arches across the tracks, one behind the other, daylight falling in between them */
function arches(k, h, f, low, { step, open, rise, drop }) {
  const n = Math.max(1, Math.round(h.l / step));
  const long = h.l / n;
  const high = (t) => low + 0.4 + rise * (1 - t * t);
  for (let i = 0; i < n; i++) {
    const a = -h.l / 2 + long * i;
    const b = a + long - open;
    strip(k, f, a, b, h.w + 1.4, high, i % 2 ? shade(h.c, 0.97) : h.c);
    // the thick edge of the shell, and glass a step lower down
    for (const e of [a, b])
      for (let j = 0; j < 12; j++) {
        const [s, t] = [-1 + j / 6, -1 + (j + 1) / 6];
        const at = (q, down) => f.at(e, (q * (h.w + 1.4)) / 2, high(q) - down);
        k.frame.quad(at(s, drop), at(t, drop), at(t, 0), at(s, 0), shade(h.c, 0.72));
      }
    if (i < n - 1) strip(k, f, b, a + long, h.w, (t) => high(t) - drop, '#aebcc0');
    k.frame.bar(f.at((a + b) / 2, -h.w / 2, low), f.at((a + b) / 2, h.w / 2, low), 0.3, CONCRETE);
  }
}
const SPANS = {
  /** Sanpada, Juinagar, Nerul: a concrete grid open to the platforms below */
  coffers(k, h, f, low) {
    slab(k, h, f, low + 0.6, h.c, 0.35);
    const across = Math.max(2, Math.round(h.l / 9.8));
    const along = Math.max(2, Math.round(h.w / 3.4));
    for (let i = 0; i <= across; i++) k.frame.box(...f.at((i / across - 0.5) * (h.l - 0.5), 0, low), 0.45, h.w, 0.6, f.yaw, CONCRETE);
    for (let j = 0; j <= along; j++) k.frame.box(...f.at(0, (j / along - 0.5) * (h.w - 0.4), low + 0.15), h.l, 0.3, 0.45, f.yaw, shade(CONCRETE, 0.9));
    for (let j = 1; j < along; j++) k.small.box(...f.at(0, (j / along - 0.5) * h.w, low + 0.95), h.l, 0.4, 0.3, f.yaw, shade(h.c, 0.8));
    lamps(k, h, f, low - 0.1);
  },
  /** Turbhe: tall ribs like an upturned boat */
  ribs(k, h, f, low) {
    arches(k, h, f, low, { step: 15.2, open: 4.6, rise: 7.5, drop: 2.2 });
    lamps(k, h, f, low - 0.1);
  },
  /** Ghansoli: broad curved shells with narrow gaps */
  sails(k, h, f, low) {
    arches(k, h, f, low, { step: 27, open: 3, rise: 3.6, drop: 1.4 });
    lamps(k, h, f, low - 0.1);
  },
  /** Kopar Khairane: one long barrel vault, a row of round windows down each side */
  barrel(k, h, f, low) {
    const rise = Math.min(8.5, h.w * 0.29);
    vault(k, f, h.l, h.w, low, rise, h.c, 12);
    for (let a = -h.l / 2 + 7; a < h.l / 2 - 3; a += 11)
      for (const s of [-1, 1]) {
        const at = (t, e) => f.at(a + t * 3.1, s * (h.w / 2) * Math.cos(e) * 1.012, low + rise * Math.sin(e) * 1.012);
        for (let i = 0; i < 6; i++) {
          const [p, q] = [-1 + i / 3, -1 + (i + 1) / 3];
          k.small.quad(at(p, 0.12), at(q, 0.12), at(q, 0.12 + 0.42 * Math.sqrt(1 - q * q)), at(p, 0.12 + 0.42 * Math.sqrt(1 - p * p)), '#5d696d');
        }
      }
    for (let a = -h.l / 2 + 1; a < h.l / 2; a += 11) k.frame.bar(f.at(a, -h.w / 2, low), f.at(a, h.w / 2, low), 0.28, CONCRETE);
    lamps(k, h, f, low - 0.1);
  },
  /** the round blue sheets over the ends of Vashi, one for each pair of tracks */
  barrels(k, h, f, low, style) {
    const n = Math.max(1, Math.round(h.w / 15));
    const w = h.w / n;
    for (let i = 0; i < n; i++) vault(k, frame(...f.at(0, -h.w / 2 + w * (i + 0.5)), f.yaw), h.l, w - 0.4, low, 3.2, i % 2 ? shade(h.c, 0.94) : h.c);
    for (let a = -h.l / 2 + 0.5; a <= h.l / 2; a += 8) k.frame.bar(f.at(a, -h.w / 2, low), f.at(a, h.w / 2, low), 0.26, style.col);
    lamps(k, h, f, low - 0.1);
  },
  /** Panvel: a field of steel pyramids on a space frame */
  pyramids(k, h, f, low, style) {
    const [n, m] = [h.l, h.w].map((v) => Math.max(1, Math.round(v / 15.3)));
    const [l, w] = [h.l / n, h.w / m];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const g = frame(...f.at(-h.l / 2 + l * (i + 0.5), -h.w / 2 + w * (j + 0.5)), f.yaw);
        const top = g.at(0, 0, low + 3.8);
        const C = [
          [-1, 1],
          [1, 1],
          [1, -1],
          [-1, -1],
        ].map(([a, o]) => g.at((a * l) / 2, (o * w) / 2, low + 0.35));
        C.forEach((p, e) => {
          k.sheet.quad(p, C[(e + 1) % 4], top, top, shade(h.c, [0.96, 0.88, 1.06, 1][e]));
          k.small.bar(p, top, 0.14, style.col);
          k.frame.bar(p, C[(e + 1) % 4], 0.22, style.col);
        });
        k.small.tube(...g.at(0, 0, low + 3.7), 0.5, 0.7, '#d5d8d8', 8, 0.2);
      }
    lamps(k, h, f, low - 0.05);
  },
  /** Airoli: two tiled slopes with an open pergola down the middle */
  tiled(k, h, f, low) {
    const [gap, half] = [3, h.w / 2 + 1];
    for (const s of [-1, 1]) {
      k.sheet.quad(f.at(-h.l / 2, s * half, low + 0.2), f.at(h.l / 2, s * half, low + 0.2), f.at(h.l / 2, s * gap, low + 3.4), f.at(-h.l / 2, s * gap, low + 3.4), h.c, [
        [0, 0],
        [h.l / 4, 0],
        [h.l / 4, 4],
        [0, 4],
      ]);
      k.frame.box(...f.at(0, s * gap, low + 3), h.l, 0.4, 0.6, f.yaw, CONCRETE);
      k.frame.box(...f.at(0, s * half, low - 0.3), h.l, 0.4, 0.6, f.yaw, shade(h.c, 0.8));
    }
    for (let a = -h.l / 2 + 1; a < h.l / 2; a += 2.6) k.small.box(...f.at(a, 0, low + 3.3), 0.3, gap * 2 + 1.6, 0.35, f.yaw, CONCRETE);
    for (let a = -h.l / 2 + 1; a < h.l / 2; a += 10) k.frame.bar(f.at(a, -half, low), f.at(a, half, low), 0.3, CONCRETE);
    lamps(k, h, f, low - 0.1);
  },
  /** Rabale: stretches of pitched slab, every second one a step higher */
  steps(k, h, f, low) {
    const n = Math.max(1, Math.round(h.l / 46));
    const long = h.l / n;
    for (let i = 0; i < n; i++) {
      const [a, b] = [-h.l / 2 + long * i, -h.l / 2 + long * (i + 1) - 0.6];
      const z = low + 0.3 + (i % 2 ? 1.5 : 0);
      for (const [o, p] of [
        [-h.w / 2, 0],
        [0, h.w / 2],
      ]) {
        const at = (e, q, up) => f.at(e, q, z + up);
        k.frame.quad(at(a, o, 2.1), at(b, o, 2.1), at(b, p, 0.4), at(a, p, 0.4), i % 2 ? shade(h.c, 1.05) : h.c);
        for (const e of [a, b]) k.frame.quad(at(e, o, -0.3), at(e, p, -0.3), at(e, p, 0.4), at(e, o, 2.1), shade(h.c, 0.8));
        for (let e = a + 5; e < b - 3; e += 9) k.small.quad(at(e, o + 1.2, 2.02), at(e + 3, o + 1.2, 2.02), at(e + 3, o + 3.6, 1.75), at(e, o + 3.6, 1.75), '#8c9ba0');
      }
    }
    lamps(k, h, f, low - 0.1);
  },
  /** Vashi and Belapur: storeys of offices across the tracks, with slopes of louvred glass between the blocks */
  offices(k, h, f, low) {
    const from = low + 0.7;
    k.frame.box(...f.at(0, 0, low), h.l, h.w, 0.7, f.yaw, CONCRETE);
    const top = walls(k, f, { l: h.l, w: h.w, storeys: 3, high: 3.7, bay: 4.6, wall: h.c, ground: 'glass', upper: 'glass', band: '#dcd8cc', from });
    k.frame.quad(f.at(-h.l / 2, h.w / 2, top), f.at(h.l / 2, h.w / 2, top), f.at(h.l / 2, -h.w / 2, top), f.at(-h.l / 2, -h.w / 2, top), h.c);
    const n = Math.max(1, Math.round(h.l / 27));
    const long = h.l / n;
    for (let i = 0; i < n; i++) {
      const a = -h.l / 2 + long * i;
      const [s, e] = [a + long * 0.12, a + long * 0.55];
      const w = h.w * 0.94;
      for (let j = 0; j < 6; j++) {
        const t = j / 6;
        k.sheet.quad(
          f.at(s + (e - s) * t, w / 2, top + 6 * t),
          f.at(s + (e - s) * (t + 0.15), w / 2, top + 6 * t + 0.9),
          f.at(s + (e - s) * (t + 0.15), -w / 2, top + 6 * t + 0.9),
          f.at(s + (e - s) * t, -w / 2, top + 6 * t),
          j % 2 ? '#8b979c' : '#c9d2d4',
        );
      }
      k.frame.box(...f.at(e + long * 0.09, 0, top), long * 0.17, w, 6.4, f.yaw, '#ece9e0');
      for (let o = -w / 2 + 6; o < w / 2; o += 12) k.small.tube(...f.at(a + long * 0.86, o, top + 0.1), 1.1, 1.7, '#e4e2da', 10, 0.8);
    }
    ring(k, f, h.l, h.w, top - 0.1, 1.1, 0.15, '#e5e1d5');
    lamps(k, h, f, low - 0.1);
  },
  /** Kharghar: a car park on the roof (ribbed in the notes); Seawoods: a shopping centre with glass domes */
  podium(k, h, f, low) {
    if (h.r) {
      slab(k, h, f, low, h.c, 0.8);
      const paint = ['#e8e8e4', '#a9aeb2', '#8f1f22', '#2c4a72', '#f3f3f0', '#54585c'];
      for (let o = -h.w / 2 + 6; o < h.w / 2 - 4; o += 13)
        for (let a = -h.l / 2 + 6; a < h.l / 2 - 5; a += 2.9) {
          if (chance(h.x, a, o) > 0.34) continue;
          const [p, hex] = [f.at(a, o, low + 0.8), paint[Math.floor(chance(o, a) * paint.length)]];
          k.small.box(p[0], p[1], p[2] + 0.25, 1.7, 4, 0.7, f.yaw, hex);
          k.small.box(p[0], p[1], p[2] + 0.95, 1.5, 2.2, 0.55, f.yaw, mix(hex, '#20262b', 0.6));
        }
    } else {
      k.frame.box(...f.at(0, 0, low), h.l, h.w, 0.7, f.yaw, CONCRETE);
      const top = walls(k, f, { l: h.l, w: h.w, storeys: 2, high: 5, bay: 6, wall: h.c, ground: 'glass', upper: 'glass', band: '#d9d2c2', from: low + 0.7 });
      flat(k, f, h.l, h.w, top, shade(h.c, 0.85), h.c);
      for (const [a, o, r, tall] of [
        [-0.09, -0.04, 11, 6],
        [0.03, -0.14, 8.5, 5],
        [0.18, 0.1, 6, 4],
      ])
        k.frame.dome(...f.at(a * h.l, o * h.w, top), r, tall, '#cfd6d8', { n: 18, rings: 6, hex2: '#bcc6ca' });
    }
    for (const s of [-1, 1])
      for (let i = -1; i <= 1; i++) plate(k.sign, f.at(s * (h.l / 2 + 0.25), i * h.w * 0.28, low - 0.1), f.yaw + (s > 0 ? 0 : Math.PI), 4, 0.9, uv('glass'), '#9fb0b5');
    lamps(k, h, f, low - 0.1);
  },
};
export const spanKinds = Object.keys(SPANS);
/** builds one of the great roofs; false when the hall is of an ordinary kind */
export function span(k, h, f, low, style) {
  if (!Object.hasOwn(SPANS, h.k)) return false;
  SPANS[h.k](k, h, f, low, style);
  return true;
}
