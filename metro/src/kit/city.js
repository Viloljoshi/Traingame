// The laid-out city: hutments, chawls, housing societies, shop rows, towers, sheds and railway walls.
// One detailed template per type, instanced per tile. Local axes: x along the street, z across, y up; every template fills a unit box.
import * as THREE from 'three';

const T = { HUT: 0, HUT2: 1, CHAWL: 2, SOCIETY: 3, SHOP: 4, TOWER: 5, SHED: 6, WALL: 7 };
/** surface kinds understood by the facade shader */
export const K = { PLAIN: -1, FLAT: 0, HUT: 1, SHED: 2, TOWER: 3, CHAWL: 4, SHOP: 5, BAY: 6, SHEET: 7, WALL: 8, JAALI: 9 };
/** the paints one sees most here, weathered: whites and creams first */
export const WALLS = [
  '#e4dfd0',
  '#ddd2ba',
  '#e7dcc0',
  '#d6cdbd',
  '#e6d0a6',
  '#d9b98f',
  '#d8c3b4',
  '#cfd3cd',
  '#c3cfd2',
  '#e0c0a2',
  '#c9d0b8',
  '#d2a582',
  '#e3c886',
  '#c8b8a4',
  '#bfc4c6',
  '#dcb7a6',
];
const TRIM = ['#8c3f2c', '#f4ecd8', '#b5522f', '#5c7d86', '#f7efe0', '#7a4a34', '#d07a3a', '#47685a', '#9c2f34', '#ece2cc'];
const HUTS = ['#3f8fb0', '#58a79a', '#d5795f', '#e2b64f', '#8fb37a', '#c96d86', '#b9b2a2', '#7fa9c9', '#cfc3a4', '#a5a19a', '#6fa8a0', '#d9a07a'];
const TARPS = ['#2a6fae', '#8d9294', '#7e5340', '#a2a6a6', '#96634a', '#3b80b8', '#77797a', '#6b5a50', '#b0aca2', '#40708c'];
const CHAWLS = ['#d9b77c', '#c98d63', '#bfcab0', '#e0c79b', '#a8bcc0', '#d7a487', '#cdbf9a', '#b7785a'];
const TOWERS = ['#ece7db', '#e3d2bb', '#d5dbdc', '#ecdcc0', '#cfd6d2', '#e6cbb6'];
const TTRIM = ['#a5563a', '#7b8d98', '#c98a4a', '#8d6f5c', '#6c8a8c', '#b1443a'];
const SHEDS = ['#9aa19f', '#b4aa94', '#8fa2ab', '#a98e78'],
  WALLC = ['#c9b18a', '#b9b2a4', '#d2a77f', '#a9b7ad', '#cfc4ab', '#b98a68'];

class Tpl {
  constructor() {
    this.p = [];
    this.n = [];
    this.k = [];
    this.s = [];
    this.i = [];
  }
  quad(a, b, c, d, along, kind, sec, shade = 1) {
    const u = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),
      v = new THREE.Vector3(...c).sub(new THREE.Vector3(...a)),
      n = u.cross(v).normalize(),
      o = this.p.length / 3;
    for (const q of [a, b, c, d]) {
      this.p.push(...q);
      this.n.push(n.x, n.y, n.z);
      this.k.push(along[0], along[1], 0, kind);
      this.s.push(sec, shade);
    }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** box; `kind` for the four sides, `top` for the lid */
  box(x0, x1, y0, y1, z0, z1, kind, sec = 0, top = K.PLAIN, topSec = 0, shade = 1) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [1, 0], kind, sec, shade);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [1, 0], kind, sec, shade);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [0, 1], kind, sec, shade);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [0, 1], kind, sec, shade);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [1, 0], top, topSec, top === K.PLAIN ? 0.62 : 1);
    return this;
  }
  /** pitched sheet roof, ridge along x, with an overhang */
  gable(x0, x1, y0, y1, z0, z1, sec = 1) {
    const m = (z0 + z1) / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, m], [x0, y1, m], [1, 0], K.SHEET, sec);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, m], [x1, y1, m], [1, 0], K.SHEET, sec);
    for (const [x, a, b] of [
      [x1, z1, z0],
      [x0, z0, z1],
    ])
      this.quad([x, y0, a], [x, y0, b], [x, y1, m], [x, y1, m], [0, 1], K.PLAIN, 0, 0.8);
    return this;
  }
  slope(x0, x1, y0, y1, z0, z1, sec = 1) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z0], [x0, y1, z0], [1, 0], K.SHEET, sec);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(),
      f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    f('position', this.p, 3);
    f('normal', this.n, 3);
    f('wall', this.k, 4);
    f('sec', this.s, 2);
    f(
      'color',
      this.p.map(() => 1),
      3,
    );
    g.setIndex(this.i);
    return g;
  } // the shared material multiplies by vertex colour, so it is white here
}
const templates = {
  [T.HUT]: (t) => t.box(-0.5, 0.5, 0, 0.9, -0.5, 0.5, K.HUT).slope(-0.55, 0.55, 0.86, 1.06, -0.55, 0.56),
  [T.HUT2]: (t) =>
    t
      .box(-0.5, 0.5, 0, 0.47, -0.5, 0.5, K.HUT)
      .box(-0.52, 0.52, 0.47, 0.5, -0.56, 0.58, K.PLAIN, 0, K.PLAIN, 0, 0.75)
      .box(-0.5, 0.5, 0.5, 0.92, -0.5, 0.52, K.HUT, 0.45)
      .gable(-0.56, 0.56, 0.9, 1.07, -0.58, 0.6),
  [T.CHAWL]: (t) => {
    t.box(-0.5, 0.5, 0, 0.93, -0.4, 0.4, K.CHAWL).box(-0.06, 0.06, 0, 1.0, 0.38, 0.5, K.JAALI, 1).gable(-0.53, 0.53, 0.92, 1.1, -0.52, 0.52);
    for (const z of [-0.5, 0.42]) t.box(-0.5, 0.5, 0.9, 0.93, z, z + 0.08, K.PLAIN, 0.6);
    return t;
  },
  [T.SOCIETY]: (t) => {
    t.box(-0.5, 0.5, 0, 0.95, -0.42, 0.42, K.FLAT);
    for (const s of [-1, 1])
      for (const x of [-0.36, -0.12, 0.2, 0.4]) {
        const z = s * 0.46;
        t.box(x - 0.075, x + 0.075, 0.12, 0.93, Math.min(z - 0.04, z + 0.04), Math.max(z - 0.04, z + 0.04), K.BAY, x === -0.12 ? 1 : 0.35);
      }
    for (const z of [-0.44, 0.42]) t.box(-0.505, 0.505, 0.95, 1.0, z, z + 0.02, K.PLAIN, 1);
    for (const x of [-0.505, 0.485]) t.box(x, x + 0.02, 0.95, 1.0, -0.44, 0.44, K.PLAIN, 1);
    t.box(-0.02, 0.07, 0, 1.1, 0.4, 0.47, K.JAALI, 1);
    t.box(-0.06, 0.12, 0.95, 1.12, -0.1, 0.2, K.PLAIN, 0.2);
    t.box(0.2, 0.32, 0.98, 1.13, -0.16, 0.06, K.PLAIN, 0, K.PLAIN, 0, 0.32);
    t.box(-0.36, -0.28, 0.97, 1.09, 0.05, 0.16, K.PLAIN, 0, K.PLAIN, 0, 0.25);
    return t;
  },
  [T.SHOP]: (t) => {
    t.box(-0.5, 0.5, 0, 0.94, -0.45, 0.45, K.SHOP);
    for (const s of [-1, 1]) t.box(-0.4, 0.4, 0.4, 0.92, Math.min(s * 0.45, s * 0.5), Math.max(s * 0.45, s * 0.5), K.BAY, 0.7);
    return t
      .box(-0.5, 0.5, 0.94, 1.0, 0.42, 0.45, K.PLAIN, 1)
      .box(-0.5, 0.5, 0.94, 1.0, -0.45, -0.42, K.PLAIN, 1)
      .box(-0.3, 0.05, 0.94, 1.12, -0.2, 0.15, K.PLAIN, 0.2, K.SHEET, 1);
  },
  [T.TOWER]: (t) => {
    t.box(-0.5, 0.5, 0, 0.09, -0.5, 0.5, K.JAALI, 0.6);
    t.box(-0.42, 0.42, 0.09, 0.97, -0.36, 0.36, K.TOWER);
    for (const x of [-0.33, 0.33]) t.box(x - 0.13, x + 0.13, 0.09, 0.95, -0.47, 0.47, K.TOWER, 0.12);
    for (const s of [-1, 1]) {
      t.box(-0.09, 0.09, 0.09, 1.0, Math.min(s * 0.34, s * 0.42), Math.max(s * 0.34, s * 0.42), K.JAALI, 1);
      for (const x of [-0.42, 0.42]) t.box(x - 0.05, x + 0.05, 0.1, 0.95, s * 0.3 - 0.09, s * 0.3 + 0.09, K.BAY, 0.5);
    }
    return t.box(-0.2, 0.2, 0.97, 1.03, -0.2, 0.2, K.PLAIN, 1).box(-0.4, -0.26, 0.95, 0.985, -0.1, 0.1, K.PLAIN, 0.4);
  },
  [T.SHED]: (t) => t.box(-0.5, 0.5, 0, 0.8, -0.5, 0.5, K.SHED).gable(-0.52, 0.02, 0.8, 1.02, -0.53, 0.53, 1).gable(0.0, 0.52, 0.8, 1.02, -0.53, 0.53, 1),
  [T.WALL]: (t) => {
    t.box(-0.5, 0.5, 0, 0.94, -0.35, 0.35, K.WALL);
    t.box(-0.5, 0.5, 0.94, 1, -0.5, 0.5, K.PLAIN, 0.4);
    for (let i = 0; i < 5; i++) t.box(-0.5 + i * 0.25 - 0.01, -0.49 + i * 0.25, 0, 0.98, -0.5, 0.5, K.PLAIN, 0, K.PLAIN, 0, 0.85);
    return t;
  },
};
/** what each type becomes beyond a few hundred metres: the same outline and facade, none of the fittings */
const distant = {
  [T.HUT2]: (t) => t.box(-0.5, 0.5, 0, 0.92, -0.5, 0.5, K.HUT).gable(-0.56, 0.56, 0.9, 1.07, -0.58, 0.6),
  [T.CHAWL]: (t) => t.box(-0.5, 0.5, 0, 0.93, -0.45, 0.45, K.CHAWL).gable(-0.53, 0.53, 0.92, 1.1, -0.52, 0.52),
  [T.SOCIETY]: (t) => t.box(-0.5, 0.5, 0, 0.98, -0.45, 0.45, K.BAY, 0.2).box(-0.06, 0.12, 0.95, 1.12, -0.1, 0.2, K.PLAIN, 0.2),
  [T.SHOP]: (t) => t.box(-0.5, 0.5, 0, 0.97, -0.46, 0.46, K.SHOP),
  [T.TOWER]: (t) => t.box(-0.42, 0.42, 0, 0.97, -0.36, 0.36, K.TOWER).box(-0.46, 0.46, 0.05, 0.95, -0.2, 0.2, K.TOWER, 0.12),
  [T.WALL]: (t) => t.box(-0.5, 0.5, 0, 1, -0.4, 0.4, K.WALL),
};
const PAL = {
  [T.HUT]: [HUTS, TARPS],
  [T.HUT2]: [HUTS, TARPS],
  [T.CHAWL]: [CHAWLS, ['#8a4f35', '#77503c', '#94604a', '#6f655a']],
  [T.SOCIETY]: [WALLS, TRIM],
  [T.SHOP]: [WALLS, TRIM],
  [T.TOWER]: [TOWERS, TTRIM],
  [T.SHED]: [SHEDS, ['#8b9698', '#9c6f55', '#7d8a90', '#a19c92']],
  [T.WALL]: [WALLC, ['#8d8577']],
};
const geo = new Map(),
  template = (k, far = false) => {
    const id = k + (far ? 100 : 0);
    if (!geo.has(id)) geo.set(id, ((far && distant[k]) || templates[k])(new Tpl()).build());
    return geo.get(id);
  };
const CELLS = 3; // a tile is cut into this many blocks each way, so only blocks in view are drawn
const BLOCK = 10000 / CELLS; // in the file's tenths of a metre
const cols = new Map(),
  rgb = (h) => {
    let c = cols.get(h);
    if (!c) cols.set(h, (c = new THREE.Color(h)));
    return c;
  };

const blockOf = (v) => Math.max(0, Math.min(CELLS - 1, Math.floor(v / BLOCK)));
/** building type and block to the buildings in it */
function sortIntoBlocks(f) {
  const by = new Map();
  for (let i = 0; i < f.length; i += 9) {
    const id = f[i] * 100 + blockOf(f[i + 1]) * 10 + blockOf(f[i + 2]);
    if (!by.has(id)) by.set(id, []);
    by.get(id).push(i);
  }
  return by;
}
/** place, colour and seed of every building in one block */
function fillBlock(m, f, k, L, seed, col2) {
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    pos = new THREE.Vector3(),
    sc = new THREE.Vector3(),
    c = new THREE.Color(),
    own = k === T.HUT || k === T.HUT2 || k === T.SHOP, // a society is painted as one; hutments and shops are not
    [A, B] = PAL[k];
  L.forEach((i, j) => {
    const r = f[i + 8],
      h = (f[i + 1] * 7 + f[i + 2] * 13 + r * 31) & 1023,
      s = 0.92 + (h & 15) / 95;
    pos.set(f[i + 1] / 10, f[i + 3] / 10 - 0.35, -f[i + 2] / 10);
    sc.set(f[i + 4] / 10, f[i + 6] / 10 + 0.35, f[i + 5] / 10);
    m.setMatrixAt(j, M.compose(pos, q.setFromAxisAngle(up, f[i + 7] / 100), sc));
    m.setColorAt(j, c.copy(rgb(A[(own ? h : (r / 24) | 0) % A.length])).multiplyScalar(s));
    const e = rgb(B[(own ? h >> 3 : (r / 17) | 0) % B.length]);
    col2.set([e.r, e.g, e.b], j * 3);
    seed[j] = (h % 251) / 251;
  });
}
/**
 * Instanced meshes for one tile; `f` holds nine numbers a building.
 * @returns {{x: number, y: number, near: THREE.InstancedMesh, far: THREE.InstancedMesh}[]} one entry per type and block, centred on x, y
 */
export function cityBlocks(f, X, Y, mat) {
  return [...sortIntoBlocks(f)].map(([id, L]) => {
    const k = Math.floor(id / 100),
      n = L.length,
      iSeed = new THREE.InstancedBufferAttribute(new Float32Array(n), 1),
      iCol2 = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const make = (light) => {
      const g = template(k, light).clone();
      g.setAttribute('iSeed', iSeed);
      g.setAttribute('iCol2', iCol2);
      const m = new THREE.InstancedMesh(g, mat, n);
      m.position.set(X, 0, -Y);
      m.receiveShadow = !light;
      m.castShadow = !light && k !== T.HUT;
      return m;
    };
    const near = make(false),
      far = make(true);
    fillBlock(near, f, k, L, iSeed.array, iCol2.array);
    far.instanceMatrix = near.instanceMatrix;
    far.instanceColor = near.instanceColor;
    near.computeBoundingSphere();
    far.boundingSphere = near.boundingSphere.clone();
    near.visible = false;
    const mid = (v) => ((v + 0.5) * BLOCK) / 10;
    return { x: X + mid(Math.floor(id / 10) % 10), y: Y + mid(id % 10), near, far };
  });
}
/** how built-up a spot is, 0 to 1, on the terrain grid; keeps grass out of the streets */
export function density(d, G, step) {
  const out = new Float32Array(G * G),
    add = (x, y, a) => {
      const i = Math.round(x / step),
        j = Math.round(y / step);
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++) {
          const p = i + u,
            q = j + v;
          if (p >= 0 && q >= 0 && p < G && q < G) out[q * G + p] += a * (u || v ? 0.5 : 1);
        }
    };
  for (let i = 0; i < d.f.length; i += 9) add(d.f[i + 1] / 10, d.f[i + 2] / 10, (d.f[i + 4] * d.f[i + 5]) / 100 / 420);
  for (const b of d.b) add(b[4] / 10, b[5] / 10, 0.45);
  return out.map((v) => Math.min(1, v));
}
