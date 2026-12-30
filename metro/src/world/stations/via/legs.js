// Covered stairs, escalators and lifts between a station in the open and the street.
import { BOX, CEIL } from '../plan.js';
import { stairOf } from '../ways.js';
import { flight } from '../stairs.js';
import { lift } from '../furniture.js';
import { groundAt } from './structure.js';

const HEADROOM = 2.75;
const STEEL = { rough: 0.35, metal: 0.6, grime: 0.12 };

/** the ways down from the hall, or from the platforms where the station is low */
export function* legs(k, p, art) {
  for (const q of p.ways.down) yield* leg(k, p, art, q);
  for (const { d, s, out } of p.ways.lift) {
    const o = s * (p.back + out + 1.35);
    const g = groundAt(p, d, o);
    lift(k, d, o, g, CEIL + 0.3, art, { lit: 0.9, car: g });
    k.main.look({ lit: 0.5, rough: 0.7, grime: 0.4 }).box(d, o, g - 0.6, 3.4, 3, 0.66, '#a9a59c', 't');
    if (out) deck(k, p, d, s, p.hall, out + 0.35, 2.4);
    k.main.look({ lit: 0.8, ...STEEL }).box(d, s * (p.back + out + 0.1), p.hall - 0.3, 2.2, 0.5, 0.3, '#aab1b5');
  }
  yield;
}
/** one stair with what leads to it, see Down in ways.js */
function* leg(k, p, art, q) {
  const { d, s, e, out } = q;
  const { h, drop, n, lane, run } = stairOf(p, q);
  if (out) deck(k, p, d, s, h, out, 4);
  const back = p.back + out;
  if (Math.abs(drop) < 0.5) return yield* gangway(k, back, p.colour, d, s, h);
  const o = (i) => s * (back + 0.25 + lane * ((n > 1 ? i % 2 : 0) + 0.5));
  landing(k, p, back, d, s, e, h, n > 1 ? lane * 2 : lane);
  let [at, level] = [d + e * 2, h];
  for (let i = 0; i < n; i++) {
    const way = i % 2 ? -e : e;
    const to = at + way * run;
    const next = i === n - 1 ? groundAt(p, to, o(i)) + 0.12 : h - (drop * (i + 1)) / n;
    const f = { d: at, to, o: o(i), w: lane - 0.25, h0: level, h1: next, side: s };
    flight(k, f, { lit: 0.85, escalators: n > 1 ? [] : [s], under: '#c9ccca', side: p.colour });
    cover(k, p, f);
    yield;
    if (i < n - 1) turn(k, p, back, to, way, s, next, lane, n);
    else foot(k, p, f, way, art);
    stands(k, p, f, i);
    [at, level] = [to, next];
    yield;
  }
}
/** a covered footbridge over the carriageway, from the side of the station to stairs or a lift on the pavement */
function deck(k, p, d, s, h, out, w) {
  const [a, b] = [d - w / 2, d + w / 2];
  const [i, o] = [s * (p.back - 0.4), s * (p.back + out - 0.35)];
  const mid = (i + o) / 2;
  const long = Math.abs(o - i);
  k.floor.look({ lit: 1, rough: 0.35, grime: 0.15 }).slab(a, b, i, o, h + 0.004, 1, '#a9a59c', 9);
  const m = k.main.look({ lit: 0.5, rough: 0.6, grime: 0.3 });
  m.slab(a, b, i, o, h - 0.5, -1, '#a5a29a', 9);
  const n = Math.max(2, Math.round(long / 2.6));
  for (const f of [-1, 1]) {
    const q = d + (f * w) / 2;
    m.look({ lit: 0.5, rough: 0.6, grime: 0.3 }).end(q, i, o, h - 0.5, h + 0.3, f, p.colour);
    m.end(q - f * 0.02, i, o, h, h + 0.3, -f, '#dfe1de');
    k.glass.look({ lit: 0.45, rough: 0.05, grime: 0, clear: 0.24 }).end(q, i, o, h + 0.3, h + HEADROOM, f, '#b7d0ce');
    m.look({ lit: 0.9, ...STEEL }).box(q, mid, h + HEADROOM - 0.12, 0.14, long, 0.12, p.style.steel);
    for (let j = 0; j <= n; j++) m.box(q, i + ((o - i) * j) / n, h, 0.12, 0.12, HEADROOM, p.style.steel, '');
  }
  m.look({ lit: 0.8, rough: 0.5, grime: 0.15 }).box(d, mid, h + HEADROOM, w + 0.5, long, 0.16, p.style.skin);
  k.glow.box(d, mid, h + HEADROOM - 0.05, 0.16, Math.max(1, long - 1.4), 0.05, '#fff4e0', 'b');
}
/** floor between the station and the head of the stairs, with glass sides and a roof */
function landing(k, p, back, d, s, e, h, w) {
  const [a, b] = [Math.min(d - e * 2, d + e * 2), Math.max(d - e * 2, d + e * 2)];
  const [i, o] = [s * (back - 0.4), s * (back + 0.25 + w)];
  k.floor.look({ lit: 1, rough: 0.35, grime: 0.15 }).slab(a, b, i, o, h + 0.004, 1, '#a9a59c', 9);
  const m = k.main.look({ lit: 0.5, rough: 0.6, grime: 0.3 });
  m.slab(a, b, i, o, h - 0.45, -1, '#a5a29a', 9);
  m.wall(a, b, o, h - 0.45, h + 0.12, s, p.colour, 9);
  for (const [q, f] of [[a, -1], [b, 1]]) m.end(q, i, o, h - 0.45, h, f, p.colour); // prettier-ignore
  const g = k.glass.look({ lit: 0.45, rough: 0.05, grime: 0, clear: 0.24 });
  g.wall(a, b, o - s * 0.05, h + 0.1, h + HEADROOM, s, '#b7d0ce', 2);
  g.end(d - e * 2, i, o, h + 0.1, h + HEADROOM, -e, '#b7d0ce');
  m.look({ lit: 0.9, ...STEEL });
  for (const q of [a, b]) m.box(q, o - s * 0.05, h, 0.12, 0.12, HEADROOM, '#c9ced1', '');
  m.box(d, (i + o) / 2, h + HEADROOM, 4.3, Math.abs(o - i) + 0.3, 0.16, p.style.skin);
  k.glow.box(d, (i + o) / 2, h + HEADROOM - 0.05, 2.4, 0.16, 0.05, '#fff4e0', 'b');
}
/** glass sides, ribs and a curved roof along a flight */
function cover(k, p, f) {
  const e = Math.sign(f.to - f.d);
  const run = Math.abs(f.to - f.d);
  const level = (s) => f.h0 + (f.h1 - f.h0) * Math.max(0, Math.min(1, (s - 0.7) / (run - 1.4)));
  const at = (s, o, h) => [f.d + e * s, f.o + o, level(s) + h];
  const half = f.w / 2 + 0.1;
  const n = Math.max(3, Math.round(run / 2.3));
  const arch = (o) => HEADROOM - 0.25 + 0.55 * Math.sqrt(Math.max(0, 1 - (o / (half + 0.35)) ** 2));
  const roof = (up) => (u, v) => at(u * run, (v * 2 - 1) * (half + 0.3), arch((v * 2 - 1) * (half + 0.3)) + up);
  const m = k.main;
  m.look({ lit: 0, rough: 0.4, metal: 0.3, grime: 0.3 }).sheet(n, 6, roof(0.06), (i, j) => (j === 2 || j === 3 ? '#b9cdd0' : p.style.skin), e);
  m.look({ lit: 0.9, rough: 0.5, grime: 0.05, clear: 0.12 }).sheet(n, 6, roof(0), '#e6eae8', -e);
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * run;
    m.look({ lit: 0.9, ...STEEL });
    for (const o of [-half, half]) m.bar(at(s, o, -0.4), at(s, o, arch(half)), 0.09, p.style.steel);
    if (i === n) break;
    const t = ((i + 1) / n) * run;
    for (const o of [-half, half]) {
      k.glass
        .look({ lit: 0.4, rough: 0.05, grime: 0, clear: 0.2 })
        .quad(at(s, o, 0.95), at(t, o, 0.95), at(t, o, arch(half) - 0.1), at(s, o, arch(half) - 0.1), '#bcd4d1');
      m.look({ lit: 0.75, rough: 0.45, metal: 0.2, grime: 0.15 }).quad(
        at(s, o, 0.12),
        at(t, o, 0.12),
        at(t, o, 0.92),
        at(s, o, 0.92),
        i % 3 === 1 ? p.colour : '#dfe1de',
      );
      m.look({ lit: 0.9, ...STEEL }).bar(at(s, o, arch(half)), at(t, o, arch(half)), 0.1, p.style.steel);
    }
    if (i % 2) k.glow.bar(at(s + 0.4, 0, arch(0) - 0.06), at(t - 0.4, 0, arch(0) - 0.06), 0.05, '#fff4e0', 0.12);
  }
}
/** where a long way turns back */
function turn(k, p, back, d, way, s, h, lane, n) {
  const [i, o] = [s * (back + 0.15), s * (back + 0.35 + lane * 2)];
  const [a, b] = [Math.min(d, d + way * 2.2), Math.max(d, d + way * 2.2)];
  const m = k.main.look({ lit: 0.7, rough: 0.6, grime: 0.25 });
  m.box((a + b) / 2, (i + o) / 2, h - 0.4, b - a, Math.abs(o - i), 0.4, '#b4b0a7');
  k.glass.look({ lit: 0.4, rough: 0.05, grime: 0, clear: 0.2 });
  k.glass.end(d + way * 2.2, i, o, h + 0.05, h + HEADROOM, way, '#bcd4d1');
  for (const q of [i, o]) k.glass.wall(a, b, q, h + 0.05, h + HEADROOM, Math.sign(q - (i + o) / 2), '#bcd4d1', 9);
  m.look({ lit: 0.9, ...STEEL });
  for (const q of [i, o]) m.box(d + way * 2.2, q, h - 0.4, 0.14, 0.14, HEADROOM + 0.4, p.style.steel, '');
  if (n > 2) m.box((a + b) / 2, (i + o) / 2, h + HEADROOM, b - a, Math.abs(o - i), 0.1, p.style.skin);
  const g = groundAt(p, d + way * 1.2, (i + o) / 2);
  m.look({ lit: 0.35, rough: 0.8, grime: 0.5 }).box(d + way * 1.2, (i + o) / 2, g - 0.8, 0.8, 1.2, h - 0.4 - g + 0.8, '#b9b5ab', '');
}
/** pillars under a long flight and under the landing at its head */
function stands(k, p, f, i) {
  const m = k.main.look({ lit: 0.35, rough: 0.8, grime: 0.5 });
  const run = f.to - f.d;
  for (const t of i ? [0.5] : [-0.1, 0.5]) {
    const d = f.d + run * t;
    const h = (t < 0 ? f.h0 - 0.45 : f.h0 + (f.h1 - f.h0) * t - 0.5) - 0.02;
    const g = groundAt(p, d, f.o);
    if (h - g > 1.2) m.tube(d, f.o, g - 0.8, 0.4, h - g + 0.8, '#b9b5ab', 12);
  }
}
/** paved foot of the stair with the name of the station over the way in */
function foot(k, p, f, e, art) {
  const h = f.h1;
  const m = k.main.look({ lit: 0.7, rough: 0.7, grime: 0.35 });
  m.box(f.to + e * 1.3, f.o, h - 0.7, 3, f.w + 1.2, 0.7, '#b0aca3', 't');
  m.look({ lit: 0.9, ...STEEL });
  const q = f.to + e * 0.15;
  for (const s of [-1, 1]) m.box(q, f.o + s * (f.w / 2 + 0.12), h, 0.22, 0.22, 3.4, '#d5d9da', '');
  m.look({ lit: 0.9, rough: 0.4, grime: 0.08 }).box(q, f.o, h + 2.5, 0.34, f.w + 0.6, 0.95, p.colour);
  k.sign.look({ lit: 1.6, rough: 0.5, grime: 0.03 }).banner(q + e * 0.19, f.o, h + 2.56, f.w + 0.3, 0.83, e, art.name);
  // tall sign that is seen along the street
  const [d, o] = [f.to + e * 2.4, f.o + Math.sign(f.o) * (f.w / 2 + 0.1)];
  m.look({ lit: 0.8, rough: 0.4, grime: 0.1 }).box(d, o, h - 0.5, 0.3, 1.5, 4.3, '#23292c');
  for (const s of [-1, 1]) k.sign.look({ lit: 1.7, rough: 0.5, grime: 0.03 }).banner(d + s * 0.16, o, h + 0.85, 1.4, 2.8, s, art.totem);
}
/** a level way out, where the platform lies at the height of the ground */
function* gangway(k, back, colour, d, s, h) {
  const m = k.main.look({ lit: 0.7, rough: 0.7, grime: 0.3 });
  m.box(d, s * (back + 2), Math.min(h, BOX) - 0.2, 4, 4.4, h - Math.min(h, BOX) + 0.2, '#b0aca3', 't');
  m.look({ lit: 0.9, ...STEEL });
  for (const e of [-1, 1]) m.box(d + e * 1.9, s * (back + 3.8), h, 0.16, 0.16, 3, '#d5d9da', '');
  m.box(d, s * (back + 2), h + 3, 4.4, 4.6, 0.18, colour);
  yield;
}
