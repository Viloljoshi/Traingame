// Streams 1 km scenery tiles around the camera: terrain, buildings, water, parks, roads, sidings, trees. Plus the far hills.
import * as THREE from 'three';
import { dispose } from './mesher.js';
import { shapeGround } from './ground.js';
import { terrain, sample, banks, TILE, GRID, STEP } from './terrain.js';
import { bankAt, waterMaterial } from './water.js';
import { groundMaterial } from './landcolour.js';
import { Ranges } from './ranges.js';
import { flats } from './flats.js';
import { Retry } from './retry.js';
import { Stock, along } from './stock.js';
import { buildings } from './mapped.js';
import { facade, skyC } from './facade.js';
import { cityBlocks, density } from './city.js';
import { farTrees, place, tint, kindOf, PALM, MANGROVE } from './foliage.js';

const T = TILE,
  G = GRID,
  VIEW = 1900,
  DETAIL = 480; // metres from the camera to a block's middle within which buildings keep their balconies, copings and shadows

export { skyC };
const groundMat = groundMaterial();
export const waterMat = waterMaterial(skyC);

const PATIENCE = 30000; // ms before a silent request is given up and asked again
export class Tiles {
  /** @param {{index: import('./trackIndex.js').TrackIndex, tunnels: object, tell?: (lost: boolean) => void}} rails where the tracks and tunnels are, and whom to tell when scenery stops coming */
  constructor(scene, net, { index, tunnels, tell }) {
    this.retry = new Retry(tell);
    this.stock = new Stock((k) => fetch(`data/world/${k}.json`, { signal: AbortSignal.timeout(PATIENCE) }));
    this.index = index;
    this.tunnels = tunnels;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.net = net;
    this.live = new Map();
    this.busy = new Set();
    this.dem = net.dem;
    this.ranges = new Ranges(this.group, { dem: net.dem, index, turn: () => this.turn() });
    this.frame = 0;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), waterMat);
    sea.position.y = 0.15;
    this.sea = sea;
    scene.add(sea);
  }
  async init() {
    const [idx, dem] = await Promise.all([fetch('data/world/index.json').then((r) => r.json()), fetch('data/dem.bin').then((r) => r.arrayBuffer())]);
    this.have = new Set(idx.tiles);
    this.demData = new Int16Array(dem);
    this.ranges.ready(this.demData, { has: (k) => this.have.has(k) && !this.retry.gone.has(k) });
  }
  /** takes in the scenery of the whole run in the background @param {import('../sim/network.js').Path} path @param {number} from metres */
  provide(path, from) {
    return this.stock.fill(along(path, { from, has: (k) => this.have.has(k), size: T, reach: VIEW }));
  }
  get ready() {
    return this.wanted && this.wanted.every((k) => this.live.has(k) || this.retry.gone.has(k));
  }
  /** near blocks in full, far ones in outline */
  detail(x, y) {
    if (this.detailAt && Math.hypot(this.detailAt[0] - x, this.detailAt[1] - y) < 15) return;
    this.detailAt = [x, y];
    for (const g of this.live.values())
      for (const b of g.userData.blocks) {
        b.near.visible = Math.hypot(b.x - x, b.y - y) < DETAIL;
        b.far.visible = !b.near.visible;
      }
  }
  update(x, y) {
    this.detail(x, y);
    const want = [],
      r = Math.ceil(VIEW / T),
      cx = Math.floor(x / T),
      cy = Math.floor(y / T);
    for (let i = cx - r; i <= cx + r; i++)
      for (let j = cy - r; j <= cy + r; j++) {
        const k = i + '_' + j;
        if (!this.have.has(k)) continue;
        const dx = Math.max(i * T - x, 0, x - (i + 1) * T),
          dy = Math.max(j * T - y, 0, y - (j + 1) * T),
          d = Math.hypot(dx, dy);
        if (d < VIEW) want.push([d, k]);
      }
    want.sort((a, b) => a[0] - b[0]);
    this.wanted = want.map((w) => w[1]);
    for (const [, k] of want) if (!this.live.has(k) && !this.busy.has(k) && this.busy.size < 3 && this.retry.may(k)) this.load(k);
    const keep = new Set(this.wanted);
    for (const [k, g] of this.live)
      if (!keep.has(k)) {
        const [i, j] = k.split('_').map(Number);
        if (Math.hypot((i + 0.5) * T - x, (j + 0.5) * T - y) > VIEW + 1300) {
          this.group.remove(g);
          dispose(g);
          this.live.delete(k);
        }
      }
    this.sea.position.x = Math.round(x / 500) * 500;
    this.sea.position.z = -Math.round(y / 500) * 500;
    this.ranges.update(x, y, [...this.retry.gone].join());
  }
  async load(k) {
    this.busy.add(k);
    try {
      const data = await this.stock.get(k);
      await this.turn();
      const g = await this.build(k, data);
      this.group.add(g);
      this.live.set(k, g);
      this.retry.came(k);
    } catch (e) {
      console.warn('scenery tile', k, e.message);
      this.retry.failed(k);
    } finally {
      this.busy.delete(k);
    }
  }
  height(x, y) {
    const g = this.live.get(Math.floor(x / T) + '_' + Math.floor(y / T));
    const [u, v] = [x - Math.floor(x / T) * T, y - Math.floor(y / T) * T];
    const natural = g ? bankAt(g.userData.water, sample(g.userData.h, u, v), u, v) : this.demAt(x, y);
    return shapeGround(this.index, x, y, natural);
  }
  demAt(x, y) {
    const d = this.dem,
      i = Math.max(0, Math.min(d.nx - 1, Math.round((x - d.x0) / d.d))),
      j = Math.max(0, Math.min(d.ny - 1, Math.round((y - d.y0) / d.d)));
    return this.demData[j * d.nx + i] / 10;
  }
  /** waits for a frame of its own, so that scenery is never built twice in one frame */
  turn() {
    this.queue = (this.queue || Promise.resolve()).then(() => document.hidden || new Promise((r) => setTimeout(r, 24))); // unseen there is no picture to keep smooth, and timers are slow
    return this.queue;
  }
  /** built a part at a time over several frames */
  async build(k, d) {
    const [ix, iy] = k.split('_').map(Number),
      X = ix * T,
      Y = iy * T,
      g = new THREE.Group();
    const water = banks(d.w);
    Object.assign(g.userData, { h: d.h, t: d.t, X, Y, water, mask: mask(d) });
    const land = await terrain({ h: d.h, X, Y, urban: density(d, G, STEP), water, index: this.index, tunnels: this.tunnels, turn: () => this.turn() });
    g.add(land.mesh(groundMat));
    await this.turn();
    const dry = (x, y) => shapeGround(this.index, x, y, sample(d.h, x - X, y - Y));
    const wet = (x, y) => !!water && dry(x, y) - bankAt(water, sample(d.h, x - X, y - Y), x - X, y - Y) > 0.6;
    const rail = (x, y) => this.index.clearance(x, y, -1e3, 1e4);
    const fl = flats(d, X, Y, { z: dry, wet, rail, portal: (x, y) => Math.min(...this.tunnels.mouths.map((m) => Math.hypot(m.x - x, m.y - y))) }, waterMat);
    if (fl.length) g.add(...fl);
    await this.turn();
    if (d.b.length) g.add(buildings(d.b, X, Y));
    await this.turn();
    g.userData.blocks = d.f.length ? cityBlocks(d.f, X, Y, facade) : [];
    for (const b of g.userData.blocks) g.add(b.near, b.far);
    this.detailAt = null;
    await this.turn();
    this.trees(g, d.t, X, Y);
    return g;
  }
  trees(g, t, X, Y) {
    const F = farTrees(),
      M = new THREE.Matrix4(),
      c = new THREE.Color(),
      by = [[], [], [], [], []];
    for (let i = 0; i < t.length; i += 5) by[kindOf(t, i)].push(i);
    by.forEach((L, k) => {
      if (!L.length) return;
      const m = new THREE.InstancedMesh(k === PALM ? F.palm : k === MANGROVE ? F.mangrove : F.geo[k], k === PALM ? F.palmMat : F.mat, L.length);
      L.forEach((i, n) => {
        m.setMatrixAt(n, place(t, i, M));
        m.setColorAt(n, tint(t, i, c));
      });
      m.position.set(X, 0, -Y);
      m.castShadow = false;
      m.receiveShadow = false;
      m.userData.shared = true;
      m.computeBoundingSphere();
      g.add(m);
    });
  }
  /** nothing built here: no building, road, water or siding */
  free(x, y) {
    const g = this.live.get(Math.floor(x / T) + '_' + Math.floor(y / T));
    if (!g) return false;
    const u = Math.floor((x - Math.floor(x / T) * T) / 2),
      v = Math.floor((y - Math.floor(y / T) * T) / 2);
    return !g.userData.mask[v * 500 + u];
  }
}
/** 2 m occupancy grid of a tile */
function mask(d) {
  const c = document.createElement('canvas');
  c.width = c.height = 500;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineJoin = 'round';
  const path = (a, o, st = 2) => {
    g.beginPath();
    for (let i = o; i < a.length; i += st) i === o ? g.moveTo(a[i] / 20, a[i + 1] / 20) : g.lineTo(a[i] / 20, a[i + 1] / 20);
  };
  for (const b of d.b) {
    path(b, 4);
    g.closePath();
    g.fill();
    g.lineWidth = 0.8;
    g.stroke();
  }
  for (const a of d.w) {
    path(a, 1, 3);
    if (a[0]) {
      g.lineWidth = a[0] / 20 + 3;
      g.stroke();
    } else g.fill();
  }
  for (const a of d.r)
    if (!(a[1] & 1)) {
      path(a, 2);
      g.lineWidth = a[0] / 20 + 1.6;
      g.stroke();
    }
  for (const a of d.s) {
    path(a, 0, 3);
    g.lineWidth = 2.6;
    g.stroke();
  }
  for (let i = 0; i < d.f.length; i += 9) {
    g.save();
    g.translate(d.f[i + 1] / 20, d.f[i + 2] / 20);
    g.rotate(d.f[i + 7] / 100);
    const w = d.f[i + 4] / 20 + 0.6,
      h = d.f[i + 5] / 20 + 0.6;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.restore();
  }
  const p = g.getImageData(0, 0, 500, 500).data,
    m = new Uint8Array(250000);
  for (let i = 0; i < 250000; i++) m[i] = p[i * 4 + 3] > 90 ? 1 : 0;
  return m;
}
