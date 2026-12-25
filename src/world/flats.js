// What lies flat on the ground of a tile: parks, roads and their bridges, and rails far from the running lines.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { groundMaterial } from './landcolour.js';
import { surface } from './water.js';

const ROAD_OVER = 7.6; // height of a road above the ground where it crosses the railway
const OVER_WATER = 0.9;
const FINE = 12; // longest side of a piece of green beside the railway, m
const COARSE = 45; // and of one in the open
const CLEAR = 30; // metres from the rails at which the open begins
const STONEWORK = 26; // roads end this far from the middle of a tunnel mouth
const OFF_RAIL = 14; // greens end this far from the rails
const roadMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
let parkMat = null;

const pairs = (a, from, X, Y) => {
  const P = [];
  for (let i = from; i < a.length; i += 2) P.push([X + a[i] / 10, Y + a[i + 1] / 10]);
  return P;
};
const along = (P, z) =>
  P.map((p, i) => {
    const [a, b] = [P[Math.max(0, i - 1)], P[Math.min(P.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: p[0], y: p[1], z: z(p, i), tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l };
  });
const strip = (m, S, half, up, hex) =>
  m.sweep(
    S,
    [
      [-half, up],
      [half, up],
    ],
    hex,
  );
/** parapets and the edge of the slab */
const deck = (m, S, half) =>
  m.sweep(
    S,
    [
      [half + 0.3, 0.9],
      [half + 0.3, -1.1],
      [-half - 0.3, -1.1],
      [-half - 0.3, 0.9],
    ],
    '#96917f',
  );

/** cuts a triangle until its pieces follow the ground: small ones beside the railway, none on it */
function lay([a, b, c], rail, put) {
  const long = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const sides = [long(b, c), long(c, a), long(a, b)];
  const edge = Math.max(...sides);
  const near = rail((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3);
  if (edge <= FINE || (edge <= COARSE && near >= CLEAR)) {
    if (near > OFF_RAIL) put([a, b, c]);
    return;
  }
  const k = sides.indexOf(edge);
  const [p, q, r] = [
    [a, b, c],
    [b, c, a],
    [c, a, b],
  ][k]; // the longest side runs from q to r
  const mid = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2];
  lay([p, q, mid], rail, put);
  lay([p, mid, r], rail, put);
}
/** @param {number[][]} P outline of a green, on the map @returns {number[][][]} triangles that cover it, away from the rails */
export function greens(P, rail) {
  const out = [];
  const flat = P.map((p) => new THREE.Vector2(p[0], p[1]));
  for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
    const [a, b, c] = t.map((k) => P[k]);
    const up = (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0]);
    lay(up ? [a, b, c] : [a, c, b], rail, (q) => out.push(q));
  }
  return out;
}
function park(m, P, land) {
  const tone = new THREE.Color('#6f7350').toArray();
  const at = new Map();
  const vert = ([x, y]) => {
    const key = `${x}_${y}`;
    if (!at.has(key)) at.set(key, m.vert(x, y, land.z(x, y) + 0.1, 0, 0, 1, tone));
    return at.get(key);
  };
  for (const t of greens(P, land.rail)) m.i.push(...t.map(vert));
}
/** the stretches of a road that keep clear of the stonework of a tunnel mouth. @param {(x: number, y: number) => number} portal metres to the nearest mouth */
export function clearOf(P, portal) {
  if (P.every(([x, y]) => portal(x, y) > 300)) return [P];
  const fine = P.flatMap((p, i) => {
    const q = P[i + 1];
    const n = q ? Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / FINE) : 1;
    return Array.from({ length: Math.max(1, n) }, (_, k) => (k ? [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n] : p));
  });
  const runs = [[]];
  for (const p of fine) {
    if (portal(...p) > STONEWORK) runs.at(-1).push(p);
    else if (runs.at(-1).length) runs.push([]);
  }
  return runs.filter((r) => r.length > 1);
}
function road(m, row, X, Y, land) {
  const P = pairs(row, 2, X, Y);
  const [half, foot, bridge] = [row[0] / 20, row[1] & 2, row[1] & 1];
  if (bridge) {
    if (foot) return;
    const over = P.some(([x, y]) => land.rail(x, y) < 26);
    const top = Math.max(...P.map(([x, y]) => land.z(x, y))) + (over ? ROAD_OVER : OVER_WATER);
    const S = along(P, () => top);
    strip(m, S, half, 0, '#4d4c4a');
    deck(m, S, half);
    return;
  }
  for (const Q of land.portal ? clearOf(P, land.portal) : [P]) paved(m, Q, half, foot, land);
}
function paved(m, P, half, foot, land) {
  const S = along(P, ([x, y]) => land.z(x, y));
  strip(m, S, half + (foot ? 0 : 0.9), foot ? 0.18 : 0.14, foot ? '#8c8475' : '#837b6d');
  if (foot) return;
  strip(m, S, half, 0.2, half > 3.5 ? '#454443' : '#504d49');
  if (half > 3.5) strip(m, S, 0.07, 0.215, '#b9b5a6');
  if (P.some(([x, y]) => land.wet(x, y))) deck(m, S, half);
}
function siding(m, a, X, Y) {
  const P = [];
  for (let i = 0; i < a.length; i += 3) P.push([X + a[i] / 10, Y + a[i + 1] / 10, a[i + 2] / 10]);
  const S = along(P, (p) => p[2]);
  m.sweep(
    S,
    [
      [-2.3, -0.75],
      [-1.5, -0.28],
      [1.5, -0.28],
      [2.3, -0.75],
    ],
    '#625a4f',
  );
  for (const o of [-0.838, 0.838])
    m.sweep(
      S,
      [
        [o - 0.035, -0.28],
        [o - 0.035, 0],
        [o + 0.035, 0],
        [o + 0.035, -0.28],
      ],
      ['#5a4030', '#8b7a6c', '#5a4030'],
    );
}
/**
 * @param {{z: (x: number, y: number) => number, wet: (x: number, y: number) => boolean, rail: (x: number, y: number) => number, portal?: (x: number, y: number) => number}} land height of dry ground, whether water runs there, metres to the nearest track, and to the nearest tunnel mouth
 * @returns {THREE.Mesh[]}
 */
export function flats(d, X, Y, land, waterMat) {
  const [m, green] = [new Mesher(X, Y), new Mesher(X, Y)];
  for (const a of d.g) park(green, pairs(a, 0, X, Y), land);
  for (const a of d.r) road(m, a, X, Y, land);
  for (const a of d.s) siding(m, a, X, Y);
  const water = surface(d.w, X, Y);
  parkMat ||= Object.assign(groundMaterial(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  return [
    [green, parkMat],
    [m, roadMat],
    [water, waterMat],
  ].flatMap(([q, mat]) => (q.empty ? [] : [q.mesh(mat)]));
}
