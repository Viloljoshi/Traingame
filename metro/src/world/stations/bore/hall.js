// The box of a hall below ground: floor, ceiling, trackways with their pictures, end walls with the tunnel mouths, columns, stairs up.
import { TOP } from '../plan.js';
import { flight } from '../stairs.js';
import { LOW, MID, SIDE, ceilingOf, ceilingSheet, dress } from './ceilings.js';

const BED = -0.9;
const BORE = { r: 2.75, h: 1.75 };
const STEEL = { rough: 0.3, metal: 0.9, grime: 0 };
const FLOOR = '#a5a199';
const ENAMEL = { rough: 0.38, grime: 0 };

/** @param {import('../kit.js').Kits} k, @param {object} p plan, @param {object} art cells of the sheet of pictures */
export function* hall(k, p, art) {
  const c = ceilingOf(p);
  const holes = p.flights.map((f) => stretch(f.d + Math.sign(f.to - f.d) * 3.2, f.to, c.step));
  yield* floor(k, p);
  yield* ceilingSheet(k, p, c, holes);
  yield* overhead(k, p, c, holes);
  for (const side of [-1, 1]) yield* trackway(k, p, side, art);
  for (const e of [-1, 1]) mouth(k, p, e, art);
  yield;
  yield* columns(k, p, c, holes);
  yield;
  for (let i = 0; i < p.flights.length; i++) {
    bank(k, p, c, p.flights[i], holes[i], art);
    yield;
  }
}
const stretch = (a, b, step) => [Math.floor(Math.min(a, b) / step + 0.01) * step, Math.ceil(Math.max(a, b) / step - 0.01) * step];

function* floor(k, p) {
  const f = k.floor;
  const e = p.edge;
  const bands = [[-e, -e + 0.62, '#5c5a57'], [-e + 0.62, -3.55, FLOOR], [-3.55, -2.6, '#74716c'], [-2.6, 2.6, '#aca89f'], [2.6, 3.55, '#74716c'], [3.55, e - 0.62, FLOOR], [e - 0.62, e, '#5c5a57']]; // prettier-ignore
  for (const [a, b, hex] of bands) {
    f.look({ lit: 1, rough: 0.12, grime: 0 }).slab(-p.L, p.L, a, b, TOP, 1, hex, 3.6, b - a > 3 ? 4 : 1);
    yield;
  }
  for (const s of [-1, 1]) tactile(k, -p.L + 1, p.L - 1, s * (e - 0.78));
  // the edge of the platform: nosing, and the wall below it
  const m = k.main;
  for (const s of [-1, 1]) {
    m.look({ lit: 1, rough: 0.6, grime: 0.2 });
    m.wall(-p.L, p.L, s * e, TOP - 0.22, TOP, s, '#c9c6be');
    m.slab(-p.L, p.L, s * (e - 0.5), s * e, TOP - 0.22, -1, '#77756f');
    m.wall(-p.L, p.L, s * (e - 0.5), BED, TOP - 0.22, s, '#8d8b86');
    yield;
  }
}
/** yellow strip with raised dots that people who cannot see follow */
export function tactile(k, a, b, o, lit = 1, w = 0.3) {
  const m = k.main.look({ lit, rough: 0.6, grime: 0.12 });
  m.slab(a, b, o - w / 2, o + w / 2, TOP + 0.006, 1, '#d9a514');
  k.small.look({ lit: lit * 1.1, rough: 0.6, grime: 0 });
  for (const e of [-1, 1]) k.small.slab(a, b, o + e * w * 0.24 - 0.018, o + e * w * 0.24 + 0.018, TOP + 0.012, 1, '#f0c23a');
}
/** side soffits, the step up to the middle with its hidden light, lines of lamps, sprinklers and speakers */
function* overhead(k, p, c, holes) {
  const { L, edge } = p;
  const m = k.main;
  for (const s of [-1, 1]) {
    m.look({ lit: 0.95, rough: 0.5, grime: 0 });
    m.slab(-L, L, s * SIDE, s * edge, LOW, -1, '#e3e4e2', p.bay);
    const n = Math.ceil(L / c.step);
    for (let i = -n; i < n; i++) {
      const [a, b] = [Math.max(-L, i * c.step), Math.min(L, (i + 1) * c.step)];
      const [ha, hb] = [c.height(a, s * SIDE), c.height(b, s * SIDE)];
      const [A, B, C, D] = [[a, s * SIDE, LOW], [b, s * SIDE, LOW], [b, s * SIDE, hb + 0.02], [a, s * SIDE, ha + 0.02]]; // prettier-ignore
      if (s > 0) m.quad(A, B, C, D, '#f3f3f0');
      else m.quad(B, A, D, C, '#f3f3f0');
    }
    k.glow.beam(-L, L, s * (SIDE - 0.05), LOW + 0.03, 0.06, 0.05, '#fff3dc', p.bay);
    yield;
    for (const [i, o] of c.lamps.entries()) {
      const low = i === 1;
      for (let d = -L + 0.4; d < L - 1; d += p.bay / 2) {
        const mid = d + p.bay / 4;
        if (!low && o < MID && holes.some(([x, y]) => mid > x && mid < y)) continue;
        const h = low ? LOW - 0.02 : c.height(mid, s * o) - (c.kind === 'lines' ? 0.05 : 0.22);
        k.glow.box(mid, s * o, h, p.bay / 2 - (low ? 0 : 0.12), low ? 0.13 : 0.16, 0.05, '#fffaf0', 'b');
      }
      yield;
    }
    ceilingBits(k, p, s);
  }
  for (let d = -L; d < L - 1; d += 2 * p.pitch) {
    dress(k, p, c, d, Math.min(L, d + 2 * p.pitch), holes);
    yield;
  }
}
function ceilingBits(k, p, s) {
  const m = k.small.look({ lit: 0.7, rough: 0.5, grime: 0 });
  for (let d = -p.L + 3; d < p.L - 2; d += p.bay) {
    m.tube(d, s * 4.6, LOW - 0.03, 0.11, 0.03, '#b9bcbd', 10);
    m.box(d + p.bay / 2, s * 5.35, LOW - 0.012, p.bay * 0.42, 0.22, 0.014, '#5d6366', 'b'); // air slots
  }
  for (let d = -p.L + 9; d < p.L; d += 3 * p.bay) {
    m.tube(d, s * 4.6, LOW - 0.22, 0.03, 0.22, '#d9dbdb', 6);
    m.tube(d, s * 4.6, LOW - 0.36, 0.1, 0.15, '#2b2e31', 10, 0.07); // cameras under domes
  }
}
/** the space of the train: bed, far wall with the pictures, ceiling */
function* trackway(k, p, s, art) {
  const { L, edge, face, roof } = p;
  const m = k.main;
  m.look({ lit: 1, rough: 0.85, grime: 0.5 });
  m.slab(-L, L, s * (edge - 0.5), s * face, BED, 1, '#6d6a65', 6, 2);
  m.look({ lit: 1, rough: 0.7, grime: 0.2 });
  m.slab(-L, L, s * (edge - 0.3), s * face, roof, -1, '#8b9194', 6);
  for (let d = -L + p.bay / 2; d < L; d += p.bay) m.box(d, (s * (edge + face)) / 2, roof - 0.1, 0.12, face - edge, 0.1, '#6a7073', 'b');
  m.wall(-L, L, s * face, BED, 0.75, -s, '#85837d');
  yield;
  const [low, high] = [0.95, 3.75];
  m.look({ lit: 1, ...ENAMEL });
  m.wall(-L, L, s * face, 0.75, low, -s, p.colour);
  m.wall(-L, L, s * face, high, roof, -s, '#d8dada');
  yield;
  // big pictures with plain panels between them
  const wide = p.pitch;
  const n = Math.floor((2 * L - 2) / wide);
  for (let i = 0; i < n; i++) {
    const d = -((n - 1) / 2) * wide + i * wide;
    const cell = i % 3 === 1 ? art.name : art.mural[(i + (s > 0 ? 1 : 0)) % art.mural.length];
    k.sign.look({ lit: 1.12, ...ENAMEL }).board(d, s * (face - 0.02), low, wide - 0.06, high - low, -s, cell);
    m.look({ lit: 1, ...STEEL }).box(d - wide / 2, s * (face - 0.03), 0.75, 0.07, 0.07, high - 0.7, '#c2c7ca', '');
  }
  for (const e of [-1, 1]) {
    const [a, b] = [(e * n * wide) / 2, e * L].sort((x, y) => x - y);
    m.look({ lit: 1, ...ENAMEL }).wall(a, b, s * face, low, high, -s, '#d8dada');
  }
  k.glow.beam(-L, L, s * (face - 0.16), roof - 0.16, 0.1, 0.05, '#dfe9ee', 6);
  for (const h of [-0.25, 0.05, 0.35]) k.small.look({ lit: 0.8, rough: 0.8 }).beam(-L, L, s * (face - 0.12), h, 0.16, 0.05, '#3c3f41', 6);
  yield;
}
/** end wall of a trackway with the round mouth of the bore, and the closed end of the platform */
function mouth(k, p, e, art) {
  const { L, edge, half, face, roof } = p;
  const m = k.main;
  const d = e * L;
  for (const s of [-1, 1]) {
    const [o0, o1] = [edge - 0.5, face];
    const N = 40;
    const P = Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const reach = Math.min(x > 0 ? (o1 - half) / x : x < 0 ? (o0 - half) / x : 99, y > 0 ? (roof - BORE.h) / y : y < 0 ? (BED - BORE.h) / y : 99);
      const far = Math.max(BORE.r, reach);
      const collar = Math.max(BORE.r, Math.min(2.95, reach - 0.01));
      return { collar, in: [half + x * BORE.r, BORE.h + y * BORE.r], out: [half + x * far, BORE.h + y * far], x, y };
    });
    for (let i = 0; i < N; i++) {
      const [a, b] = [P[i], P[i + 1]];
      const q = ([o, h], back = 0) => [d + e * back, s * o, h];
      m.look({ lit: 0.95, rough: 0.6, grime: 0.15 });
      if (e * s > 0) m.quad(q(b.in), q(a.in), q(a.out), q(b.out), '#aeb0ad');
      else m.quad(q(a.in), q(b.in), q(b.out), q(a.out), '#aeb0ad');
      // a collar round the mouth, with a thin line of light in it
      if (a.in[1] < BED + 0.1 || a.in[0] < edge) continue;
      const on = (v, r, back) => [d - e * back, s * (half + v.x * r), BORE.h + v.y * r];
      m.look({ lit: 1, ...STEEL }).quad(on(a, 2.75, 0.1), on(b, 2.75, 0.1), on(b, b.collar, 0.1), on(a, a.collar, 0.1), '#c5cacd');
      m.quad(on(a, 2.75, 0.1), on(b, 2.75, 0.1), on(b, 2.75, -0.05), on(a, 2.75, -0.05), '#8f969a');
      if (Math.min(a.collar, b.collar) > 2.94) k.glow.quad(on(a, 2.97, 0.05), on(b, 2.97, 0.05), on(b, 3.01, 0.05), on(a, 3.01, 0.05), p.colour);
    }
  }
  // the island ends in a wall with a door to the service stair
  const c = ceilingOf(p);
  m.look({ lit: 1, ...ENAMEL }).end(d, -edge - 0.02, edge + 0.02, BED, LOW, -e, '#d3d5d3');
  m.look({ lit: 0.8, ...ENAMEL }).end(d, -SIDE, SIDE, LOW, Math.max(c.height(d, 0), c.height(d, SIDE)) + 0.9, -e, '#d3d5d3');
  m.look({ lit: 0.7, rough: 0.7, grime: 0.3 }).end(d + e * 0.02, -edge - 0.02, edge + 0.02, BED, roof, e, '#8a8a86');
  k.sign.look({ lit: 1.05, ...ENAMEL }).banner(d - e * 0.02, 0, TOP + 0.75, 6.4, 1.6, -e, art.name);
  for (const s of [-1, 1]) {
    k.small.look({ lit: 0.9, rough: 0.4 }).end(d - e * 0.03, s * 4.6 - 0.5, s * 4.6 + 0.5, TOP, TOP + 2.1, -e, '#7f8a8f');
    k.small.box(d - e * 0.06, s * 4.6 + 0.38, TOP + 1, 0.05, 0.12, 0.04, '#e0e2e2');
  }
}
/** a pair of columns between every second pair of doors */
function* columns(k, p, c, holes) {
  const n = Math.floor((p.L - 1.5) / p.pitch);
  for (let i = -n; i <= n; i++)
    for (const s of [-1, 1]) {
      const [d, o] = [i * p.pitch, s * p.posts];
      const top = c.height(d, o) + 0.1;
      const r = 0.36;
      k.main.look({ lit: 1, ...STEEL, rough: 0.42, metal: 0.55 }).tube(d, o, TOP + 0.18, r, top - TOP - 0.18, c.kind === 'arches' ? '#dccba6' : '#d9dcdc', 20);
      k.main.look({ lit: 1, rough: 0.3 }).tube(d, o, TOP, r + 0.03, 0.18, '#3c4043', 20);
      k.main.look({ lit: 1.05, rough: 0.4 }).tube(d, o, TOP + 2.45, r + 0.012, 0.34, p.colour, 20);
      if (c.kind === 'flare') flare(k, d, o, top, r, c, holes);
      else if (c.kind === 'arches') k.main.look({ lit: 1, rough: 0.6 }).tube(d, o, top - 0.75, r, 0.7, '#cdb78f', 20, r + 0.3);
      yield;
    }
}
/** the top of a column opens like the crown of a tree, as in the terminal above */
function flare(k, d, o, top, r, c, holes) {
  const S = Array.from({ length: 7 }, (_, i) => i / 6);
  const N = 24;
  const cut = holes.some(([x, y]) => d > x - 2 && d < y + 2);
  const wide = cut ? 0.75 : 1.75;
  const at = (u, v) => {
    const a = u * Math.PI * 2;
    const rr = r + (wide - r) * (1 - Math.sqrt(1 - v * v * 0.98));
    return [d + Math.cos(a) * rr, o + Math.sin(a) * rr, top - 1.45 * (1 - v ** 0.8)];
  };
  k.main.look({ lit: 1, rough: 0.5, grime: 0 }).sheet(N, S.length, at, (i) => (i % 3 ? '#f1eee4' : c.second), -1);
}
/** stairs up to the ticket hall, in a lit shaft with a wall of pictures at the top */
function bank(k, p, c, f, hole, art) {
  const e = Math.sign(f.to - f.d);
  const W = MID + 0.12;
  const m = k.main;
  const [x, y] = [f.d + e * 3.2, f.to + e * 4.2];
  const [a, b] = [Math.min(x, y, ...hole), Math.max(x, y, ...hole)];
  const top = f.h1 + 3;
  flight(k, f, { lit: 1, escalators: [-1, 1] });
  // the closed sides below the stair, so nobody walks into its underside
  for (const s of [-1, 1]) {
    const o = s * (f.w / 2 + 0.03);
    cheek(k, p, f, e, o, s, art);
    m.look({ lit: 0.82, rough: 0.5, grime: 0 });
    m.wall(a, b, s * W, LOW + 0.3, top, -s, '#ecebe6', 4, 3);
    for (const h of [f.h1 + 0.2, f.h1 + 1.6]) m.wall(a, b, s * (W - 0.01), h, h + 0.05, -s, p.colour, 4);
  }
  m.look({ lit: 0.9, rough: 0.5 });
  m.slab(a, b, -W, W, top, -1, '#e8e8e4', 4, 2);
  m.end(e > 0 ? a : b, -W, W, c.height(a, 0) - 0.05, top, e, '#dcdcd6');
  m.end(e > 0 ? b : a, -W, W, f.h1, top, -e, '#ecebe6');
  const [l0, l1] = [f.to, e > 0 ? b : a].sort((q, r) => q - r);
  k.floor.look({ lit: 0.95, rough: 0.25 }).slab(l0, l1, -W, W, f.h1, 1, '#c4c0b9');
  back(k, f, e, e > 0 ? hole[1] : hole[0], W, art);
  k.sign.look({ lit: 1.25, ...ENAMEL }).banner((e > 0 ? b : a) - e * 0.03, 0, f.h1 + 0.6, 3.9, 1.7, -e, art.mural[0]);
  for (const s of [-1, 1]) k.glow.beam(a + 0.4, b - 0.4, s * (W - 0.35), top - 0.08, 0.12, 0.05, '#fff8ea', 4);
  sign(k, p, f, e, art);
}
/** what one sees of a stair from behind: a wall of pictures under it and the edge of the landing above, with the way to the trains */
function back(k, f, e, edge, W, art) {
  const m = k.main;
  const d = f.to - e * 2.5;
  m.look({ lit: 0.95, ...ENAMEL }).end(d, -f.w / 2 - 0.03, f.w / 2 + 0.03, TOP, LOW + 0.6, e, '#d5d8d8');
  m.look({ lit: 1, ...ENAMEL }).end(d + e * 0.02, -f.w / 2 - 0.03, f.w / 2 + 0.03, TOP, TOP + 0.16, e, '#4a4e51');
  k.sign.look({ lit: 1.15, ...ENAMEL }).banner(d + e * 0.03, 0, TOP + 0.45, f.w - 0.3, 2.3, e, art.mural[0]);
  m.look({ lit: 0.9, rough: 0.5 }).end(edge + e * 0.02, -W, W, LOW - 0.15, f.h1, e, '#dfe1e0');
  m.slab(Math.min(d, edge), Math.max(d, edge), -W, W, LOW + 0.55, -1, '#d5d8d8');
  m.end(edge, -W, W, LOW - 0.15, LOW + 0.55, -e, '#c9cccb');
  k.sign.look({ lit: 1.6, rough: 0.6, grime: 0 }).banner(edge + e * 0.04, 0, LOW - 0.1, 3.8, 0.44, e, art.change);
}
/** the closed side below a stair, in panels as high as the stair is there, with a poster where there is room */
function cheek(k, p, f, e, o, s, art) {
  const run = Math.abs(f.to - f.d);
  const level = (x) => Math.min(LOW + 0.1, f.h0 + ((f.h1 - f.h0) * Math.max(0, x - 0.65)) / (run - 1.3) - 0.3);
  const end = run - 2.5;
  const n = 6;
  for (let i = 0; i < n; i++) {
    const [a, b] = [1 + ((end - 1) * i) / n, 1 + ((end - 1) * (i + 1)) / n];
    if (level(b) < TOP + 0.02) continue;
    const q = (x, h) => [f.d + e * x, o, Math.max(TOP, h)];
    k.main.look({ lit: 0.95, ...ENAMEL }).quad(q(a, TOP), q(b, TOP), q(b, level(b)), q(a, level(a)), i % 2 ? '#dcdedd' : '#cfd3d3');
    k.main.look({ lit: 0.95, ...STEEL }).box(f.d + e * b, o + s * 0.01, TOP, 0.05, 0.05, level(b) - TOP, '#aab0b4', '');
  }
  k.main.look({ lit: 1, ...ENAMEL }).wall(Math.min(f.d + e, f.d + e * end), Math.max(f.d + e, f.d + e * end), o + s * 0.02, TOP, TOP + 0.16, s, '#4a4e51', 9);
  k.sign.look({ lit: 1.35, ...ENAMEL }).board(f.d + e * (end - 2), o + s * 0.045, TOP + 0.75, 2.6, 1.3, s, art.ads[(s + 1 + (f.d > 0 ? 1 : 0)) % 8]);
}
/** way out: a lit board over the foot of the stair */
function sign(k, p, f, e, art) {
  const d = f.d + e * 2.6;
  k.main.look({ lit: 0.6, rough: 0.5 }).box(d, 0, LOW - 0.32, 0.14, 3.9, 0.5, '#2a2f33');
  k.sign.look({ lit: 2.1, rough: 0.6, grime: 0 }).banner(d - e * 0.08, 0, LOW - 0.29, 3.8, 0.44, -e, art.exit);
  k.sign.banner(d + e * 0.08, 0, LOW - 0.29, 3.8, 0.44, e, art.towards);
}
