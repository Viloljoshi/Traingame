// The body as geometry: every limb is modelled along its own bone and put in place by the shader (shader.js).
// All clothes and things that anybody may wear are in the one figure; the shader folds away what a person does not have.
import * as THREE from 'three';

export const BONE = { torso: 0, head: 1, upper: 2, fore: 3, thigh: 4, shin: 5, foot: 6, skirt: 7, held: 8 };
export const PART = {
  top: 0,
  sleeve: 1,
  fore: 2,
  hand: 3,
  leg: 4,
  shin: 5,
  foot: 6,
  head: 7,
  hair: 8,
  bun: 9,
  tail: 10,
  cap: 11,
  skirt: 12,
  drape: 13,
  pack: 14,
  sling: 15,
  bag: 16,
  phone: 17,
  neck: 18,
  strap: 19,
};
/** bones that are measured downwards from their joint: their facets have to be turned round */
const DOWN = new Set([BONE.upper, BONE.fore, BONE.thigh, BONE.shin, BONE.skirt]);

class Figure {
  constructor() {
    this.p = [];
    this.n = [];
    this.b = [];
    this.c = [];
    this.i = [];
  }
  vert(p, n, bone, part, side, u, v) {
    this.p.push(...p);
    this.n.push(...n);
    this.b.push(bone, part, side);
    this.c.push(u, v);
    return this.p.length / 3 - 1;
  }
  /**
   * A tube of rings [along, radius ahead, radius sideways, middle ahead, middle sideways] with rounded normals.
   * @param {number} seg corners of a ring, @param {{from?: number, to?: number, open?: boolean, tilt?: number}} o arc of the ring that is there, whether the ends stay open, rise towards the front
   */
  tube(bone, part, side, rings, seg, { from = 0, to = Math.PI * 2, open = false, tilt = 0 } = {}) {
    const flip = DOWN.has(bone);
    const full = to - from > 6.28;
    const base = this.p.length / 3;
    rings.forEach(([z, rx, ry, cx = 0, cy = 0], j) => {
      const [a, b] = [rings[Math.max(0, j - 1)], rings[Math.min(rings.length - 1, j + 1)]];
      const slope = (a[1] + a[2] - b[1] - b[2]) / 2 / (Math.abs(b[0] - a[0]) || 1);
      for (let i = 0; i <= seg; i++) {
        const an = from + ((to - from) * i) / seg;
        const [c, s] = [Math.cos(an), Math.sin(an)];
        const nz = Math.max(-2, Math.min(2, slope)) * (b[0] >= a[0] ? 1 : -1);
        const m = Math.hypot(c * ry, s * rx, nz * Math.min(rx, ry)) || 1;
        this.vert([cx + c * rx, cy + s * ry, z + tilt * c * rx], [(c * ry) / m, (s * rx) / m, (nz * Math.min(rx, ry)) / m], bone, part, side, (an / Math.PI) * 0.5, z);
      }
    });
    const w = seg + 1;
    const up = rings.at(-1)[0] > rings[0][0] !== flip;
    for (let j = 0; j + 1 < rings.length; j++)
      for (let i = 0; i < seg; i++) {
        const [q, r, s, t] = [base + j * w + i, base + j * w + i + 1, base + (j + 1) * w + i + 1, base + (j + 1) * w + i];
        if (up) this.i.push(q, r, s, q, s, t);
        else this.i.push(q, s, r, q, t, s);
      }
    if (open || !full) return;
    for (const [j, top] of [
      [0, false],
      [rings.length - 1, true],
    ]) {
      const [z, rx, , cx = 0, cy = 0] = rings[j];
      if (rx < 0.012) continue;
      const m = this.vert([cx, cy, z], [0, 0, top === rings.at(-1)[0] > rings[0][0] ? 1 : -1], bone, part, side, 0, z);
      for (let i = 0; i < seg; i++) {
        const [a, b] = [base + j * w + i, base + j * w + i + 1];
        if (top === up) this.i.push(m, a, b);
        else this.i.push(m, b, a);
      }
    }
  }
  /** a block between two corners */
  box(bone, part, side, [x0, y0, z0], [x1, y1, z1]) {
    const flip = DOWN.has(bone);
    const c = (k) => [k & 1 ? x1 : x0, k & 2 ? y1 : y0, k & 4 ? z1 : z0];
    const F = [
      [0, 4, 6, 2, [-1, 0, 0]],
      [1, 3, 7, 5, [1, 0, 0]],
      [0, 1, 5, 4, [0, -1, 0]],
      [2, 6, 7, 3, [0, 1, 0]],
      [0, 2, 3, 1, [0, 0, -1]],
      [4, 5, 7, 6, [0, 0, 1]],
    ];
    for (const [a, b, d, e, n] of F) {
      const k = [a, b, d, e].map((q) => this.vert(c(q), n, bone, part, side, 0, c(q)[2]));
      if (flip) k.reverse();
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
  }
  /** a band of cloth along points [x, y, z, half width along y or x], seen from both sides */
  band(bone, part, pts, across) {
    const base = this.p.length / 3;
    pts.forEach(([x, y, z, w, nx, ny, nz], j) => {
      const v = j / (pts.length - 1);
      this.vert([x - across[0] * w, y - across[1] * w, z - across[2] * w], [nx, ny, nz], bone, part, 0, 0, v);
      this.vert([x + across[0] * w, y + across[1] * w, z + across[2] * w], [nx, ny, nz], bone, part, 0, 1, v);
    });
    for (let j = 0; j + 1 < pts.length; j++) {
      const q = base + j * 2;
      this.i.push(q, q + 1, q + 3, q, q + 3, q + 2);
    }
  }
  geometry() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('bone', new THREE.Float32BufferAttribute(this.b, 3));
    g.setAttribute('cloth', new THREE.Float32BufferAttribute(this.c, 2));
    g.setIndex(this.i);
    return g;
  }
}
/** how finely each distance is modelled: corners of the trunk, of the limbs, of the head */
const DETAIL = [
  { trunk: 12, limb: 8, head: 14, skirt: 14 },
  { trunk: 8, limb: 5, head: 7, skirt: 8 },
  { trunk: 5, limb: 3, head: 5, skirt: 5 },
];
const every = (list, lod) => (lod === 0 ? list : list.filter((_, i) => i === 0 || i === list.length - 1 || i % (lod + 1) === 0));

function trunk(f, d, lod) {
  const rings = [
    [0.86, 0.075, 0.12, 0.0],
    [0.92, 0.108, 0.158, -0.005],
    [1.0, 0.108, 0.15, 0.0],
    [1.09, 0.105, 0.143, 0.004],
    [1.2, 0.114, 0.157, 0.005],
    [1.3, 0.11, 0.17, 0.0],
    [1.375, 0.09, 0.162, -0.006],
    [1.425, 0.068, 0.112, -0.01],
    [1.455, 0.05, 0.058, -0.008],
  ];
  f.tube(BONE.torso, PART.top, 0, lod === 2 ? [rings[0], rings[1], rings[4], rings[6], rings[8]] : rings, d.trunk);
  f.tube(
    BONE.torso,
    PART.neck,
    0,
    [
      [1.41, 0.05, 0.052, -0.004],
      [1.53, 0.046, 0.046, 0.008],
    ],
    d.limb,
    { open: true },
  );
}
function head(f, d, lod) {
  const skull = [
    [-0.012, 0.03, 0.03, 0.04],
    [0.0, 0.052, 0.042, 0.03],
    [0.03, 0.074, 0.058, 0.018],
    [0.075, 0.087, 0.068, 0.012],
    [0.115, 0.093, 0.073, 0.006],
    [0.16, 0.091, 0.072, 0.002],
    [0.2, 0.072, 0.058, -0.002],
    [0.222, 0.036, 0.03, -0.004],
  ];
  f.tube(BONE.head, PART.head, 0, every(skull, lod), d.head);
  if (lod < 2)
    f.tube(
      BONE.head,
      PART.head,
      0,
      [
        [0.064, 0.02, 0.017, 0.096],
        [0.078, 0.021, 0.013, 0.096],
        [0.115, 0.008, 0.008, 0.094],
      ],
      4,
    );
  if (!lod)
    for (const s of [1, -1])
      f.tube(
        BONE.head,
        PART.head,
        s,
        [
          [0.068, 0.012, 0.008, 0.0, s * 0.072],
          [0.095, 0.02, 0.012, -0.002, s * 0.076],
          [0.118, 0.014, 0.008, -0.004, s * 0.075],
        ],
        5,
      );
  hair(f, d, lod);
}
function hair(f, d, lod) {
  // the back and sides come down to the neck, the front stops at the hair line
  const back = [
    [0.05, 0.05, 0.056, -0.045],
    [0.09, 0.078, 0.076, -0.022],
    [0.13, 0.092, 0.08, -0.012],
  ];
  const crown = [
    [0.13, 0.092, 0.08, -0.012],
    [0.165, 0.101, 0.081, -0.004],
    [0.205, 0.084, 0.068, -0.005],
    [0.236, 0.042, 0.036, -0.008],
  ];
  f.tube(BONE.head, PART.hair, 0, back, Math.max(4, d.head - 4), { from: 1.35, to: 4.93 });
  f.tube(BONE.head, PART.hair, 0, lod === 2 ? [crown[1], crown[3]] : crown, d.head, { tilt: 0.3 });
  if (lod === 2) return;
  f.tube(
    BONE.head,
    PART.bun,
    0,
    [
      [0.055, 0.015, 0.015, -0.12],
      [0.08, 0.042, 0.045, -0.125],
      [0.12, 0.042, 0.045, -0.12],
      [0.145, 0.012, 0.012, -0.105],
    ],
    d.limb,
  );
  f.tube(
    BONE.head,
    PART.tail,
    0,
    [
      [0.12, 0.03, 0.05, -0.085],
      [0.03, 0.03, 0.052, -0.09],
      [-0.08, 0.024, 0.045, -0.115],
      [-0.2, 0.018, 0.034, -0.13],
      [-0.29, 0.007, 0.012, -0.132],
    ],
    d.limb,
  );
  f.tube(
    BONE.head,
    PART.cap,
    0,
    [
      [0.142, 0.103, 0.084, -0.004],
      [0.232, 0.092, 0.05, -0.006],
      [0.24, 0.07, 0.02, -0.006],
    ],
    d.head,
  );
}
function arms(f, d, lod) {
  for (const s of [1, -1]) {
    const upper = [
      [-0.036, 0.012, 0.012],
      [-0.024, 0.036, 0.036],
      [0.03, 0.046, 0.045],
      [0.12, 0.047, 0.044],
      [0.2, 0.046, 0.042],
      [0.29, 0.04, 0.038],
    ];
    f.tube(BONE.upper, PART.sleeve, s, lod ? [upper[1], upper[3], upper[5]] : upper, d.limb);
    const fore = [
      [-0.03, 0.026, 0.026],
      [0.0, 0.037, 0.036],
      [0.07, 0.038, 0.035],
      [0.17, 0.029, 0.028],
      [0.262, 0.024, 0.021],
    ];
    f.tube(BONE.fore, PART.fore, s, lod ? [fore[1], fore[4]] : fore, d.limb);
    if (lod === 2) continue;
    // a loosely closed hand: palm, bent fingers and a thumb
    f.tube(
      BONE.fore,
      PART.hand,
      s,
      [
        [0.25, 0.022, 0.017],
        [0.29, 0.038, 0.018],
        [0.335, 0.041, 0.021, 0.0, -s * 0.004],
        [0.375, 0.034, 0.019, 0.004, -s * 0.014],
        [0.392, 0.018, 0.012, 0.006, -s * 0.022],
      ],
      lod ? 4 : 6,
    );
    if (!lod)
      f.tube(
        BONE.fore,
        PART.hand,
        s,
        [
          [0.275, 0.012, 0.012, 0.03, -s * 0.008],
          [0.33, 0.011, 0.011, 0.047, -s * 0.024],
          [0.35, 0.006, 0.006, 0.047, -s * 0.03],
        ],
        4,
      );
  }
}
function legs(f, d, lod) {
  for (const s of [1, -1]) {
    const thigh = [
      [-0.05, 0.05, 0.05],
      [0.0, 0.09, 0.078],
      [0.12, 0.088, 0.077],
      [0.28, 0.07, 0.064],
      [0.42, 0.058, 0.054],
      [0.445, 0.03, 0.03],
    ];
    const shin = [
      [-0.035, 0.035, 0.035],
      [0.0, 0.058, 0.053],
      [0.11, 0.06, 0.053, -0.008],
      [0.26, 0.05, 0.046, -0.004],
      [0.385, 0.047, 0.044, 0.002],
      [0.42, 0.05, 0.045, 0.006],
    ];
    f.tube(BONE.thigh, PART.leg, s, lod ? [thigh[1], thigh[4]] : thigh, d.limb);
    f.tube(BONE.shin, PART.shin, s, lod ? [shin[1], shin[2], shin[5]].slice(lod === 2 ? 1 : 0) : shin, d.limb);
    // shoe: sole flat on the ground, higher at the ankle than at the toes
    const [h, w] = [-0.085, 0.042];
    if (lod) f.box(BONE.foot, PART.foot, s, [-0.065, -w, h], [0.165, w, -0.02]);
    else {
      f.box(BONE.foot, PART.foot, s, [-0.068, -w, h], [0.17, w, h + 0.022]);
      f.tube(
        BONE.foot,
        PART.foot,
        s,
        [
          [h + 0.02, 0.115, 0.043, 0.05],
          [h + 0.05, 0.1, 0.04, 0.036],
          [h + 0.075, 0.06, 0.037, 0.0],
          [0.02, 0.045, 0.038, -0.005],
        ],
        8,
      );
    }
  }
}
/** tube from the waist down whose height is a share of the legs' length: shirt tail, kurta, skirt or sari, as long as the wearer's */
function skirt(f, d, lod) {
  const n = [6, 4, 2][lod];
  const rings = Array.from({ length: n + 1 }, (_, i) => [i / n, 1, 1]);
  f.tube(BONE.skirt, PART.skirt, 0, rings, d.skirt, { open: true });
}
function things(f, d, lod) {
  // the free end of a sari or a dupatta: up across the chest, over the left shoulder and down the back
  f.band(
    BONE.torso,
    PART.drape,
    [
      [0.1, -0.125, 0.98, 0.05, 1, -0.4, 0],
      [0.125, -0.05, 1.12, 0.07, 1, 0, 0],
      [0.132, 0.03, 1.26, 0.07, 1, 0.1, 0.1],
      [0.085, 0.108, 1.4, 0.06, 0.6, 0.2, 0.8],
      [-0.03, 0.125, 1.44, 0.06, -0.2, 0.2, 1],
      [-0.118, 0.11, 1.35, 0.065, -1, 0, 0.2],
      [-0.13, 0.1, 1.1, 0.085, -1, 0, 0],
      [-0.145, 0.095, 0.86, 0.1, -1, 0, 0],
      [-0.15, 0.09, 0.66, 0.105, -1, 0, 0],
    ],
    [0.0, 0.94, 0.34],
  );
  const pack = [
    [0.95, 0.03, 0.12, -0.175],
    [0.97, 0.072, 0.15, -0.185],
    [1.12, 0.085, 0.155, -0.195],
    [1.3, 0.068, 0.145, -0.18],
    [1.38, 0.03, 0.1, -0.15],
  ];
  f.tube(BONE.torso, PART.pack, 0, lod === 2 ? [pack[1], pack[4]] : pack, d.trunk);
  if (lod === 2) return;
  for (const s of [1, -1])
    f.band(
      BONE.torso,
      PART.strap,
      [
        [-0.1, s * 0.105, 1.36, 0.02, -1, 0, 0.3],
        [-0.02, s * 0.112, 1.447, 0.02, 0, 0, 1],
        [0.085, s * 0.112, 1.385, 0.02, 1, 0, 0.5],
        [0.128, s * 0.118, 1.22, 0.02, 1, 0, 0],
        [0.1, s * 0.148, 1.06, 0.02, 0.8, s * 0.5, 0],
      ],
      [0, 1, 0],
    );
  f.box(BONE.torso, PART.sling, 0, [-0.15, -0.265, 0.78], [0.13, -0.175, 1.0]);
  f.box(BONE.held, PART.bag, 0, [-0.12, -0.055, -0.36], [0.12, 0.055, -0.11]);
  f.box(BONE.held, PART.bag, 0, [-0.055, -0.008, -0.12], [0.055, 0.008, 0.0]);
  if (!lod) f.box(BONE.held, PART.phone, 0, [0.02, -0.036, -0.045], [0.03, 0.036, 0.1]);
}
/** @param {0|1|2} lod 0 beside the camera, 1 across the platform, 2 far away */
export function figure(lod) {
  const f = new Figure();
  const d = DETAIL[lod];
  trunk(f, d, lod);
  head(f, d, lod);
  arms(f, d, lod);
  legs(f, d, lod);
  skirt(f, d, lod);
  things(f, d, lod);
  return f.geometry();
}
