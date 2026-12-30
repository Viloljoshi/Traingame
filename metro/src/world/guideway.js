// The metro's own way: viaducts on columns, ramps, bored tunnels, rails, overhead line, crossovers behind the termini. Laid out near the camera only, one stretch at a time.
import * as THREE from 'three';
import { Lofter } from '../kit/loft.js';
import { solid, dispose } from '../kit/mesher.js';
import { guideMaterials } from './guidemats.js';
import { deck, columns, masts, wall } from './viaduct.js';
import { bore, trough, cavern } from './tunnel.js';
import { rails, crossover, buffers } from './track.js';

const PIECE = 200; // metres of line built at once
const SEE = 1500; // metres up to which viaducts are laid out
const SEE_BORE = 620; // and tunnels
const DROP = 350; // further away than that before they are taken down again
const HOP = 6.25; // metres between the places a shape is drawn through

export class Guideway {
  /**
   * @param {THREE.Scene} scene, @param {Record<string, import('../sim/line.js').Line>} lines
   * @param {{piers: Record<string, number[]>, ground: (x: number, y: number) => number}} o
   */
  constructor(scene, lines, { piers, ground }) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.lines = lines;
    this.piers = piers;
    this.ground = ground;
    this.live = new Map();
    this.mats = guideMaterials();
    this.pieces = Object.values(lines).flatMap((line) =>
      Array.from({ length: Math.ceil(line.length / PIECE) }, (_, i) => {
        const [a, b] = [i * PIECE, Math.min(line.length, (i + 1) * PIECE)];
        const p = line.at((a + b) / 2, 1, 0);
        return { key: `${line.id}:${i}`, line, a, b, x: p.x, y: p.y, kind: [a, (a + b) / 2, b].some((s) => line.kindAt(s) !== 'bore') ? 'open' : 'bore' };
      }),
    );
  }
  /** everything near the camera is there */
  ready(x, y) {
    return this.wanted(x, y).every((p) => this.live.has(p.key));
  }
  wanted(x, y, more = 0) {
    return this.pieces
      .map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) }))
      .filter(({ p, d }) => d < (p.kind === 'bore' ? SEE_BORE : SEE) + more)
      .sort((a, b) => a.d - b.d)
      .map(({ p }) => p);
  }
  /** at most one piece a frame. @param {number} [n] pieces to lay out now */
  update(x, y, n = 1) {
    if (!this.at || Math.hypot(this.at[0] - x, this.at[1] - y) > 40) {
      this.at = [x, y];
      this.queue = this.wanted(x, y).filter((p) => !this.live.has(p.key));
      const keep = new Set(this.wanted(x, y, DROP).map((p) => p.key));
      for (const [k, g] of this.live) {
        if (keep.has(k)) continue;
        this.group.remove(g);
        dispose(g);
        this.live.delete(k);
      }
    }
    for (let i = 0; i < n && this.queue.length; i++) {
      const p = this.queue.shift();
      const g = this.build(p);
      this.live.set(p.key, g);
      this.group.add(g);
    }
  }
  build({ line, a, b }) {
    const [ox, oy] = [Math.round(line.at(a, 1, 0).x), Math.round(line.at(a, 1, 0).y)];
    const m = Object.fromEntries(['solid', 'lining', 'inner', 'bed', 'bedDark', 'steel', 'glow', 'glass'].map((k) => [k, new Lofter(ox, oy)]));
    const legs = this.piers[line.id] || [];
    for (const { kind, S } of stretches(line, a, b)) {
      rails(m, S, kind);
      if (kind === 'via') deck(m, S, line);
      else if (kind === 'ramp') (S[S.length >> 1].z > S[S.length >> 1].ground + 0.4 ? wall : trough)(m, S);
      else if (inStation(line, S)) continue;
      else if (inTail(line, S)) cavern(m, S);
      else bore(m, S, line);
    }
    columns(m, line, legs, a, b, this.ground);
    masts(m, line, a, b);
    for (const end of [1, -1]) {
      crossover(m, line, end, a, b);
      buffers(m, line, end, a, b);
    }
    return this.meshes(m);
  }
  meshes(m) {
    const g = new THREE.Group();
    for (const [k, q] of Object.entries(m)) {
      if (q.empty) continue;
      const mesh = q.mesh(k === 'solid' ? solid : this.mats[k], { cast: k === 'solid', receive: k === 'solid' || k === 'bed' });
      if (k === 'lining' || k === 'inner' || k === 'bedDark') mesh.geometry.setAttribute('along', new THREE.Float32BufferAttribute(alongOf(q), 1));
      if (k === 'glass') mesh.renderOrder = 3;
      g.add(mesh);
    }
    return g;
  }
  dispose() {
    for (const g of this.live.values()) dispose(g);
    this.live.clear();
    this.group.removeFromParent();
  }
}
/** where each point lies between two tunnel lamps: shapes pulled along the line carry it as v, single boxes as `lit` */
const alongOf = (q) => q.along?.length === q.p.length / 3 ? q.along : Array.from({ length: q.p.length / 3 }, (_, i) => q.along?.[i] ?? 0.5); // prettier-ignore
const inTail = (line, S) => {
  const s = S[S.length >> 1].d;
  return s < line.stops[0].s - line.platform || s > line.stops.at(-1).s + line.platform;
};
/** halls and piers of the stations are built by stations/ */
const inStation = (line, S) => line.stops.some((q) => Math.abs(q.s - S[S.length >> 1].d) < line.platform);
/** cuts a piece of line where it changes from viaduct to ramp to tunnel, and where the turnback begins */
function stretches(line, a, b) {
  const edges = line.stops.flatMap((q) => [q.s - line.platform, q.s + line.platform]);
  const inside = edges.filter((s) => s > a + 0.1 && s < b - 0.1);
  const places = [a, ...inside, b].flatMap((s, i, all) => {
    const to = all[i + 1];
    const n = to === undefined ? 1 : Math.max(1, Math.round((to - s) / HOP));
    return Array.from({ length: n }, (_, k) => (to === undefined ? s : s + ((to - s) * k) / n));
  });
  const n = places.length - 1;
  const res = [];
  let last = null;
  for (let i = 0; i <= n; i++) {
    const s = places[i];
    const p = line.at(s, 1, 0);
    const spot = { ...p, half: p.gap / 2, d: s };
    const mid = line.at((s + (places[i + 1] ?? s)) / 2, 1, 0);
    const kind = mid.kind === 'ramp' ? `ramp${mid.z > mid.ground + 0.4}` : mid.kind;
    const part = kind + edges.filter((c) => s + 0.01 >= c).length;
    if (last) last.S.push(spot);
    if (i < n && (!last || last.part !== part)) {
      last = { part, kind: mid.kind, S: [spot] };
      res.push(last);
    }
  }
  return res;
}
