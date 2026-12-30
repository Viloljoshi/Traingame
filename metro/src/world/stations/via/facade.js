// The outside of the platforms: cladding of four kinds, the name in large letters, and what sets well-known stations and the ends of a line apart.
import { BOX, CEIL, TOP } from '../plan.js';
import { groundAt } from './structure.js';

const METAL = { lit: 0.35, rough: 0.42, metal: 0.25, grime: 0.22 };
const HIGH = TOP + 2.5;

/** @param {import('../kit.js').Kits} k, @param {object} p plan, @param {object} art, @param {import('./roofs.js').Roof} r */
export function* facade(k, p, art, r) {
  for (const s of [-1, 1]) {
    yield* cladding(k, p, s);
    name(k, p, s, art);
  }
  if (p.gable) for (const e of [-1, 1]) gable(k, p, r, e, art);
  if (p.tower) tower(k, p, art);
  if (p.last) cabin(k, p, p.last);
  yield;
}
function* cladding(k, p, s) {
  const { L, back, bay } = p;
  const o = s * (back + 0.02);
  const m = k.main.look(METAL);
  m.wall(-L, L, o, BOX, TOP + 0.2, s, '#cfd3d3', bay);
  m.wall(-L, L, o + s * 0.02, BOX, BOX + 0.32, s, p.colour, bay);
  m.look(METAL).beam(-L, L, o + s * 0.1, HIGH, 0.26, 0.16, p.colour, bay);
  yield;
  const n = Math.round((2 * L) / bay);
  const w = (2 * L) / n;
  const kinds = { fins, bands, mesh, scales };
  for (let i = 0; i < n; i++) {
    kinds[p.style.side](k.main.look(METAL), -L + i * w, w, o, s, p, i);
    if (i % 5 === 4) yield;
  }
}
/** upright blades, closer and wider apart in turn */
function fins(m, a, w, o, s, p, i) {
  const n = i % 3 === 0 ? 9 : 6;
  for (let j = 0; j < n; j++) m.box(a + ((j + 0.5) * w) / n, o + s * 0.2, BOX + 0.5, 0.05, 0.34, HIGH - BOX - 0.5, i % 3 === 0 && j % 3 === 1 ? p.colour : '#e3e5e2', '');
}
/** level louvres */
function bands(m, a, w, o, s, p, i) {
  for (let j = 0; j < 8; j++) {
    const h = TOP + 0.42 + j * 0.26;
    m.quad(
      [a + w * 0.99, o + s * 0.28, h - 0.1],
      [a, o + s * 0.28, h - 0.1],
      [a, o + s * 0.1, h + 0.06],
      [a + w * 0.99, o + s * 0.1, h + 0.06],
      i % 5 === 2 ? p.colour : '#dfe3e4',
    );
  }
  for (const d of [a, a + w / 2]) m.box(d, o + s * 0.12, BOX + 0.4, 0.09, 0.2, HIGH - BOX - 0.4, '#aeb5b9', '');
}
/** panels in a loose pattern with gaps between them */
function mesh(m, a, w, o, s, p, i) {
  const [nx, ny] = [4, 5];
  for (let x = 0; x < nx; x++)
    for (let y = 0; y < ny; y++) {
      const t = (Math.imul(i * 4 + x + 7, 73856093) ^ Math.imul(y + 3, 19349663)) >>> 0;
      if (t % 5 === 0) continue;
      const [d, h] = [a + ((x + 0.5) * w) / nx, BOX + 0.5 + (y * (HIGH - BOX - 0.5)) / ny];
      m.box(
        d,
        o + s * (0.12 + (t % 3) * 0.05),
        h + 0.04,
        w / nx - 0.08,
        0.04,
        (HIGH - BOX - 0.5) / ny - 0.08,
        t % 9 === 1 ? p.colour : ['#e2e1db', '#d3d3cd', '#c4c6c2'][t % 3],
        't',
      );
    }
}
/** folded diamonds that catch the light differently on each face */
function scales(m, a, w, o, s, p, i) {
  const n = 3;
  const [lo, hi] = [BOX + 0.45, HIGH];
  for (let j = 0; j < n; j++) {
    const [x, y] = [a + (j * w) / n, a + ((j + 1) * w) / n];
    const mid = (lo + hi) / 2 + ((i + j) % 2 ? 0.5 : -0.5);
    const tip = [(x + y) / 2, o + s * 0.42, mid];
    const P = [[x, o + s * 0.06, lo], [y, o + s * 0.06, lo], [y, o + s * 0.06, hi], [x, o + s * 0.06, hi]]; // prettier-ignore
    const hex = (i * n + j) % 7 === 3 ? p.colour : '#dcded9';
    for (let q = 0; q < 4; q++) {
      const [A, B] = [P[q], P[(q + 1) % 4]];
      if (s > 0) m.quad(B, A, tip, tip, hex);
      else m.quad(A, B, tip, tip, hex);
    }
  }
}
/** the name on the side of the box, once or twice */
function name(k, p, s, art) {
  const lit = { lit: 1.7, rough: 0.45, grime: 0.04 };
  const at = p.low ? [-p.L * 0.12, p.L * 0.65] : p.grand ? [-p.C * 0.55, p.C * 0.55] : [0];
  const [w, h] = p.low ? [9.6, 1.5] : [12.2, 1.9];
  const low = p.low ? TOP + 0.5 : CEIL + 0.02;
  const o = s * (p.back + (p.low ? 0.62 : 0.3));
  for (const d of at) {
    k.main.look({ lit: 0.5, rough: 0.4, grime: 0.1 }).box(d, o, low - 0.1, w + 0.3, 0.3, h + 0.2, '#1f272b');
    k.sign.look(lit).board(d, o + s * 0.17, low, w, h, s, art.facade);
  }
}
/** glazed arch that closes the end of the roof above the wires */
function gable(k, p, r, e, art) {
  const d = e * (p.L + 1.45);
  const foot = 7.35;
  const n = 14;
  const span = p.back - 0.4;
  const m = k.main;
  const top = (o) => r.height(d, o) - 0.3;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-span + (i * 2 * span) / n, -span + ((i + 1) * 2 * span) / n];
    if (Math.min(top(a), top(b)) < foot + 0.05) continue;
    k.glass.look({ lit: 0.7, rough: 0.05, grime: 0, clear: 0.3 }).quad([d, a, foot], [d, b, foot], [d, b, top(b)], [d, a, top(a)], '#b4cfce');
    m.look({ lit: 0.9, rough: 0.4, metal: 0.25, grime: 0.1 }).bar([d, a, foot], [d, a, top(a)], 0.1, p.style.steel);
  }
  m.box(d, 0, foot - 0.22, 0.24, span * 1.7, 0.26, p.colour);
  k.sign.look({ lit: 1.7, rough: 0.5, grime: 0.03 }).banner(d + e * 0.14, 0, foot + 0.25, 7.6, 1.19, e, art.facade);
}
/** a slim lit tower beside the way in, seen from far down the road */
function tower(k, p, art) {
  const [d, o] = [p.C + 1.4, -(p.back + 1.7)];
  const g = groundAt(p, d, o);
  const top = TOP + 11;
  const m = k.main.look({ lit: 0.6, rough: 0.4, metal: 0.2, grime: 0.15 });
  m.box(d, o, g - 1, 2.2, 2.2, top - g + 1, '#d9dcda', 't');
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(d + a * 1.13, o + b * 1.13, g - 1, 0.14, 0.14, top - g + 1.6, p.colour, 't'); // prettier-ignore
  for (let h = g + 5; h < top - 6; h += 1.1) k.glow.box(d, o, h, 2.24, 2.24, 0.07, '#fff1d8', '');
  k.sign.look({ lit: 1.8, rough: 0.5, grime: 0.03 });
  for (const s of [-1, 1]) (k.sign.banner(d + s * 1.12, o, top - 4.5, 2.05, 4.1, s, art.totem), k.sign.board(d, o + s * 1.12, top - 4.5, 2.05, 4.1, s, art.totem));
}
/** room for the drivers at the end of the line */
function cabin(k, p, e) {
  const d = e * (p.L - 2.4);
  const o = p.back - 1.75;
  const m = k.main.look({ lit: 0.9, rough: 0.45, grime: 0.1 });
  m.box(d, o, TOP, 4, 2.6, 1, '#e3e5e2', '');
  m.box(d, o, TOP + 2.1, 4.1, 2.7, 0.5, p.colour);
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(d + a * 1.95, o + b * 1.25, TOP + 1, 0.1, 0.1, 1.1, '#aab1b5', '');
  const g = k.glass.look({ lit: 0.8, rough: 0.05, grime: 0, clear: 0.4 });
  for (const s of [-1, 1])
    (g.wall(d - 1.95, d + 1.95, o + s * 1.25, TOP + 1, TOP + 2.1, s, '#9dbab8', 9), g.end(d + s * 1.95, o - 1.25, o + 1.25, TOP + 1, TOP + 2.1, s, '#9dbab8'));
}
