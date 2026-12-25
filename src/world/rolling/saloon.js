// Inside of the passenger coaches as seen through doors and windows, and from the seats: floor, ceiling, benches three and three,
// partitions, poles, rows of hanging handles, fans and tube lights.
import { TOP, halfAt } from '../frontShape.js';
import { Z1 } from '../livery.js';
import { FLOOR, LINING } from './sides.js';
import { KIND, pen } from './shape.js';
import { halfW } from './skin.js';

const inside = (c, rough = 0.5, metal = 0, ao = 0.6) => pen(c, rough, metal, KIND.saloon, ao);
const CEILING = 3.42;
const STEEL = inside('#b9bcbb', 0.28, 0.75, 0.8);
const FRAME = inside('#8d9091', 0.4, 0.5);

/** bench for three across, looking towards +x if dir is 1; y0 is at the wall */
function bench(S, x, y0, y1, dir, q, fine) {
  const [m, w] = [(y0 + y1) / 2, Math.abs(y1 - y0)];
  S.use(q);
  if (fine < 2) {
    S.box(x + dir * 0.02, m, FLOOR + 0.36, 0.42, w, 0.08);
    S.box(x - dir * 0.2, m, FLOOR + 0.42, 0.05, w, 0.55);
    return;
  }
  // one moulded pan and one back for the three of them, with a groove between the places
  S.box(x + dir * 0.03, m, FLOOR + 0.38, 0.42, w - 0.02, 0.06);
  S.box(x - dir * 0.2, m, FLOOR + 0.46, 0.05, w - 0.02, 0.52, 0.018);
  S.use(FRAME);
  for (const k of [1, 2]) {
    const y = y0 + ((y1 - y0) * k) / 3;
    S.poly([
      [x - 0.17, y - 0.006, FLOOR + 0.442],
      [x + 0.2, y - 0.006, FLOOR + 0.442],
      [x + 0.2, y + 0.006, FLOOR + 0.442],
      [x - 0.17, y + 0.006, FLOOR + 0.442],
    ]);
  }
  S.use(FRAME);
  for (const y of [y0 + (y1 - y0) * 0.15, y1 - (y1 - y0) * 0.08]) S.box(x, y, FLOOR, 0.05, 0.05, 0.36);
  S.use(STEEL);
  const yy = y1 - Math.sign(y1 - y0) * 0.02;
  S.bar([x - dir * 0.2, yy, FLOOR + 0.9], [x - dir * 0.21, yy, FLOOR + 1.06], 0.02);
}
/** hanging grab handle: strap and a ring */
function handle(S, x, y, z) {
  S.use(inside('#d8d9d4', 0.5));
  const strap = [
    [x - 0.012, y, z - 0.1],
    [x + 0.012, y, z - 0.1],
    [x + 0.012, y, z],
    [x - 0.012, y, z],
  ];
  S.poly(strap);
  S.poly([...strap].reverse());
  const r = 0.055;
  S.pipe(
    Array.from({ length: 7 }, (_, i) => [x + Math.sin((i / 6) * 6.283) * r, y, z - 0.1 - r + Math.cos((i / 6) * 6.283) * r]),
    0.009,
    3,
    false,
  );
}
/** ceiling fan in its wire cage */
function fan(S, x, y) {
  S.use(inside('#4b4e4f', 0.5, 0.4));
  S.lathe(
    [x, y, CEILING - 0.2],
    [0, 0, 1],
    [
      [0, 0],
      [0.0, 0.05],
      [0.07, 0.07],
      [0.2, 0.03],
    ],
    7,
  );
  S.use(inside('#a9a89c', 0.5));
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + x;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (r, w, z) => [x + c * r - s * w, y + s * r + c * w, CEILING - 0.17 + z];
    const f = [p(0.05, 0.03, 0), p(0.17, 0.06, -0.02), p(0.17, -0.06, 0.02), p(0.05, -0.03, 0)];
    S.poly(f);
  }
  S.use(inside('#7d8081', 0.4, 0.5));
  S.pipe(
    Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 8) * 6.283) * 0.2, y + Math.sin((i / 8) * 6.283) * 0.2, CEILING - 0.13]),
    0.007,
    3,
    false,
  );
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * 6.283;
    S.pipe(
      [
        [x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2, CEILING - 0.02],
        [x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2, CEILING - 0.13],
        [x, y, CEILING - 0.25],
      ],
      0.004,
      3,
      false,
    );
  }
}
/** glazed screen beside a door */
function screen(S, x, half, st, fine) {
  S.use(inside(st.side === 'two' ? '#b9a878' : '#c4cbc9', 0.4));
  for (const s of [1, -1]) {
    S.box(x, s * (half - 0.6), FLOOR, 0.03, 1.16, 0.95);
    if (fine < 2) continue;
    S.use(STEEL);
    S.tube([x, s * (half - 1.18), FLOOR], [x, s * (half - 1.18), CEILING], 0.018, 6, 0);
    S.bar([x, s * (half - 1.18), 2.35], [x, s * half, 2.35], 0.02);
    S.use(inside(st.side === 'two' ? '#b9a878' : '#c4cbc9', 0.4));
  }
}
/** rounded ceiling and the inner face of the ends */
function shell(ctx, x0, x1) {
  const { S, W, fine } = ctx;
  const half = W / 2 - LINING;
  const n = fine === 2 ? 8 : 4;
  const arc = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI;
    return [(halfW(3.0, W) - LINING) * Math.cos(a), 3.0 + (CEILING + 0.02 - 3.0) * Math.sin(a) ** 0.6];
  });
  S.use(inside('#d6d8d2', 0.5, 0, 0.7));
  S.extrude(arc, x0, x1, { round: true });
  S.use(inside(ctx.st.side === 'two' ? '#5d564a' : '#6a6c69', 0.65, 0, 0.55));
  S.poly([
    [x0, -half - 0.05, FLOOR],
    [x1, -half - 0.05, FLOOR],
    [x1, half + 0.05, FLOOR],
    [x0, half + 0.05, FLOOR],
  ]);
  S.use(inside('#c9c8b6', 0.55));
  for (const [x, d] of [
    [x0, 1],
    [x1, -1],
  ]) {
    const f = [
      [x, -half, FLOOR],
      [x, half, FLOOR],
      [x, half, 3.1],
      [x, 0.9, CEILING],
      [x, -0.9, CEILING],
      [x, -half, 3.1],
    ];
    S.poly(d > 0 ? f : f.reverse(), [d, 0, 0]);
  }
}
const PAPER = pen('#ffffff', 0.6, 0, KIND.saloon, 0.6);
/** an advert across the coach at x, its middle at y and z, facing forwards (d 1) or back (-1) */
const advert = (M, name, x, y, z, w, d) => M.lay((u, v) => ({ p: [x, y + d * (u - 0.5) * w, z + (v - 0.5) * w * 0.59], n: [d, 0, 0] }), name, PAPER);
/** adverts on the partitions beside the doors and on the end walls */
function adverts({ M, st, x0, x1, half }, screens) {
  const names = ['posterA', 'posterB', 'posterC'];
  const high = st.side === 'two' ? 1.86 : 1.8;
  screens.forEach(([x, d], i) => advert(M, names[i % 3], x + d * 0.016, (i % 2 ? 1 : -1) * (half - 0.6), high, 0.66, d));
  advert(M, names[1], x0 + 0.004, 1.02, 2.5, 0.8, 1);
  advert(M, names[2], x1 - 0.004, -1.02, 2.5, 0.8, -1);
}
/** saloon of an open or air-conditioned suburban coach from x0 to x1 */
export function saloon(ctx, x0, x1) {
  const { S, W, st, lay, r, fine, part } = ctx;
  if (!fine) return;
  shell(ctx, x0, x1);
  const half = W / 2 - LINING - 0.02;
  const doors = lay.filter((c) => c.t === 'd').map((c) => (c.a + c.b) / 2);
  const q = inside(part === 'first' ? '#7b2f3a' : st.seat || '#3566a0', 0.55);
  const edges = [x0, ...doors.flatMap((m) => [m - 0.72, m + 0.72]), x1];
  for (let i = 0; i < edges.length; i += 2) {
    const [a, b] = [edges[i], edges[i + 1]];
    if (b - a < 0.7) continue;
    if (i) screen(S, a, half, st, fine);
    if (i + 2 < edges.length) screen(S, b, half, st, fine);
    for (const s of [1, -1]) {
      const y = [s * half, s * (half - 1.18)];
      if (r.ac) {
        // along the walls in the air-conditioned trains
        S.use(q);
        S.box((a + b) / 2, s * (half - 0.24), FLOOR + 0.38, b - a - 0.1, 0.44, 0.07, fine === 2 ? 0.02 : 0);
        S.box((a + b) / 2, s * (half - 0.03), FLOOR + 0.45, b - a - 0.1, 0.05, 0.36, fine === 2 ? 0.015 : 0);
        continue;
      }
      bench(S, a + 0.28, ...y, 1, q, fine);
      if (b - a > 1.6) bench(S, b - 0.28, ...y, -1, q, fine);
      if (b - a > 3) {
        const m = (a + b) / 2;
        bench(S, m + 0.24, ...y, 1, q, fine);
        bench(S, m - 0.24, ...y, -1, q, fine);
      }
    }
  }
  // tube lights in two rows, brighter after dark
  for (let x = x0 + 1; x < x1 - 0.6; x += 1.9)
    for (const s of [1, -1]) {
      S.use(pen('#fbf8ee', 0.4, 0, KIND.tube));
      S.box(x, s * 0.78, CEILING - 0.09, 1.1, 0.07, 0.035);
      if (fine < 2) continue;
      S.use(inside('#e6e6df', 0.5));
      S.box(x, s * 0.78, CEILING - 0.055, 1.2, 0.14, 0.03);
    }
  if (fine < 2) return;
  if (!r.ac && r.kind === 'emu' && ctx.M) {
    const screens = doors.flatMap((m) => [
      [m - 0.72, 1],
      [m + 0.72, -1],
    ]);
    adverts({ M: ctx.M, st, x0, x1, half }, screens);
  }
  for (const y of [-0.95, -0.38, 0.38, 0.95]) {
    S.use(STEEL);
    S.tube([x0 + 0.2, y, 3.06], [x1 - 0.2, y, 3.06], 0.014, 5, 0);
  }
  for (const m of doors) {
    for (let k = -1; k <= 1; k++) for (const y of [-0.95, -0.38, 0.38, 0.95]) handle(S, m + k * 0.36, y, 3.05);
    if (!r.ac) for (const y of [-0.55, 0.55]) fan(S, m, y);
    S.use(STEEL);
    for (const y of [-0.38, 0.38]) S.tube([m, y, FLOOR], [m, y, 3.06], 0.017, 7, 0);
  }
  if (!r.ac) for (let i = 0; i + 1 < doors.length; i++) for (const y of [-0.6, 0.6]) fan(S, (doors[i] + doors[i + 1]) / 2, y);
}
/** profile of the roof from the right gutter over the crown to the left one, [y, z] */
export function roofLine(W, fine) {
  const zs =
    fine === 2
      ? [Z1, 3.5, 3.57, 3.64, 3.7, 3.76, 3.81, 3.85, 3.885, 3.912, 3.93, TOP - 0.0015]
      : fine
        ? [Z1, 3.58, 3.72, 3.82, 3.9, TOP - 0.0015]
        : [Z1, 3.7, 3.86, TOP - 0.0015];
  const left = zs.map((z) => [halfAt(z, W, halfW), z]);
  return [...left.map(([y, z]) => [-y, z]), ...[...left].reverse()];
}
