// What an underground station shows at street level: glazed canopies over the stairs, a lift house, air shafts and a sign that can be seen from afar.
import { bins } from '../furniture.js';
import { CANOPY } from '../ways.js';

const W = CANOPY.wide;
const LONG = CANOPY.long;
const STEEL = { rough: 0.3, metal: 0.75, grime: 0.1 };

/** @param {import('../kit.js').Kits} k, @param {object} p plan, @param {object} art */
export function* entrances(k, p, art) {
  const height = (d, o) => {
    const q = p.frame.at(d, o);
    return p.ground(q.x, q.y) - q.z;
  };
  for (const { d, o, e } of p.ways.in) {
    canopy(k, p, d, o, height(d, o), e, art);
    yield;
  }
  for (const { d, o, lift } of p.ways.by) {
    if (lift) liftHouse(k, p, d, o, height(d, o), art);
    else shaft(k, d, o, height(d, o), p.colour);
    yield;
  }
}
/** raised plinth against flood water, steps up, then escalators that go down under a folded glass roof; e = the way one walks in */
function canopy(k, p, d, o, h, e, art) {
  const P = 0.6;
  const H = 3.5;
  const half = LONG / 2;
  const m = k.main;
  const at = (s) => d + e * s;
  m.look({ lit: 0.5, rough: 0.6, grime: 0.5 });
  // the plinth is a ring; its middle is open for the stairs
  for (const s of [-1, 1]) m.box(d, o + s * (W / 2 - 0.2), h - 0.8, LONG, 0.4, 0.8 + P, '#a6a29a', 't');
  m.box(at(half - 0.2), o, h - 0.8, 0.4, W - 0.8, 0.8 + P, '#a6a29a', 't');
  m.box(at(-half + 0.9), o, h - 0.8, 1.8, W - 0.8, 0.8 + P, '#b6b2aa', 't');
  for (let i = 0; i < 4; i++) m.box(at(-half - 0.18 - i * 0.32), o, h - 0.8, 0.34, W, 0.8 + P - (i + 1) * 0.15, i % 2 ? '#b0aca4' : '#a9a59d', 't');
  down(k, p, at, o, h + P, half);
  // posts and beams
  m.look({ lit: 0.9, ...STEEL });
  const roof = (s) => h + P + H - 1.15 * Math.max(0, (s + half) / LONG);
  for (const s of [-half + 0.15, -half + 3.8, half - 3.6, half - 0.15])
    for (const y of [-1, 1]) m.box(at(s), o + y * (W / 2 - 0.12), h + P, 0.14, 0.14, roof(s) - h - P, '#d5dadc', '');
  for (const y of [-1, 1]) {
    m.bar([at(-half - 1.3), o + y * (W / 2 - 0.12), roof(-half - 1.3) + 0.06], [at(half), o + y * (W / 2 - 0.12), roof(half) + 0.06], 0.2, '#d5dadc', 0.14);
    k.glass.look({ lit: 0.7, rough: 0.05, clear: 0.2, grime: 0 });
    for (let i = 0; i < 4; i++) {
      const [a, b] = [-half + (i * LONG) / 4, -half + ((i + 1) * LONG) / 4];
      const s = o + y * (W / 2 - 0.12);
      k.glass.quad([at(a), s, h + P], [at(b), s, h + P], [at(b), s, roof(b)], [at(a), s, roof(a)], '#b8d6d2');
    }
    k.glow.beam(Math.min(at(-half), at(half - 1)), Math.max(at(-half), at(half - 1)), o + y * (W / 2 - 0.5), h + P + H - 1.2, 0.1, 0.05, '#fff3da');
  }
  k.glass.look({ lit: 0.7, rough: 0.05, clear: 0.2, grime: 0 }).end(at(half), o - W / 2 + 0.12, o + W / 2 - 0.12, h + P, roof(half), e, '#b8d6d2');
  canopyRoof(k, p, at, o, roof, half);
  k.sign.look({ lit: 1.7, rough: 0.5, grime: 0 });
  k.main.look({ lit: 0.5, rough: 0.5 }).box(at(-half - 1.3), o, h + P + H - 0.05, 0.16, W, 0.94, '#1d2529');
  k.sign.banner(at(-half - 1.39), o, h + P + H + 0.02, 3.25, 0.8, -e, art.title);
  for (const y of [-1, 1]) k.sign.board(d, o + y * (W / 2 - 0.03), h + P + 1.6, 5.2, 0.6, y, art.change);
  totem(k, at(-half - 2.6), o + W / 2 + 0.6, h, art);
  bins(k, at(-half + 0.8), o + W / 2 - 0.6, h + P, 0.7);
}
/** the first metres of the way down, which end in the shade below the street */
function down(k, p, at, o, h, half) {
  const m = k.main.look({ lit: 1.1, rough: 0.5, grime: 0.05 });
  for (const s of [-1, 1])
    m.wall(Math.min(at(-half + 1.8), at(half - 0.4)), Math.max(at(-half + 1.8), at(half - 0.4)), o + s * (W / 2 - 0.41), h - 5.6, h, -s, '#dedfda');
  m.look({ lit: 0.7, rough: 0.6 });
  const n = 26;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-half + 1.8 + i * 0.3, -half + 2.1 + i * 0.3];
    if (b > half) break;
    m.slab(Math.min(at(a), at(b)), Math.max(at(a), at(b)), o - 0.9, o + 0.9, h - (i + 1) * 0.16, 1, '#b4b0a8');
    m.end(at(a), o - 0.9, o + 0.9, h - (i + 1) * 0.16, h - i * 0.16, at(1) > at(0) ? 1 : -1, '#8f8b84');
  }
  for (const s of [-1.45, 1.45]) {
    const [a, b] = [-half + 1.5, half];
    const lo = (x) => [at(x), o + s, h - Math.max(0, x + half - 1.9) * 0.53];
    m.look({ lit: 0.6, rough: 0.4, metal: 0.4 }).bar(lo(a + 0.4), lo(b), 0.12, '#5b6164', 0.8);
    for (const y of [-0.5, 0.5]) {
      const up = (x, r) => [at(x), o + s + y, lo(x)[2] + r];
      k.glass.look({ lit: 0.4, rough: 0.05, clear: 0.2, grime: 0 }).quad(up(a, 0.1), up(b, 0.1), up(b, 0.9), up(a, 0.9), '#b8d6d2');
      k.small.look({ lit: 0.3, rough: 0.5 }).pipe([up(a, 0.93), up(a + 0.4, 0.95), up(b, 0.95)], 0.05, '#17181a', 6);
    }
  }
}
function canopyRoof(k, p, at, o, roof, half) {
  const m = k.main;
  const n = 6;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-half - 1.4 + (i * (LONG + 1.6)) / n, -half - 1.4 + ((i + 1) * (LONG + 1.6)) / n];
    const mid = (a + b) / 2;
    for (const [x, y, u, v] of [
      [a, mid, 0.12, 0.5],
      [mid, b, 0.5, 0.12],
    ]) {
      // prettier-ignore
      const q = (s, y1, r) => [at(s), o + (y1 * (W + 0.5)) / 2, roof(s) + r];
      m.look({ lit: 0.8, rough: 0.35, metal: 0.3, grime: 0.12, clear: 0.12 }).quad(q(x, -1, u), q(y, -1, v), q(y, 1, v), q(x, 1, u), i % 2 ? '#e4e8e8' : p.colour);
    }
  }
}
function totem(k, d, o, h, art) {
  k.main.look({ lit: 0.6, ...STEEL }).box(d, o, h - 0.3, 0.5, 0.95, 3.9, '#aab1b5');
  k.sign.look({ lit: 1.6, rough: 0.5, grime: 0 });
  for (const e of [-1, 1]) k.sign.banner(d + e * 0.26, o, h + 1.75, 0.9, 1.8, e, art.totem);
}
function liftHouse(k, p, d, o, h, art) {
  const m = k.main;
  m.look({ lit: 0.5, rough: 0.6, grime: 0.4 }).box(d, o, h - 0.8, 3.4, 3.4, 1.4, '#a6a29a');
  m.look({ lit: 0.9, ...STEEL });
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(d + a * 1.25, o + b * 1.25, h + 0.6, 0.14, 0.14, 3, '#d5dadc', '');
  m.box(d, o, h + 3.6, 3.1, 3.1, 0.26, p.colour);
  const g = k.glass.look({ lit: 0.7, rough: 0.05, clear: 0.24, grime: 0 });
  for (const s of [-1, 1])
    (g.wall(d - 1.25, d + 1.25, o + s * 1.25, h + 0.6, h + 3.6, s, '#b8d6d2'), g.end(d + s * 1.25, o - 1.25, o + 1.25, h + 0.6, h + 3.6, s, '#b8d6d2'));
  m.look({ lit: 1, rough: 0.35, metal: 0.6 }).box(d, o, h + 0.6, 1.9, 1.9, 2.5, '#c9ced1');
  for (const s of [-1, 1]) k.sign.look({ lit: 1.5, rough: 0.5, grime: 0 }).board(d, o + s * 1.28, h + 2.7, 0.6, 0.6, s, art.icon.lift);
}
/** air shaft with louvres */
function shaft(k, d, o, h, colour) {
  const m = k.main.look({ lit: 0.35, rough: 0.8, grime: 0.6 });
  m.box(d, o, h - 0.8, 6, 3.4, 4.2, '#c2beb4');
  m.box(d, o, h + 3.4, 6.4, 3.8, 0.3, '#8b8a85');
  m.look({ lit: 0.35, rough: 0.5, metal: 0.4, grime: 0.3 });
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1])
      m.quad(
        [d - 2.7, o + s * 1.72, h + 1 + i * 0.25],
        [d + 2.7, o + s * 1.72, h + 1 + i * 0.25],
        [d + 2.7, o + s * 1.85, h + 1.16 + i * 0.25],
        [d - 2.7, o + s * 1.85, h + 1.16 + i * 0.25],
        '#7b8286',
      );
  m.box(d, o, h + 3.7, 6.4, 3.8, 0.12, colour);
}
