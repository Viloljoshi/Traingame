// Streams the city under the line in squares of 1 km: ground, houses, streets, trees, and the hills beyond.
import * as THREE from 'three';
import { dispose, free } from '../kit/mesher.js';
import { terrain, sample, banks, holes, remoteness, TILE, GRID, STEP } from './terrain.js';
import { bankAt, waterMaterial } from '../kit/water.js';
import { groundMaterial } from '../kit/landcolour.js';
import { Ranges } from '../kit/ranges.js';
import { Retry } from '../kit/retry.js';
import { buildings } from '../kit/mapped.js';
import { facade, skyC } from '../kit/facade.js';
import { cityBlocks, density } from '../kit/city.js';
import { farTrees, place, tint, kindOf, TREE } from '../kit/trees.js';
import { hinterland } from './hinterland.js';
import { streets } from './streets.js';

const VIEW = { high: 1700, low: 1000 };
const DETAIL = { high: 420, low: 220 }; // metres within which houses keep their balconies and shadows
const PATIENCE = 30000; // ms before a silent request is given up and asked again
const AT_ONCE = 3;
export { skyC };

export class City {
  /** @param {THREE.Scene} scene, @param {import('../sim/line.js').Line[]} lines, @param {{base: string, dem: object, quality?: string, tell?: (lost: boolean) => void}} o */
  constructor(scene, lines, { base, dem, quality = 'high', tell }) {
    Object.assign(this, { base, dem, live: new Map(), busy: new Set(), retry: new Retry(tell) });
    this.view = VIEW[quality] || VIEW.high;
    this.fine = DETAIL[quality] || DETAIL.high;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.hole = holes(lines);
    this.remote = remoteness(lines);
    this.water = waterMaterial(skyC);
    this.soil = groundMaterial();
    this.ranges = new Ranges(this.group, { dem, turn: () => this.turn() });
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), this.water);
    this.sea.position.y = 0.15;
    this.group.add(this.sea);
  }
  async init() {
    const [idx, bin] = await Promise.all([
      fetch(`${this.base}metro/world/index.json`).then((r) => r.json()),
      fetch(`${this.base}metro/dem.bin`).then((r) => r.arrayBuffer()),
    ]);
    this.have = new Set(idx.tiles);
    this.cells = new Int16Array(bin);
    this.ranges.ready(this.cells, { has: (k) => this.have.has(k) && !this.retry.gone.has(k) });
  }
  /** the ground as the height map has it, metres */
  natural(x, y) {
    const d = this.dem;
    const [u, v] = [(x - d.x0) / d.d, (y - d.y0) / d.d];
    const [i, j] = [Math.max(0, Math.min(d.nx - 2, Math.floor(u))), Math.max(0, Math.min(d.ny - 2, Math.floor(v)))];
    const [a, b] = [Math.max(0, Math.min(1, u - i)), Math.max(0, Math.min(1, v - j))];
    const h = (p, q) => this.cells[q * d.nx + p] / 10;
    return Math.max(0, (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b);
  }
  /** height of the ground at a place: from its tile when that is there */
  height(x, y) {
    const [i, j] = [Math.floor(x / TILE), Math.floor(y / TILE)];
    const g = this.live.get(`${i}_${j}`);
    if (!g) return Math.max(1.7, this.natural(x, y));
    const [u, v] = [x - i * TILE, y - j * TILE];
    return bankAt(g.userData.water, sample(g.userData.h, u, v), u, v);
  }
  get ready() {
    return !!this.wanted && this.wanted.every((k) => this.live.has(k) || this.retry.gone.has(k));
  }
  detail(x, y) {
    if (this.detailAt && Math.hypot(this.detailAt[0] - x, this.detailAt[1] - y) < 15) return;
    this.detailAt = [x, y];
    for (const g of this.live.values())
      for (const b of g.userData.blocks) {
        b.near.visible = Math.hypot(b.x - x, b.y - y) < this.fine;
        b.far.visible = !b.near.visible;
      }
  }
  update(x, y) {
    this.detail(x, y);
    const want = [];
    const r = Math.ceil(this.view / TILE);
    const [cx, cy] = [Math.floor(x / TILE), Math.floor(y / TILE)];
    for (let i = cx - r; i <= cx + r; i++)
      for (let j = cy - r; j <= cy + r; j++) {
        const k = `${i}_${j}`;
        const d = Math.hypot(Math.max(i * TILE - x, 0, x - (i + 1) * TILE), Math.max(j * TILE - y, 0, y - (j + 1) * TILE));
        if (this.have.has(k) && d < this.view) want.push([d, k]);
      }
    want.sort((a, b) => a[0] - b[0]);
    this.wanted = want.map((w) => w[1]);
    for (const k of this.wanted) if (!this.live.has(k) && !this.busy.has(k) && this.busy.size < AT_ONCE && this.retry.may(k)) this.load(k);
    for (const [k, g] of this.live) {
      const [i, j] = k.split('_').map(Number);
      if (Math.hypot((i + 0.5) * TILE - x, (j + 0.5) * TILE - y) < this.view + 1300) continue;
      this.group.remove(g);
      dispose(g);
      this.live.delete(k);
    }
    this.sea.position.x = Math.round(x / 500) * 500;
    this.sea.position.z = -Math.round(y / 500) * 500;
    this.ranges.update(x, y, [...this.retry.gone].join());
  }
  /** under the ground nothing of this is seen */
  show(on) {
    this.group.visible = on;
  }
  async load(k) {
    this.busy.add(k);
    try {
      const r = await fetch(`${this.base}metro/world/${k}.json`, { signal: AbortSignal.timeout(PATIENCE) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      await this.turn();
      if (this.gone) return;
      const g = await this.build(k, data);
      if (this.gone) return dispose(g);
      this.group.add(g);
      this.live.set(k, g);
      this.retry.came(k);
    } catch (e) {
      console.warn('city tile', k, e.message);
      this.retry.failed(k);
    } finally {
      this.busy.delete(k);
    }
  }
  /** waits for a frame of its own, so that the city is never built twice in one frame */
  turn() {
    this.queue = (this.queue || Promise.resolve()).then(() => new Promise((r) => setTimeout(r, 20)));
    return this.queue;
  }
  async build(k, d) {
    const [X, Y] = k.split('_').map((v) => +v * TILE);
    const g = new THREE.Group();
    const water = banks(d.w);
    Object.assign(g.userData, { h: d.h, t: d.t, g: d.g, X, Y, water });
    const land = await terrain({ h: d.h, X, Y, urban: density(d, GRID, STEP), water, hole: this.hole, remote: this.remote, turn: () => this.turn() });
    g.add(land.mesh(this.soil));
    await this.turn();
    const dry = (x, y) => sample(d.h, x - X, y - Y);
    for (const m of streets(d, X, Y, dry, this.water)) g.add(m);
    await this.turn();
    if (d.b.length) g.add(buildings(d.b, X, Y));
    await this.turn();
    g.userData.blocks = d.f.length ? cityBlocks(d.f, X, Y, facade) : [];
    for (const b of g.userData.blocks) g.add(b.near, b.far);
    this.detailAt = null;
    await this.turn();
    const back = hinterland({ X, Y, g: d.g, w: d.w, land: dry, remote: this.remote, towers: this.towers || (() => false) });
    if (back) g.add(back);
    await this.turn();
    this.trees(g, d.t, X, Y);
    return g;
  }
  trees(g, t, X, Y) {
    const F = farTrees();
    const by = {};
    for (let i = 0; i < t.length; i += 5) (by[kindOf(t, i)] ??= []).push(i);
    const [M, c] = [new THREE.Matrix4(), new THREE.Color()];
    for (const [k, L] of Object.entries(by)) {
      const m = new THREE.InstancedMesh(F.geo[k], +k === TREE.PALM ? F.palmMat : F.mat, L.length);
      L.forEach((i, n) => {
        m.setMatrixAt(n, place(t, i, M));
        m.setColorAt(n, tint(t, i, c));
      });
      m.position.set(X, 0, -Y);
      m.userData.shared = true;
      m.computeBoundingSphere();
      g.add(m);
    }
  }
  dispose() {
    this.gone = true;
    for (const g of this.live.values()) dispose(g);
    this.live.clear();
    for (const o of [this.sea, this.ranges.mesh]) free(o);
    this.soil.dispose();
    this.group.removeFromParent();
  }
}
