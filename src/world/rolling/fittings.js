// Things bolted to the front of a train: lamps, horns, flasher, wipers, buffers, screw coupling, hoses and the cattle guard.
import { KIND, pen, vec } from './shape.js';
import { gasket } from './skin.js';

export const IRON = pen('#2a2a2b', 0.72, 0.15);
export const RUBBER = pen('#141415', 0.82);
const STEEL = pen('#8b8f90', 0.38, 0.75);
const BLACK = pen('#0c0c0d', 0.6);
const REFLECTOR = {
  head: pen('#eef0ea', 0.3, 0.25, KIND.head),
  marker: pen('#8b9291', 0.12, 0.1, KIND.marker),
  tail: pen('#6d0d09', 0.12, 0, KIND.tail),
};
const DIODE = { marker: pen('#f3f6f4', 0.2, 0, KIND.marker), tail: pen('#d4261a', 0.2, 0, KIND.tail) };
const RINGS = [
  [1, 0],
  [6, 0.36],
  [12, 0.7],
]; // diodes of a lamp: how many, and how far from its middle

/** a pill lying on its side: [y, z] points anticlockwise from ahead */
export function pill(y, z, w, h, n = 8) {
  const r = h / 2;
  const pts = [];
  for (const [s, a0] of [
    [1, -Math.PI / 2],
    [-1, Math.PI / 2],
  ])
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * Math.PI;
      pts.push([y + s * (w / 2 - r) + r * Math.cos(a), z + r * Math.sin(a)]);
    }
  return pts;
}
const facing = (x, pts) => pts.map(([y, z]) => ({ p: [x, y, z], n: [1, 0, 0] }));
const solid = (S, x0, x1, pts) => S.extrude([...pts].reverse(), x0, x1, { closed: true, round: true });
const disc = (S, x, pts) =>
  S.poly(
    pts.map(([y, z]) => [x, y, z]),
    [1, 0, 0],
  );

/** a lamp: polished bowl with its bulb for a headlight, a moulded lens for the smaller ones; `circuit` head, marker or tail */
function bowl(S, x, y, z, r, circuit, n = 16) {
  S.use(REFLECTOR[circuit]);
  if (circuit !== 'head') {
    S.lathe(
      [x, y, z],
      [1, 0, 0],
      [
        [-0.03, r],
        [-0.012, r * 0.9],
        [0.004, r * 0.6],
        [0.01, r * 0.3],
        [0.011, 0],
      ],
      n,
    );
    if (S.round < 1) return;
    S.use(DIODE[circuit]);
    for (const [many, out] of RINGS)
      for (let k = 0; k < many; k++) {
        const a = (k / many) * 6.283 + out;
        const c = [x + 0.013 - out * out * 0.03, y + Math.cos(a) * out * r, z + Math.sin(a) * out * r];
        const rim = Array.from({ length: 6 }, (_, i) => [c[0], c[1] + r * 0.135 * Math.cos(i * 1.047), c[2] + r * 0.135 * Math.sin(i * 1.047)]);
        S.poly(rim, [1, 0, 0]);
      }
    return;
  }
  S.lathe(
    [x, y, z],
    [1, 0, 0],
    [
      [0, r],
      [-0.028, r * 0.8],
      [-0.05, r * 0.42],
      [-0.055, 0],
    ],
    n,
  );
  S.use(pen('#fffaf0', 0.3, 0, KIND.head));
  S.ball([x - 0.03, y, z], 0.026, 6, 4);
}
/** two lamps side by side behind bars in an oval bezel, as let into the black band; the outer one is the red tail lamp */
export function bandLamp(S, x, y, z, side, bezel) {
  const [w, h] = [0.47, 0.235];
  S.use(BLACK);
  disc(S, x + 0.002, pill(y, z, w + 0.12, h + 0.12));
  S.use(bezel);
  gasket(S, facing(x + 0.004, pill(y, z, w, h)), 0.034, 0.05, 5);
  bowl(S, x + 0.03, y + side * 0.108, z, 0.098, 'tail');
  bowl(S, x + 0.03, y - side * 0.108, z, 0.098, 'marker');
  S.use(bezel);
  for (const o of [-0.085, 0, 0.085]) S.bar([x + 0.052, y + o, z - h / 2], [x + 0.052, y + o, z + h / 2], 0.011);
  S.bar([x + 0.056, y - w / 2, z], [x + 0.056, y + w / 2, z], 0.009);
}
/** twin headlight in its oval housing on the brow; `deep` is how far the housing runs back into the roof */
export function headlight(S, x, z, housing, { w = 0.54, h = 0.3, deep = 0.45, bars = 3, bezel = IRON } = {}) {
  S.use(housing);
  solid(S, x - deep, x, pill(0, z, w, h));
  S.use(BLACK);
  S.extrude(pill(0, z, w - 0.04, h - 0.04), x - 0.07, x, { closed: true, round: true });
  S.use(housing);
  gasket(S, facing(x, pill(0, z, w - 0.03, h - 0.03)), 0.036, 0.03, 4);
  S.use(BLACK);
  disc(S, x - 0.065, pill(0, z, w - 0.04, h - 0.04));
  for (const s of [-1, 1]) bowl(S, x + 0.012, s * Math.min(0.116, h / 2 + 0.004), z, Math.min(0.108, h / 2 - 0.018), 'head', 18);
  S.use(bezel);
  for (let k = 0; k < bars; k++) {
    const y = ((k + 0.5) / bars - 0.5) * (w - 0.12);
    S.pipe(
      [
        [x, y, z - h / 2 + 0.01],
        [x + 0.055, y, z - h / 2 + 0.04],
        [x + 0.055, y, z + h / 2 - 0.04],
        [x, y, z + h / 2 - 0.01],
      ],
      0.0075,
      5,
    );
  }
  for (const o of [-0.05, 0.05]) S.bar([x + 0.056, -w / 2 + 0.06, z + o], [x + 0.056, w / 2 - 0.06, z + o], 0.008);
}
/** flasher light with its hood, standing on a bracket */
export function flasher(S, x, y, z, housing, s = 1) {
  S.use(housing);
  S.box(x - 0.1 * s, y, z, 0.2 * s, 0.23 * s, 0.25 * s, 0.02);
  S.box(x - 0.06 * s, y, z - 0.05, 0.3 * s, 0.3 * s, 0.05, 0.008);
  const c = [x, y, z + 0.13 * s];
  S.use(pen('#c07a16', 0.18, 0.1, KIND.flash));
  S.lathe(
    c,
    [1, 0, 0],
    [
      [0.028, 0],
      [0.022, 0.05 * s],
      [0.004, 0.088 * s],
    ].reverse(),
    16,
  );
  S.use(housing);
  const r = 0.105 * s;
  // the hood is long above and cut away below
  const [n, rows] = [16, [[], [], [], []]];
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI * 0.2 + (i / n) * Math.PI * 1.4;
    const [cy, cz] = [Math.cos(a), Math.sin(a)];
    const len = (0.07 + 0.15 * Math.max(0, cz)) * s;
    for (const [k, [rr, l]] of [
      [r, 0],
      [r, len],
      [r - 0.008, len],
      [r - 0.008, 0],
    ].entries())
      rows[k].push({ p: [c[0] + l, c[1] + cy * rr, c[2] + cz * rr], n: [0, k > 1 ? -cy : cy, k > 1 ? -cz : cz] });
  }
  for (const [a, b] of [
    [0, 1],
    [2, 3],
  ])
    for (let i = 0; i < n; i++) {
      const f = [rows[a][i], rows[a][i + 1], rows[b][i + 1], rows[b][i]];
      S.smooth(
        f.map((q) => q.p),
        f.map((q) => q.n),
      );
    }
}
/** air horn: a flared trumpet on its valve and bracket, pointing along d */
export function horn(S, x, y, z, col, { d = [1, 0, 0.04], s = 1, wrap = null, foot = 0.16 } = {}) {
  const q = pen(col, 0.4, 0.1);
  S.use(q);
  const at = [x, y, z];
  const p = (l, r) => [l * s, r * s];
  S.lathe(at, d, [p(-0.02, 0), p(-0.02, 0.03), p(0.12, 0.026), p(0.22, 0.036), p(0.29, 0.06), p(0.335, 0.1), p(0.345, 0.112), p(0.35, 0.108)], 18);
  S.use(pen('#17110f', 0.7));
  S.lathe(at, d, [p(0.35, 0.108), p(0.32, 0.085), p(0.26, 0.04), p(0.24, 0)], 18);
  S.use(wrap ? pen(wrap, 0.35) : IRON);
  S.ball([x - 0.05 * s, y, z], [0.075 * s, 0.05 * s, 0.055 * s], 8, 5);
  if (!foot) return;
  S.use(IRON);
  S.tube([x - 0.05, y, z - foot], [x - 0.05, y, z], 0.018, 6);
  S.box(x - 0.05, y, z - foot, 0.12, 0.09, 0.02);
}
/**
 * Wiper hanging from a pivot above the glass: two parallel arms and a blade.
 * @param {(y: number, z: number) => {p: number[], n: number[]}} at the skin, @param {number} reach arm length, @param {number} a angle from hanging, to +y
 */
export function wiper(S, at, y, z, reach, a, blade = 0.5) {
  const up = (yy, zz, h) => {
    const q = at(yy, zz);
    return vec.add(q.p, q.n, h);
  };
  S.use(pen('#101011', 0.45, 0.2));
  const q = at(y, z);
  S.tube(vec.add(q.p, q.n, -0.01), vec.add(q.p, q.n, 0.05), 0.024, 8);
  const [ty, tz] = [y + Math.sin(a) * reach, z - Math.cos(a) * reach];
  S.pipe([up(y, z, 0.045), up(y + (ty - y) * 0.5, z + (tz - z) * 0.5, 0.06), up(ty, tz, 0.032)], 0.0085, 5);
  S.pipe([up(y + 0.055, z + 0.005, 0.045), up(y + 0.05 + (ty - y) * 0.5, z + (tz - z) * 0.5, 0.06), up(ty + 0.03, tz - 0.035, 0.032)], 0.0065, 5);
  const b = a * 0.35;
  const end = (k) => up(ty + Math.sin(b) * k, tz - Math.cos(b) * k, 0.016);
  S.bar(end(-blade * 0.42), end(blade * 0.58), 0.016, 0.03);
  S.use(STEEL);
  S.bar(vec.add(end(-blade * 0.3), [0.012, 0, 0]), vec.add(end(blade * 0.42), [0.012, 0, 0]), 0.007, 0.012);
}
/** round rail on two feet, following the skin from (y0, z0) to (y1, z1) */
export function rail(S, at, y0, z0, y1, z1, q, off = 0.05, r = 0.0095) {
  S.use(q);
  const p = (y, z, h) => {
    const o = at(y, z);
    return vec.add(o.p, o.n, h);
  };
  const n = 6;
  S.pipe(
    [
      p(y0, z0, 0),
      p(y0, z0, off * 0.8),
      ...Array.from({ length: n + 1 }, (_, i) => p(y0 + ((y1 - y0) * (i + 0.15)) / (n + 0.3), z0 + ((z1 - z0) * (i + 0.15)) / (n + 0.3), off)),
      p(y1, z1, off * 0.8),
      p(y1, z1, 0),
    ],
    r,
    6,
  );
}
/** side buffer: bolted base, ribbed casing, plunger and the dished head; `worn` are the surfaces of its face from rim to middle */
export function buffer(S, x, y, z, q, { len = 0.6, r = 0.232, worn = [q, q, q], dir = 1 } = {}) {
  S.at(x, y, z, dir, 1, (B) => {
    B.use(q);
    B.box(0.02, 0, -0.2, 0.04, 0.36, 0.4, 0.006);
    B.lathe(
      [0.03, 0, 0],
      [1, 0, 0],
      [
        [0, 0.165],
        [0.07, 0.125],
        [len * 0.55, 0.108],
        [len * 0.56, 0.12],
        [len * 0.62, 0.12],
        [len * 0.62, 0.08],
      ],
      20,
    );
    for (const a of [-1, 1]) {
      B.box(0.13, 0, a > 0 ? 0.1 : -0.17, 0.2, 0.024, 0.07);
      B.box(0.13, a * 0.135, -0.012, 0.2, 0.07, 0.024);
    }
    B.use(STEEL);
    for (const a of [-0.135, 0.135]) for (const b of [-0.15, 0.15]) B.tube([0.04, a, b], [0.058, a, b], 0.02, 6, 1);
    B.use(pen('#1c1b1a', 0.8));
    B.tube([len * 0.6, 0, 0], [len - 0.05, 0, 0], 0.088, 16, 0);
    B.use(q);
    B.lathe(
      [0, 0, 0],
      [1, 0, 0],
      [
        [len - 0.075, 0.085],
        [len - 0.05, 0.13],
        [len - 0.036, r - 0.004],
        [len - 0.014, r],
        [len - 0.002, r - 0.014],
      ],
      32,
    );
    // the face: worn bright at the rim, black with old grease where it meets the next buffer
    const [rim, mid, grease] = worn;
    B.turn(
      [0, 0, 0],
      [1, 0, 0],
      [
        [len - 0.002, r - 0.014, 1, 0.12, rim],
        [len + 0.005, r * 0.78, 1, 0.1, mid],
        [len + 0.01, r * 0.5, 1, 0.06, grease],
        [len + 0.014, 0, 1, 0, grease],
      ],
      32,
    );
  });
}
/** draw hook with the screw coupling hanging from it */
export function screwCoupling(S, x, z, q, dir = 1) {
  S.at(x, 0, z, dir, 1, (C) => {
    C.use(q);
    C.tube([-0.42, 0, 0], [0.1, 0, 0], 0.075, 14);
    C.tube([0.06, 0, 0], [0.13, 0, 0], 0.098, 14);
    C.pipe(
      [
        [0.1, 0, 0.0],
        [0.2, 0, -0.05],
        [0.3, 0, -0.035],
        [0.345, 0, 0.045],
        [0.31, 0, 0.115],
        [0.245, 0, 0.125],
      ],
      0.036,
      8,
    );
    C.tube([0.235, -0.13, 0.03], [0.235, 0.13, 0.03], 0.03, 10);
    for (const s of [-1, 1]) {
      C.pipe(
        [
          [0.235, s * 0.105, 0.03],
          [0.27, s * 0.1, -0.16],
          [0.26, s * 0.085, -0.31],
        ],
        0.02,
        6,
      );
      C.pipe(
        [
          [0.26, s * 0.085, -0.45],
          [0.25, s * 0.08, -0.6],
          [0.24, s * 0.035, -0.69],
          [0.24, 0, -0.7],
        ],
        0.02,
        6,
      );
    }
    C.tube([0.26, -0.115, -0.31], [0.26, 0.115, -0.31], 0.03, 8);
    C.tube([0.26, -0.115, -0.45], [0.26, 0.115, -0.45], 0.03, 8);
    C.use(pen('#4a2f26', 0.6, 0.4));
    C.tube([0.26, 0, -0.52], [0.26, 0, -0.24], 0.026, 8);
    C.pipe(
      [
        [0.26, 0, -0.38],
        [0.3, 0.12, -0.43],
        [0.3, 0.17, -0.48],
      ],
      0.012,
      5,
    );
  });
}
/** air pipe from the headstock: metal elbow with a coloured cock, and its rubber hose hooked up to one side */
export function hose(S, x, y, z, tap, { swing = 0.25, drop = 0.42, dir = 1 } = {}) {
  S.at(x, y, z, dir, 1, (H) => {
    H.use(IRON);
    H.pipe(
      [
        [-0.05, 0, 0],
        [0.05, 0, 0],
        [0.1, 0, -0.04],
      ],
      0.023,
      7,
    );
    H.use(pen(tap, 0.5));
    H.box(0.06, 0, 0.015, 0.05, 0.03, 0.05, 0.005);
    H.bar([0.06, 0, 0.055], [0.06, 0.1, 0.07], 0.014);
    H.use(RUBBER);
    const N = 7;
    H.pipe(
      Array.from({ length: N + 1 }, (_, i) => {
        const u = i / N;
        return [0.1 + 0.11 * Math.sin(u * 3.1), swing * (u * u * 1.4 - 0.4 * u), -0.04 - drop * Math.sin(u * 2.25) * 1.05];
      }),
      0.02,
      5,
    );
    H.use(STEEL);
    const e = [0.105, swing, -0.04 - drop * Math.sin(2.25) * 1.05];
    H.box(e[0], e[1], e[2] - 0.03, 0.05, 0.08, 0.06, 0.012);
  });
}
/** hanging chain, links turned a quarter against each other */
export function chain(S, a, b, sag, n = 12) {
  const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u - sag * 4 * u * (1 - u)];
  for (let i = 0; i < n; i++) S.bar(at((i - 0.12) / n), at((i + 1.12) / n), i % 2 ? 0.026 : 0.008, i % 2 ? 0.008 : 0.026);
}
/**
 * Cattle guard of the newer rakes: a prow of upright bars between two plated beams.
 * @param {object} q its paint, @param {object} shoe paint of the bottom edge
 */
export function prowGuard(S, x0, q, shoe, { bars = 9 } = {}) {
  const half = 1.52;
  const front = (y, k) => x0 + 0.05 + k * 0.17 + 0.3 * (1 - Math.abs(y) / half);
  S.both((G) => {
    const slab = (y0, y1, z0, z1, k0, k1, t = 0.05) => {
      const f = (y, z, k, d) => [front(y, k) - d, y, z];
      const [a, b, c, d] = [f(y0, z0, k0, 0), f(y1, z0, k0, 0), f(y1, z1, k1, 0), f(y0, z1, k1, 0)];
      const [e, g, h, i] = [f(y0, z0, k0, t), f(y1, z0, k0, t), f(y1, z1, k1, t), f(y0, z1, k1, t)];
      G.poly([a, b, c, d]);
      G.poly([d, c, h, i]);
      G.poly([a, e, g, b]);
      G.poly([b, g, h, c]);
      G.poly([a, d, i, e]);
      G.poly([e, i, h, g]);
    };
    G.use(q);
    slab(0, half, 0.6, 0.76, 0.12, 0, 0.03);
    slab(0, half, 0.56, 0.61, 0.34, 0.26, 0.07);
    slab(1.2, half, 0.24, 0.58, 0.8, 0.26, 0.03);
    // the wing that closes the side
    G.poly([
      [front(half, 0.8), half, 0.24],
      [x0 - 0.42, half, 0.42],
      [x0 - 0.5, half, 0.76],
      [front(half, 0), half, 0.76],
    ]);
    for (let i = 0; i < bars; i++) {
      const y = 0.07 + (i * 1.1) / (bars - 1);
      G.bar([front(y, 0.27) - 0.02, y, 0.57], [front(y, 0.8) - 0.02, y, 0.25], 0.028, 0.05);
    }
    for (const y of [0.42, 0.72, 1.36]) {
      const x = front(y, 0.06);
      G.poly(
        [
          [x - 0.02, y, 0.76],
          [x + 0.045, y, 0.61],
          [x - 0.02, y, 0.61],
        ].reverse(),
        [0, 1, 0],
      );
      G.poly(
        [
          [x - 0.02, y, 0.76],
          [x + 0.045, y, 0.61],
          [x - 0.02, y, 0.61],
        ],
        [0, -1, 0],
      );
    }
    G.use(shoe);
    slab(0, half, 0.17, 0.26, 0.86, 0.8, 0.07);
    G.use(STEEL);
    for (const y of [0.55, 0.62, 1.25, 1.32]) G.tube([front(y, 0.06) - 0.01, y, 0.7], [front(y, 0.06) + 0.008, y, 0.7], 0.013, 6, 1);
  });
}
/** cattle guard of the direct-current rakes: flat bars across on upright straps, its lower corners taken away */
export function barGuard(S, x0, q) {
  S.use(q);
  const w = [1.55, 1.55, 1.53, 1.48, 1.32];
  const z = (k) => 0.66 - k * 0.112;
  const x = (k) => x0 + 0.1 + k * 0.045;
  w.forEach((half, k) => {
    S.box(x(k), 0, z(k), 0.02, half * 2, 0.05, 0.004);
    for (const s of [-1, 1]) S.bar([x(k), s * half, z(k) + 0.025], [x(k) - 0.42, s * (half + 0.03), z(k) + 0.06], 0.02, 0.05);
  });
  for (const y of [-1.42, -1.0, -0.52, 0, 0.52, 1.0, 1.42])
    S.bar([x(-0.8) + 0.014, y, 0.78], [x(Math.abs(y) > 1.3 ? 3.4 : 4.3) + 0.014, y, Math.abs(y) > 1.3 ? 0.3 : 0.2], 0.05, 0.016);
  for (const s of [-1, 1]) S.bar([x(3) + 0.01, s * 1.46, z(3) + 0.02], [x(4) + 0.01, s * 1.24, z(4) + 0.02], 0.02, 0.05);
}
