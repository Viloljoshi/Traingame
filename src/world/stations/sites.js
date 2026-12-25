// Keeps the city out of the stations: houses, trees and flyovers of the scenery that stand where a station has something of its own are left out.
import { GRID, STEP } from '../terrain.js';
import { stationLooks } from './looks.js';

const T = 1000; // metres of one scenery tile
const LEVEL = STEP * 0.75; // metres around a platform or building where the ground is level
const SLOPE = 110; // and how far away it may still be lowered
const BELOW = 0.85; // metres from the rails down to that ground
/** what a site is: solid things at ground level, a walkway overhead, a road or railway bridge */
export const SOLID = 0;
export const WALK = 1;
export const SPAN = 2;

/** is (x, y) in a site rectangle, or within `slack` metres of it */
const inside = (s, x, y, slack = 0) => {
  const [dx, dy] = [x - s.x, y - s.y];
  return Math.abs(dx * s.c + dy * s.s) < s.l / 2 + slack && Math.abs(dx * s.s - dy * s.c) < s.w / 2 + slack;
};
/** the sites of all stations sorted into tiles; each site comes as five numbers, its kind and the height of the rails */
export function sortSites(looks) {
  const cells = new Map();
  for (const look of Object.values(looks))
    for (let i = 0; i < (look.site || []).length; i += 7) {
      const [x, y, a, l, w, kind, z] = look.site.slice(i, i + 7);
      const s = { x, y, c: Math.cos(a), s: Math.sin(a), l, w, kind, z };
      const r = Math.hypot(l, w) / 2 + SLOPE;
      for (let p = Math.floor((x - r) / T); p <= Math.floor((x + r) / T); p++)
        for (let q = Math.floor((y - r) / T); q <= Math.floor((y + r) / T); q++) {
          const key = `${p}_${q}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(s);
        }
    }
  return cells;
}
const within = (P, x, y) => {
  let hit = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [a, b] = [P[i], P[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
};
const area = (P) => Math.abs(P.reduce((a, p, i) => a + p[0] * P[(i + 1) % P.length][1] - p[1] * P[(i + 1) % P.length][0], 0) / 2);
/** do a house and a site overlap */
function meets(P, s) {
  for (let i = 0; i < P.length; i++) {
    const [a, b] = [P[i], P[(i + 1) % P.length]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5));
    for (let k = 0; k < n; k++) if (inside(s, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, -0.25)) return true;
  }
  return within(P, s.x, s.y);
}
/** a walkway may run up to a big building, but nothing small stays under or in it */
const goes = (P, high, sites) => sites.some((s) => (s.kind === SOLID || (high > 7 && area(P) < 1200)) && meets(P, s));

/** heights of a tile, with hills that would bury a station cut down to its level */
function levelled(h, X, Y, sites) {
  const solid = sites.filter((s) => s.kind === SOLID);
  return h.map((v, n) => {
    const [x, y] = [X + (n % GRID) * STEP, Y + Math.floor(n / GRID) * STEP];
    let top = Infinity;
    for (const s of solid) {
      const [dx, dy] = [x - s.x, y - s.y];
      const off = Math.hypot(Math.max(0, Math.abs(dx * s.c + dy * s.s) - s.l / 2), Math.max(0, Math.abs(dx * s.s - dy * s.c) - s.w / 2));
      if (off < SLOPE) top = Math.min(top, s.z - BELOW + Math.max(0, off - LEVEL) * 0.3);
    }
    return Math.min(v, Math.round(top * 10));
  });
}
/** one tile of scenery without what stands in the way; the data given stay as they are */
export function clearTile(key, d, sites) {
  const [X, Y] = key.split('_').map((v) => v * T);
  const near = (x, y, r) => sites.filter((s) => Math.hypot(s.x - x, s.y - y) < Math.hypot(s.l, s.w) / 2 + r);
  const b = d.b.filter((h) => {
    const P = [];
    for (let i = 4; i < h.length; i += 2) P.push([X + h[i] / 10, Y + h[i + 1] / 10]);
    const r = Math.max(...P.map((p) => Math.hypot(p[0] - P[0][0], p[1] - P[0][1])));
    return !goes(P, h[0] / 10, near(...P[0], r + 1));
  });
  const f = [];
  for (let i = 0; i < d.f.length; i += 9) {
    const [x, y, l, w, h, a] = [X + d.f[i + 1] / 10, Y + d.f[i + 2] / 10, d.f[i + 4] / 10, d.f[i + 5] / 10, d.f[i + 6] / 10, d.f[i + 7] / 100];
    const close = near(x, y, Math.hypot(l, w) / 2 + 1);
    const [c, s] = [Math.cos(a) / 2, Math.sin(a) / 2];
    const P = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([p, q]) => [x + p * l * c - q * w * s, y + p * l * s + q * w * c]);
    if (!close.length || !goes(P, h, close)) for (let k = 0; k < 9; k++) f.push(d.f[i + k]);
  }
  const t = [];
  for (let i = 0; i < d.t.length; i += 5) {
    const [x, y] = [X + d.t[i] / 10, Y + d.t[i + 1] / 10];
    if (!sites.some((s) => inside(s, x, y, s.kind === SOLID ? 1.5 : 2.5))) for (let k = 0; k < 5; k++) t.push(d.t[i + k]);
  }
  const spans = sites.filter((s) => s.kind === SPAN);
  const r = spans.length ? d.r.filter((road) => !(road[1] & 1) || !doubled(road, X, Y, spans)) : d.r;
  return { ...d, h: levelled(d.h, X, Y, sites), b, f, t, r };
}
/** a flyover of the scenery that a bridge of a station already shows */
function doubled(road, X, Y, spans) {
  let [n, hit] = [0, 0];
  for (let i = 2; i + 3 < road.length; i += 2) {
    const [ax, ay, bx, by] = road.slice(i, i + 4).map((v) => v / 10);
    const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
    for (let k = 0; k <= m; k++) {
      n++;
      const [x, y] = [X + ax + ((bx - ax) * k) / m, Y + ay + ((by - ay) * k) / m];
      if (spans.some((s) => inside(s, x, y, 4))) hit++;
    }
  }
  return hit > n * 0.5;
}
/** makes the scenery leave room for the stations, before its first tile is built */
export function clearSites(tiles) {
  const ready = stationLooks().then(sortSites, () => new Map());
  let cells = new Map();
  ready.then((c) => (cells = c));
  const [build, free] = [tiles.build.bind(tiles), tiles.free.bind(tiles)];
  tiles.build = async (key, d) => {
    const sites = (await ready).get(key);
    return build(key, sites ? clearTile(key, d, sites) : d);
  };
  tiles.free = (x, y) => free(x, y) && !cells.get(`${Math.floor(x / T)}_${Math.floor(y / T)}`)?.some((s) => s.kind === SOLID && inside(s, x, y, 0.6));
}
