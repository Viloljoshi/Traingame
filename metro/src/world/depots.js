// The depots: tracks on ballast, the ramps by which trains reach them from the viaduct, and trains stabled for the night or between the peaks.
import * as THREE from 'three';
import { Lofter } from '../kit/loft.js';
import { dispose, solid } from '../kit/mesher.js';
import { guideMaterials } from './guidemats.js';
import { GAUGE } from './track.js';
import { buildRake } from './rake/index.js';
import { bustle } from '../sim/demand.js';

const SEE = 900;
const DROP = 1200;
const AREA = 500; // metres of depot built at once
const HIGH = 2.2; // metres over the ground from which the track lies on a viaduct
const EARTH = 1.1; // and from which it is on a bank
const MOST = 12; // stabled trains drawn

/** the rakes kept in a depot are those of the nearest line */
export class Depots {
  /** @param {THREE.Scene} scene, @param {number[][][]} tracks of depots.json, @param {{ground: (x: number, y: number) => number, rakeNear: (x: number, y: number) => object}} o */
  constructor(scene, tracks, { ground, rakeNear }) {
    Object.assign(this, { ground, rakeNear, live: new Map(), stabled: [] });
    this.group = new THREE.Group();
    scene.add(this.group);
    this.areas = new Map();
    for (const t of tracks) {
      const P = t.map((p) => p.map((v) => v / 10));
      const m = P[P.length >> 1];
      const k = `${Math.floor(m[0] / AREA)},${Math.floor(m[1] / AREA)}`;
      if (!this.areas.has(k)) this.areas.set(k, { x: (Math.floor(m[0] / AREA) + 0.5) * AREA, y: (Math.floor(m[1] / AREA) + 0.5) * AREA, tracks: [] });
      this.areas.get(k).tracks.push(along(P));
    }
  }
  /** @param {{day: number, t: number}} o fewer trains rest here while the line is busy */
  update(x, y, { day, t }) {
    for (const [k, a] of this.areas) {
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < SEE && !this.live.has(k)) {
        this.live.set(k, this.build(a, bustle(day, t)));
        return;
      }
      if (d > DROP && this.live.has(k)) {
        this.take(this.live.get(k));
        this.live.delete(k);
      }
    }
  }
  take(g) {
    for (const r of g.userData.rakes) {
      r.dispose();
      this.stabled.splice(this.stabled.indexOf(r), 1);
    }
    dispose(g);
    g.removeFromParent();
  }
  build(a, busy) {
    const [ox, oy] = [Math.round(a.x), Math.round(a.y)];
    const m = { solid: new Lofter(ox, oy), steel: new Lofter(ox, oy) };
    for (const S of a.tracks) this.track(m, S);
    const g = new THREE.Group();
    const mats = guideMaterials();
    if (!m.solid.empty) g.add(m.solid.mesh(solid, { cast: true }));
    if (!m.steel.empty) g.add(m.steel.mesh(mats.steel));
    g.userData.rakes = this.park(g, a, busy);
    this.group.add(g);
    return g;
  }
  track({ solid: q, steel }, S) {
    const ground = S.map((s) => this.ground(s.x, s.y));
    const T = S.map((s, i) => ({ ...s, z: Math.max(s.z, ground[i] + 0.55), over: s.z - ground[i] }));
    for (const e of [-GAUGE, GAUGE]) steel.loft(T, [[0, e + 0.036, -0.17], [0, e + 0.036, 0], [0, e - 0.036, 0], [0, e - 0.036, -0.17]], ['#4a3527', '#a9a59f', '#4a3527']); // prettier-ignore
    for (let i = 0; i + 1 < T.length; i++) {
      const part = T.slice(i, i + 2);
      const over = (part[0].over + part[1].over) / 2;
      const foot = (s, h) => (h < -5 ? -Math.max(0.6, s.over + 0.4) : h);
      if (over > HIGH) {
        q.loft(part, [[0, 2.3, 0.6], [0, 2.3, -0.7], [0, 1, -1.7], [0, -1, -1.7], [0, -2.3, -0.7], [0, -2.3, 0.6]], '#aba9a1'); // prettier-ignore
        q.loft(part, [[0, -2.3, 0.6], [0, -2.1, 0.6], [0, -2.1, -0.3], [0, 2.1, -0.3], [0, 2.1, 0.6], [0, 2.3, 0.6]], '#97958d'); // prettier-ignore
        if (i % 2 === 0) q.column(part[0].x, part[0].y, ground[i] - 1, part[0].z - 1.6, 0.75, 0.75, 10, '#a5a29a');
      } else {
        const wide = over > EARTH ? 2.2 : 1.9;
        q.loft(part, [[0, -wide - 0.5, -9], [0, -wide, -0.2], [0, wide, -0.2], [0, wide + 0.5, -9]], ['#6f675b', '#625a50', '#6f675b'], { high: foot }); // prettier-ignore
      }
    }
    for (let i = 0; i < T.length; i += 1) if (T[i].over <= HIGH) for (const u of [0, 0.33, 0.66]) sleeper(q, T[i], T[i + 1], u);
  }
  /** trains stand on the long straight tracks at ground level */
  park(g, a, busy) {
    const rakes = [];
    const rake = this.rakeNear(a.x, a.y);
    const L = rake.cars * rake.carL;
    const free = a.tracks.filter((S) => S.at(-1).d > L + 12 && bend(S) < 0.05 && S.every((s) => s.z - this.ground(s.x, s.y) < HIGH));
    free.forEach((S, i) => {
      if (this.stabled.length >= MOST || (i * 0.618) % 1 > 1.05 - busy * 0.8) return;
      const r = buildRake(rake, { detail: 'far' });
      const from = (S.at(-1).d - L) / 2;
      r.cars.forEach((c, k) => {
        const p = spot(S, from + L - (k + 0.5) * rake.carL);
        c.position.set(p.x, Math.max(p.z, this.ground(p.x, p.y) + 0.55), -p.y);
        c.rotation.set(0, Math.atan2(p.ty, p.tx), 0);
        g.add(c);
      });
      r.update({ dt: 0, v: 0, doors: { left: 0, right: 0 }, night: 0, front: true, lit: false });
      rakes.push(r);
      this.stabled.push(r);
    });
    return rakes;
  }
  show(on) {
    this.group.visible = on;
  }
  dispose() {
    for (const g of this.live.values()) this.take(g);
    this.live.clear();
    this.group.removeFromParent();
  }
}
const sleeper = (q, p, n, u) => {
  if (!n) return;
  const [x, y, z] = ['x', 'y', 'z'].map((k) => p[k] + (n[k] - p[k]) * u);
  q.box(x, y, z - 0.26, 0.26, 2.5, 0.09, Math.atan2(p.ty, p.tx), '#8b877f');
};
const bend = (S) => 1 - Math.min(...S.map((s) => s.tx * S[0].tx + s.ty * S[0].ty));
function along(P) {
  let d = 0;
  return P.map((p, i) => {
    const [a, b] = [P[Math.max(0, i - 1)], P[Math.min(P.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (i) d += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
    return { x: p[0], y: p[1], z: p[2], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, half: 0, d };
  });
}
function spot(S, d) {
  const i = Math.max(1, S.findIndex((s) => s.d >= d)); // prettier-ignore
  const [a, b] = [S[i - 1], S[i]];
  const f = (d - a.d) / (b.d - a.d || 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, tx: a.tx, ty: a.ty };
}
