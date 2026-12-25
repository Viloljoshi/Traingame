// Everything under the floor: bogies with frames, springs, axle boxes, brake gear and flanged wheels, and the boxes, tanks and pipes
// slung from the underframe between them.
import { KIND, pen } from './shape.js';

const dust = (c, rough = 0.8, metal = 0.1) => pen(c, rough, metal, KIND.frame);
const FRAME = dust('#4a4640');
const DARK = dust('#2f2d2b');
const BOX = dust('#5a5750');
const TREAD = pen('#a8a9a8', 0.22, 0.9);
const RIM = dust('#4e443b', 0.7, 0.3);
export const WHEEL = 0.476; // radius
const GAUGE = 0.838; // half
const BASE = 1.448; // half wheelbase

/** a wheel on the left rail: tread, flange inside, dished web and hub; the axle runs to the middle */
function wheel(S, x, fine) {
  const n = fine === 2 ? 16 : fine ? 14 : 8;
  const at = [x, 0, WHEEL];
  const d = [0, 1, 0];
  if (fine < 2) {
    S.use(RIM);
    S.tube([x, GAUGE - 0.06, WHEEL], [x, GAUGE + 0.07, WHEEL], WHEEL, n, fine ? 2 : 1);
    return;
  }
  S.use(TREAD);
  S.lathe(
    at,
    d,
    [
      [GAUGE - 0.06, WHEEL + 0.028],
      [GAUGE - 0.028, WHEEL + 0.012],
      [GAUGE + 0.066, WHEEL - 0.004],
    ],
    n,
  );
  S.use(RIM);
  S.lathe(
    at,
    d,
    [
      [GAUGE + 0.066, WHEEL - 0.004],
      [GAUGE + 0.066, WHEEL - 0.07],
      [GAUGE + 0.012, 0.2],
      [GAUGE + 0.05, 0.13],
      [GAUGE + 0.05, 0.085],
    ],
    n,
  );
  S.lathe(
    at,
    d,
    [
      [GAUGE - 0.03, 0.08],
      [GAUGE - 0.06, WHEEL + 0.028],
    ],
    n,
  );
  S.tube([x, 0, WHEEL], [x, GAUGE, WHEEL], 0.085, 10, 0);
}
/** cast axle box with its cover bolts, and the pair of coil springs that stands on it */
function axleBox(S, x) {
  S.use(FRAME);
  S.box(x, 1.09, WHEEL - 0.15, 0.3, 0.24, 0.3, 0.03);
  S.box(x, 1.08, WHEEL - 0.17, 0.72, 0.17, 0.05);
  S.use(BOX);
  S.lathe(
    [x, 1.2, WHEEL],
    [0, 1, 0],
    [
      [0, 0.13],
      [0.035, 0.12],
      [0.05, 0.07],
      [0.062, 0],
    ],
    12,
  );
  S.use(DARK);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.571 + 0.3;
    S.tube([x + Math.cos(a) * 0.105, 1.22, WHEEL + Math.sin(a) * 0.105], [x + Math.cos(a) * 0.105, 1.243, WHEEL + Math.sin(a) * 0.105], 0.014, 5, 1);
  }
  for (const o of [-0.26, 0.26]) {
    S.use(DARK);
    S.spring(x + o, 1.08, WHEEL - 0.12, 0.3, 0.072, 0.024, 3, 6);
  }
}
/** bent side frame as a run of plates */
function sideFrame(S, fine) {
  S.use(FRAME);
  const z = (x) => (Math.abs(x) < 0.62 ? 0.42 : Math.abs(x) > 1.05 ? 0.66 : 0.42 + ((Math.abs(x) - 0.62) / 0.43) * 0.24);
  const xs = [-1.95, -1.05, -0.62, 0.62, 1.05, 1.95];
  const h = 0.2;
  for (let i = 0; i + 1 < xs.length; i++) {
    const [a, b] = [xs[i], xs[i + 1]];
    for (const [y, out] of [
      [1.165, 1],
      [1.0, -1],
    ]) {
      const f = [
        [b, y, z(b)],
        [a, y, z(a)],
        [a, y, z(a) + h],
        [b, y, z(b) + h],
      ];
      S.poly(out > 0 ? f : f.reverse(), [0, out, 0]);
    }
    S.poly([
      [a, 1.0, z(a) + h],
      [b, 1.0, z(b) + h],
      [b, 1.165, z(b) + h],
      [a, 1.165, z(a) + h],
    ]);
    S.poly([
      [a, 1.0, z(a)],
      [a, 1.165, z(a)],
      [b, 1.165, z(b)],
      [b, 1.0, z(b)],
    ]);
  }
  for (const s of [-1, 1]) S.box(s * 1.955, 1.08, 0.66, 0.02, 0.165, h);
  if (fine < 2) return;
  S.box(0, 1.17, 0.46, 1.1, 0.012, 0.03);
  for (const s of [-1, 1]) S.box(s * 1.78, 1.17, 0.7, 0.2, 0.02, 0.1, 0.005);
}
/** brake block on its hanger, cylinder and rods */
function brakes(S) {
  for (const x of [-BASE, BASE])
    for (const o of [-1, 1]) {
      const c = x + o * (WHEEL + 0.045);
      S.use(DARK);
      S.box(c, GAUGE + 0.01, WHEEL - 0.16, 0.07, 0.09, 0.3);
      S.bar([c + o * 0.05, GAUGE + 0.01, WHEEL], [c + o * 0.03, GAUGE + 0.06, 0.86], 0.03, 0.014);
    }
  S.use(BOX);
  S.tube([-0.3, 1.25, 0.76], [0.06, 1.25, 0.76], 0.085, 9);
  S.use(FRAME);
  S.tube([0.06, 1.25, 0.76], [0.5, 1.24, 0.74], 0.018, 6);
  S.bar([0.5, 1.24, 0.86], [0.5, 1.24, 0.5], 0.035, 0.015);
  S.bar([-0.86, 0.98, 0.4], [0.86, 0.98, 0.4], 0.025);
}
/** one bogie, its middle at x */
export function bogie(ctx, x, motored) {
  const { S, fine } = ctx;
  S.at(x, 0, 0, 1, 1, () => {
    S.both(() => {
      for (const a of [-BASE, BASE]) wheel(S, a, fine);
      if (!fine) {
        S.use(FRAME);
        S.box(0, 1.08, 0.5, 3.7, 0.16, 0.28);
        return;
      }
      sideFrame(S, fine);
      if (fine < 2) return;
      for (const a of [-BASE, BASE]) axleBox(S, a);
      brakes(S);
      // air spring, damper and safety strap of the bolster
      S.use(pen('#1b1a19', 0.85, 0, KIND.frame));
      S.lathe(
        [0, 1.05, 0.64],
        [0, 0, 1],
        [
          [0, 0.2],
          [0.03, 0.26],
          [0.09, 0.275],
          [0.15, 0.255],
          [0.18, 0.2],
        ],
        18,
      );
      S.use(BOX);
      S.tube([0.38, 1.2, 0.5], [0.52, 1.24, 0.94], 0.034, 8);
      S.tube([0.38, 1.2, 0.5], [0.45, 1.22, 0.72], 0.046, 8);
    });
    if (!fine) return;
    S.use(FRAME);
    S.box(0, 0, 0.5, 0.56, 2.0, 0.22);
    S.box(0, 0, 0.72, 0.5, 2.5, 0.12);
    for (const s of [-1, 1]) S.box(s * 1.9, 0, 0.66, 0.1, 2.1, 0.14);
    if (fine < 2) return;
    S.use(DARK);
    if (motored)
      for (const s of [-1, 1]) {
        S.tube([s * 0.86, -0.45, 0.52], [s * 0.86, 0.42, 0.52], 0.29, 14);
        S.box(s * BASE, 0.52, 0.26, 0.6, 0.16, 0.5);
      }
    else for (const s of [-1, 1]) S.tube([s * BASE, -0.35, WHEEL], [s * BASE, 0.35, WHEEL], 0.1, 10, 0);
  });
}
/** equipment case with a louvred or bolted door */
function crate(S, x, y, l, w, h, { louvres = false, q = BOX } = {}) {
  const z = 0.98 - h;
  S.use(q);
  S.box(x, y, z, l, w, h, 0.025);
  const s = Math.sign(y) || 1;
  const f = y + (s * w) / 2;
  const n = Math.max(1, Math.round(l / 0.75));
  for (let k = 0; k < n; k++) {
    const c = x - l / 2 + (l * (k + 0.5)) / n;
    S.use(q);
    S.box(c, f + s * 0.008, z + 0.05, l / n - 0.07, 0.016, h - 0.1);
    S.use(DARK);
    if (louvres) for (let j = 0; j < 5; j++) S.box(c, f + s * 0.018, z + 0.1 + (j * (h - 0.2)) / 5, l / n - 0.18, 0.012, 0.028);
    else for (const o of [-1, 1]) S.box(c + o * (l / n / 2 - 0.09), f + s * 0.02, z + h * 0.45, 0.03, 0.02, 0.07);
  }
}
function tank(S, x, y, l, r, col = BOX) {
  S.use(col);
  const z = 0.93 - r;
  S.lathe(
    [x - l / 2, y, z],
    [1, 0, 0],
    [
      [-r * 0.35, 0],
      [-r * 0.24, r * 0.6],
      [0, r],
      [l, r],
      [l + r * 0.24, r * 0.6],
      [l + r * 0.35, 0],
    ],
    12,
  );
  S.use(DARK);
  for (const o of [-0.3, 0.3])
    S.lathe(
      [x + o * l - 0.02, y, z],
      [1, 0, 0],
      [
        [0, r + 0.008],
        [0.04, r + 0.008],
      ],
      18,
    );
}
/** girders, equipment and pipes between the bogies; x0 and x1 are the ends of the body */
export function underframe(ctx, x0, x1) {
  const { S, W, r, part, fine, H } = ctx;
  const motor = part === 'motor';
  S.use(DARK);
  const half = W / 2 - 0.1;
  S.poly([
    [x0, half, 1.0],
    [x1, half, 1.0],
    [x1, -half, 1.0],
    [x0, -half, 1.0],
  ]);
  S.use(FRAME);
  for (const s of [-1, 1]) S.box((x0 + x1) / 2, s * (W / 2 - 0.14), 0.84, x1 - x0, 0.09, 0.2);
  if (!fine) {
    S.box(0, 0, 0.42, H * 0.42, 2.5, 0.5);
    return;
  }
  if (fine < 2) {
    S.use(BOX);
    for (const s of [-1, 1]) {
      S.box(-2.6, s * 1.08, 0.36, 2.6, 0.62, 0.62);
      S.box(1.6, s * 1.08, 0.42, 3.2, 0.62, 0.56);
    }
    return;
  }
  for (const s of [-1, 1]) S.box((x0 + x1) / 2, s * 0.42, 0.78, x1 - x0, 0.08, 0.22);
  for (let x = x0 + 0.6; x < x1; x += 1.45) S.box(x, 0, 0.86, 0.08, W - 0.3, 0.12);
  const grey = dust(r.kind === 'loco' ? '#3b3a38' : '#6a6962');
  if (motor && !r.flat) {
    // transformer amidships, with its radiators
    S.use(grey);
    S.box(-0.4, 0, 0.26, 2.5, 2.5, 0.62, 0.06);
    S.use(DARK);
    for (const s of [-1, 1]) for (let k = 0; k < 16; k++) S.box(-1.5 + k * 0.145, s * 1.29, 0.32, 0.035, 0.09, 0.48);
    for (const s of [-1, 1]) {
      crate(S, 2.55, s * 1.2, 2.5, 0.6, 0.62, { louvres: true, q: grey });
      crate(S, -3.0, s * 1.2, 1.7, 0.6, 0.56, { louvres: s > 0, q: grey });
    }
  } else {
    crate(S, 1.9, 1.2, 2.6, 0.55, 0.55, { q: grey, louvres: true });
    crate(S, -1.3, 1.24, 1.6, 0.5, 0.46, { q: grey });
    crate(S, 2.7, -1.2, 1.5, 0.55, 0.5, { q: grey });
    tank(S, -3.1, 1.12, 1.25, 0.2);
    tank(S, -1.7, -1.1, 1.5, 0.2);
    tank(S, 0.4, -1.1, 1.3, 0.2);
    tank(S, -3.4, -1.12, 0.9, 0.15, dust('#7a3127'));
    S.use(grey);
    S.tube([-0.2, 0.5, 0.62], [-0.2, 1.36, 0.62], 0.19, 14);
  }
  // brake pipe and cable troughs along both sides
  for (const s of [-1, 1]) {
    S.use(dust('#5d3a2d', 0.6, 0.3));
    S.pipe(
      [
        [x0 + 0.3, s * 1.5, 0.78],
        [-4.9, s * 1.5, 0.78],
        [-4.6, s * 1.55, 0.74],
        [4.6, s * 1.55, 0.74],
        [4.9, s * 1.5, 0.78],
        [x1 - 0.3, s * 1.5, 0.78],
      ],
      0.02,
      6,
      false,
    );
    S.use(FRAME);
    S.box(0, s * 1.6, 0.8, 9.4, 0.05, 0.09);
  }
}
