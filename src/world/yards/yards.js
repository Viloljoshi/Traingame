// Yards and sidings beside the running lines: ballast, sleepers, rails, points, buffer stops, wires and the trains left standing there.
import * as THREE from 'three';
import { Mesher, solid, solid2, dispose } from '../mesher.js';
import { sidings, enter, placeOn } from './layout.js';
import { Stabled } from './stabled.js';

const CELL = 500; // tracks are built in squares of this size
const VIEW = 1400;
const NEAR = 150; // sleepers are solid this close to the camera, painted on the ballast beyond
const MOST = 9000;
const PITCH = 0.65;
const PER = 20; // points in one piece of track, which goes to the square its middle lies in
const GAUGE = 0.874;
const RAIL = [
  [-0.075, -0.17],
  [-0.03, -0.13],
  [-0.034, 0],
  [0.034, 0],
  [0.03, -0.13],
  [0.075, -0.17],
];
const RUST = ['#4a3226', '#5f4636', '#a39a92', '#5f4636', '#4a3226']; // little used, so the top is duller than on the running lines
const BALLAST = [
  [-2.6, -0.8],
  [-1.75, -0.27],
  [1.75, -0.27],
  [2.6, -0.8],
];
const railMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.55 });
const right = (p, o, z = 0) => [p.x + p.ty * o, p.y - p.tx * o, p.z + z];

export class Yards {
  /** @param {import('../track.js').Track} track gives the ballast and the sleeper, so both kinds of track look alike */
  constructor(scene, index, track) {
    Object.assign(this, { index, track, live: new Map(), cells: new Map(), list: [] });
    this.group = new THREE.Group();
    scene.add(this.group);
    this.sleepers = new THREE.InstancedMesh(track.sleeper, solid, MOST);
    this.sleepers.count = 0;
    this.sleepers.frustumCulled = false;
    this.sleepers.receiveShadow = true;
    this.group.add(this.sleepers);
  }
  /** reads the yards; to be done before anything is built from the lookup of tracks */
  async load(url = 'data/yards.json') {
    const r = await fetch(url);
    if (!r.ok) return; // the lines run without them
    this.list = sidings(await r.json());
    enter(this.index, this.list);
    for (const t of this.list)
      for (let i = 0; i < t.P.length - 1; i += PER) {
        const P = t.P.slice(i, i + PER + 1);
        const m = P[P.length >> 1];
        const key = `${Math.floor(m.x / CELL)}_${Math.floor(m.y / CELL)}`;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push({ t, P });
      }
  }
  /** puts trains on the sidings, of the sorts already in use on this line */
  stock(trains, kinds, sim) {
    this.stabled = new Stabled(this.list, trains, kinds, sim);
  }
  update(x, y) {
    this.stabled?.update(x, y);
    if (this.at && Math.hypot(this.at[0] - x, this.at[1] - y) < 12) return;
    this.at = [x, y];
    let made = 0;
    for (const [key, parts] of this.cells) {
      const [i, j] = key.split('_').map(Number);
      const d = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - y);
      if (d > VIEW + 250) this.drop(key);
      else if (d < VIEW && !this.live.has(key)) {
        if (made && d > 600) {
          this.at = null;
          continue;
        }
        const g = this.build(parts);
        this.live.set(key, g);
        this.group.add(g);
        made++;
      }
    }
    this.lay(x, y);
  }
  drop(key) {
    const g = this.live.get(key);
    if (!g) return;
    this.group.remove(g);
    dispose(g);
    this.live.delete(key);
  }
  build(parts) {
    const o = parts[0].P[0];
    const [bed, rails, iron] = [0, 1, 2].map(() => new Mesher(o.x, o.y));
    const wire = [];
    const g = new THREE.Group();
    for (const { t, P } of parts) {
      this.bed(bed, iron, P);
      for (const s of [-GAUGE, GAUGE])
        rails.sweep(
          P,
          RAIL.map(([a, h]) => [a + s, h - 0.004]),
          RUST,
        );
      if (P[0] === t.P[0]) this.end(iron, t, t.from, P[0], -1);
      if (P.at(-1) === t.P.at(-1)) this.end(iron, t, t.to, P.at(-1), 1);
      if (t.holds !== 'none') this.wires(iron, wire, t, P);
    }
    if (!bed.empty) g.add(bed.mesh(this.track.ballast));
    g.add(rails.mesh(railMat));
    if (!iron.empty) g.add(iron.mesh(solid2, { cast: true }));
    if (wire.length) g.add(lines(wire, o, this.track.wire));
    return g;
  }
  bed(bed, iron, P) {
    for (let i = 0; i < P.length - 1;) {
      let j = i + 1;
      while (j < P.length - 1 && !!P[j].over === !!P[i].over) j++;
      const run = P.slice(i, j + 1).map((p) => ({ ...p, z: p.z - 0.025 }));
      if (P[i].over) {
        iron.sweep(
          run,
          [
            [2.5, 0.4],
            [2.5, -1],
            [-2.5, -1],
            [-2.5, 0.4],
          ],
          '#6f7470',
        );
        iron.sweep(
          run,
          [
            [-2.4, -0.3],
            [2.4, -0.3],
          ],
          '#5d564e',
        );
      } else bed.sweep(run, BALLAST, '#ffffff', 5.2);
      i = j;
    }
  }
  /** what is found at the end of a siding: a buffer stop, or the lever and lamp of a set of points */
  end(m, t, why, p, dir) {
    const yaw = Math.atan2(p.ty, p.tx);
    if (why === 'buffer') {
      const q = (along, o, z) => [p.x - p.tx * dir * along + p.ty * o, p.y - p.ty * dir * along - p.tx * o, p.z + z];
      for (const s of [-GAUGE, GAUGE]) {
        m.bar(q(0.3, s, -0.2), q(0.3, s, 1.25), 0.15, '#4f4a45');
        m.bar(q(-1.5, s, -0.2), q(0.3, s, 1.05), 0.13, '#4f4a45');
      }
      const b = q(0.45, 0, 0.85);
      m.box(b[0], b[1], b[2], 0.26, 2.7, 0.36, yaw, '#a3281f');
      for (const s of [-0.9, 0, 0.9]) {
        const w = q(0.59, s, 0.87);
        m.box(w[0], w[1], w[2], 0.02, 0.42, 0.32, yaw, '#e9e4d6');
      }
      return;
    }
    if (why !== 'join') return;
    const k = last(t, dir);
    if (!k) return;
    for (const o of [2.15, -2.15]) {
      const f = right(k, o, -0.3);
      if (this.index.clearance(f[0], f[1], k.z - 3, k.z + 3) < 1.95) continue;
      m.box(f[0], f[1], f[2], 0.8, 0.45, 0.35, yaw, '#5d6367');
      m.box(f[0], f[1], f[2] + 0.3, 0.07, 0.07, 0.75, yaw, '#d9d6cc');
      m.box(f[0], f[1], f[2] + 0.95, 0.26, 0.26, 0.26, yaw, '#e8b52c');
      break;
    }
  }
  wires(m, w, t, P) {
    const step = 50;
    const at = (s, z) => {
      const q = placeOn(t, s);
      return [q.x, q.z + z, -q.y];
    };
    for (let s = Math.ceil(P[0].d / step) * step; s < P.at(-1).d; s += step) {
      const e = Math.min(t.len, s + step);
      for (let i = 0; i < 4; i++) {
        const [a, b] = [i / 4, (i + 1) / 4];
        const sag = (f) => 6.6 - 3 * f * (1 - f);
        const [p, q] = [s + (e - s) * a, s + (e - s) * b];
        w.push(...at(p, 5.6), ...at(q, 5.6), ...at(p, sag(a)), ...at(q, sag(b)));
        if (i) w.push(...at(p, 5.6), ...at(p, sag(a)));
      }
      this.mast(m, placeOn(t, s));
    }
  }
  /** a mast wherever there is room for one between the tracks */
  mast(m, p) {
    for (const o of [2.6, -2.6, 2.45, -2.45, 3, -3]) {
      const f = right(p, o, -0.9);
      if (this.index.clearance(f[0], f[1], p.z - 4, p.z + 6) < 2.4) continue;
      const yaw = Math.atan2(p.ty, p.tx);
      m.box(f[0], f[1], f[2], 0.22, 0.2, 8.1, yaw, '#8f9695');
      m.box(f[0], f[1], f[2], 0.6, 0.6, 0.45, yaw, '#b5afa2');
      m.bar(right(p, o, 6.7), right(p, 0, 6.65), 0.06, '#8f9695');
      m.bar(right(p, o, 5.75), right(p, 0, 6.6), 0.05, '#7d8286');
      m.bar(right(p, o * 0.55, 6.1), right(p, 0, 5.63), 0.04, '#7d8286');
      return;
    }
  }
  lay(x, y) {
    let n = 0;
    const [M, q, e] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler()];
    const [at, one] = [new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
    for (const parts of this.live.keys())
      for (const { t, P } of this.cells.get(parts)) {
        const m = P[P.length >> 1];
        if (Math.hypot(m.x - x, m.y - y) > NEAR + 110) continue;
        for (let s = Math.ceil(P[0].d / PITCH) * PITCH; s < P.at(-1).d && n < MOST; s += PITCH) {
          const p = placeOn(t, s);
          if (Math.hypot(p.x - x, p.y - y) > NEAR || (this.onPoints(t, s) && this.index.clearance(p.x, p.y, p.z - 1, p.z + 1) < 1e-9)) continue;
          e.set(0, Math.atan2(p.ty, p.tx), 0, 'YXZ');
          this.sleepers.setMatrixAt(n++, M.compose(at.set(p.x, p.z - 0.02, -p.y), q.setFromEuler(e), one));
        }
      }
    this.sleepers.count = n;
    this.sleepers.instanceMatrix.clearUpdateRanges();
    this.sleepers.instanceMatrix.addUpdateRange(0, n * 16);
    this.sleepers.instanceMatrix.needsUpdate = true;
  }
  /** where the siding is still partly on the track it leaves, that track's own sleepers carry both */
  onPoints(t, s) {
    const [a, b] = [t.P[Math.max(0, t.clear[0] - 6)]?.d ?? 0, t.P[Math.min(t.P.length - 1, t.clear[1] + 6)]?.d ?? t.len];
    return (t.from === 'join' && s < a) || (t.to === 'join' && s > b);
  }
}
/** the point at which a siding has come clear of the track it joins */
function last(t, dir) {
  const i = dir > 0 ? Math.min(t.P.length - 2, t.clear[1] + 8) : Math.max(1, t.clear[0] - 8);
  return t.P[i];
}
function lines(w, o, mat) {
  const g = new THREE.BufferGeometry();
  const shift = [-o.x, 0, o.y];
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      w.map((v, i) => v + shift[i % 3]),
      3,
    ),
  );
  const l = new THREE.LineSegments(g, mat);
  l.position.set(o.x, 0, -o.y);
  return l;
}
