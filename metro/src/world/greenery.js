// Leafy trees round the camera, bushes and flowers at their feet, hedges and grass in the gardens. Farther trees belong to the tiles of the city.
import * as THREE from 'three';
import { nearTrees, kindOf, place, tint, lookFrom, NEAR_TREE } from '../kit/trees.js';

const MOVED = 7; // metres of the camera after which everything is laid out again
const CARDS = { high: 230, low: 90 };
const MOST = { high: 420, low: 160 }; // trees of one kind
const BUSHES = { high: 1500, low: 400 };
const TUFTS = { high: 9000, low: 1500 };
const GRASS = { high: 85, low: 40 }; // metres
const HEDGE = 1.25; // metres between the bushes of a hedge
const TURF = 1.5; // metres between tufts
const FEET = 95; // metres within which something grows round a tree
const FLOWERS = [[2.6, 0.7, 1.2], [2.9, 1.5, 0.4], [2.4, 2.2, 2.2], [1, 1, 0.8], [0.85, 1.05, 0.7], [1.1, 1, 0.6]]; // prettier-ignore
const rnd = (a, b, k = 0) => {
  const v = Math.sin(a * 12.9898 + b * 78.233 + k * 37.7) * 43758.5453;
  return v - Math.floor(v);
};
const within = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2)
    if (P[i + 1] > y !== P[j + 1] > y && x < ((P[j] - P[i]) * (y - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i]) c = !c;
  return c;
};

const SIZE = new THREE.Vector3();
export class Greenery {
  /** @param {THREE.Scene} scene, @param {import('./city.js').City} city, @param {{quality?: string}} o */
  constructor(scene, city, { quality = 'high' } = {}) {
    const q = quality === 'low' ? 'low' : 'high';
    Object.assign(this, { city, grass: GRASS[q], group: new THREE.Group(), count: {} });
    this.sets = Object.fromEntries(
      Object.entries(nearTrees(CARDS[q])).map(([k, parts]) => [
        k,
        parts.map(([g, m]) => this.many(g, m, k === 'bush' ? BUSHES[q] : k === 'tuft' ? TUFTS[q] : MOST[q], k !== 'tuft')),
      ]),
    );
    scene.add(this.group);
    [this.M, this.c] = [new THREE.Matrix4(), new THREE.Color()];
  }
  many(g, m, n, cast) {
    const x = new THREE.InstancedMesh(g, m, n);
    Object.assign(x, { count: 0, frustumCulled: false, castShadow: cast, receiveShadow: true });
    x.setColorAt(0, new THREE.Color(1, 1, 1));
    this.group.add(x);
    return x;
  }
  full(k) {
    return (this.count[k] || 0) >= this.sets[k][0].instanceMatrix.count;
  }
  put(k, M, c) {
    if (this.full(k)) return;
    const n = this.count[k] || 0;
    for (const m of this.sets[k]) {
      m.setMatrixAt(n, M);
      m.setColorAt(n, c);
    }
    this.count[k] = n + 1;
  }
  update(x, y) {
    const size = this.city.live.size;
    if (this.at && Math.hypot(this.at[0] - x, this.at[1] - y) < MOVED && this.at[2] === size) return;
    this.at = [x, y, size];
    this.count = {};
    lookFrom(x, y);
    for (const g of this.city.live.values()) {
      const { X, Y } = g.userData;
      if (x < X - NEAR_TREE || x > X + 1000 + NEAR_TREE || y < Y - NEAR_TREE || y > Y + 1000 + NEAR_TREE) continue;
      this.trees(g.userData, x, y);
      for (const P of g.userData.g) this.garden(P, X, Y, x, y);
    }
    for (const [k, list] of Object.entries(this.sets)) for (const m of list) this.commit(m, this.count[k] || 0);
  }
  trees({ t, X, Y }, x, y) {
    for (let i = 0; i < t.length; i += 5) {
      const [px, py] = [X + t[i] / 10, Y + t[i + 1] / 10];
      const d = Math.hypot(px - x, py - y);
      if (d >= NEAR_TREE) continue;
      const p = place(t, i, this.M);
      p.elements[12] += X;
      p.elements[14] -= Y;
      this.put(kindOf(t, i), p, tint(t, i, this.c));
      if (d < FEET) this.feet(px, py, t[i + 2] / 10);
    }
  }
  /** a few plants at the foot of some trees */
  feet(px, py, z) {
    const r = rnd(px, py);
    if (r > 0.45) return;
    for (let i = 0; i < 3 + r * 6; i++) {
      const [a, d] = [i * 2.4 + r * 9, 0.5 + rnd(px, i) * 0.75];
      if (i % 3 === 0) this.plant('bush', px + Math.cos(a) * d, py + Math.sin(a) * d, z, 0.35 + rnd(py, i) * 0.4, r < 0.12 ? FLOWERS[Math.floor(r * 50)] : [1, 1, 0.8]);
      else this.plant('tuft', px + Math.cos(a) * d, py + Math.sin(a) * d, z, 0.4 + rnd(py, i) * 0.4, [0.9, 1, 0.8]);
    }
  }
  plant(k, x, y, z, s, hue) {
    if (this.full(k)) return;
    this.M.makeRotationY(x * 7 + y).scale(SIZE.set(s, s, s));
    this.M.setPosition(x, z - 0.03, -y);
    this.put(k, this.M, this.c.setRGB(...hue));
  }
  /** a hedge along the outline with a flowering bush here and there, grass inside. @param {number[]} P decimetres in the tile */
  garden(P, X, Y, x, y) {
    const [u, v, R] = [(x - X) * 10, (y - Y) * 10, FEET * 10];
    for (let i = 0; i < P.length; i += 2) {
      const [a, b, c, d] = [P[i], P[i + 1], P[(i + 2) % P.length], P[(i + 3) % P.length]];
      const L = Math.hypot(c - a, d - b) / 10;
      if (L > 400 || Math.min(a, c) > u + R || Math.max(a, c) < u - R || Math.min(b, d) > v + R || Math.max(b, d) < v - R) continue;
      for (let s = 0; s < L; s += HEDGE) {
        const [px, py] = [X + (a + ((c - a) * s) / L) / 10, Y + (b + ((d - b) * s) / L) / 10];
        const r = rnd(px, py);
        if (r > 0.86 || Math.hypot(px - x, py - y) > FEET) continue;
        this.plant('bush', px, py, this.city.height(px, py) + 0.05, 0.7 + r * 0.35, r < 0.1 ? FLOWERS[Math.floor(r * 60)] : [0.95, 1, 0.75]);
      }
    }
    this.turf(P, X, Y, x, y);
  }
  turf(P, X, Y, x, y) {
    const G = this.grass;
    let [a, b, c, d] = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < P.length; i += 2) [a, b, c, d] = [Math.min(a, P[i]), Math.min(b, P[i + 1]), Math.max(c, P[i]), Math.max(d, P[i + 1])];
    const from = (lo, at) => Math.ceil(Math.max(lo, at - G) / TURF) * TURF;
    for (let px = from(X + a / 10, x); px < Math.min(X + c / 10, x + G); px += TURF)
      for (let py = from(Y + b / 10, y); py < Math.min(Y + d / 10, y + G); py += TURF) {
        const [r, e] = [rnd(px, py), Math.hypot(px - x, py - y)];
        if (r > 0.75 || e > G || r > 1.3 - e / G || !within(P, (px - X) * 10, (py - Y) * 10)) continue;
        const [qx, qy] = [px + r * 1.4, py + rnd(py, px) * 1.4];
        this.plant('tuft', qx, qy, this.city.height(qx, qy) + 0.05, 0.22 + r * 0.42, [0.8 + r * 0.4, 1, 0.75]);
      }
  }
  commit(m, n) {
    m.count = n;
    for (const a of [m.instanceMatrix, m.instanceColor]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize); // send only what is drawn
      a.needsUpdate = true;
    }
  }
  show(on) {
    this.group.visible = on;
  }
  dispose() {
    this.group.traverse((m) => m.isInstancedMesh && m.dispose());
    this.group.removeFromParent();
  }
}
