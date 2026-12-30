// Ground of one tile: coarse over the open, fine beside water and where the line goes down into the ground and needs an opening.
import * as THREE from 'three';
import { Mesher } from '../kit/mesher.js';
import { waterField, wetBetween, bank } from '../kit/water.js';

export const TILE = 1000;
export const GRID = 25; // points along the side of a tile in the height data
export const STEP = TILE / (GRID - 1);
const FINE = 8; // parts into which a square is split where detail is needed
const HOUSED = 400; // metres from a line within which every house is drawn
const F = STEP / FINE;
const N = (GRID - 1) * FINE + 1;
const BASE = new THREE.Color('#9a8a68');
const GREEN = new THREE.Color('#76804f');
const tint = new THREE.Color();

export const banks = (rows) => waterField(rows, N, F);
/** height in metres at (u, v) metres into a tile */
export function sample(h, u, v) {
  const [a, b] = [u, v].map((q) => Math.min(GRID - 1.001, Math.max(0, q / STEP)));
  const [i, j] = [a | 0, b | 0];
  const [p, q] = [a - i, b - j];
  const H = (m, n) => h[n * GRID + m] / 10;
  return (H(i, j) * (1 - p) + H(i + 1, j) * p) * (1 - q) + (H(i, j + 1) * (1 - p) + H(i + 1, j + 1) * p) * q;
}
/**
 * @param {{h: number[], X: number, Y: number, urban: ArrayLike<number>, water: object|null, hole: {near: (x: number, y: number, r: number) => boolean, open: (x: number, y: number) => boolean}, turn: () => Promise<void>}} tile
 * @returns {Promise<Mesher>}
 */
export async function terrain({ h, X, Y, urban, water, hole, remote = () => 0, turn }) {
  const m = new Mesher(X, Y);
  const memo = new Float32Array(N * N).fill(NaN);
  const H = (i, j) => {
    const [a, b] = [i, j].map((v) => Math.max(0, Math.min(N - 1, v)));
    const k = b * N + a;
    if (Number.isNaN(memo[k])) {
      const natural = sample(h, a * F, b * F);
      memo[k] = water ? bank(natural, water.s[k], water.l[k]) : natural;
    }
    return memo[k];
  };
  const town = (i, j) => urban[Math.round(j / FINE) * GRID + Math.round(i / FINE)] || 0;
  const far = Float32Array.from({ length: GRID * GRID }, (_, k) => remote(X + (k % GRID) * STEP, Y + Math.floor(k / GRID) * STEP));
  const away = (i, j) => far[Math.round(j / FINE) * GRID + Math.round(i / FINE)];
  const vert = (i, j, r) => {
    const [gx, gy] = [H(i + r, j) - H(i - r, j), H(i, j + r) - H(i, j - r)];
    const run = 2 * r * F;
    const l = Math.hypot(gx, gy, run);
    tint.copy(BASE).lerp(GREEN, Math.min(1, (Math.hypot(gx, gy) / run) * 5.9 + Math.max(0, H(i, j) - 25) / 40));
    return m.vert(X + i * F, Y + j * F, H(i, j), -gx / l, -gy / l, run / l, [tint.r, tint.g, tint.b], town(i, j), away(i, j));
  };
  const patch = (ci, cj, k, cut) => {
    const r = FINE / k;
    const id = [];
    for (let b = 0; b <= k; b++) for (let a = 0; a <= k; a++) id.push(vert(ci * FINE + a * r, cj * FINE + b * r, r));
    for (let b = 0; b < k; b++)
      for (let a = 0; a < k; a++) {
        const o = b * (k + 1) + a;
        if (cut && hole.open(X + (ci * FINE + (a + 0.5) * r) * F, Y + (cj * FINE + (b + 0.5) * r) * F)) continue;
        m.i.push(id[o], id[o + 1], id[o + k + 2], id[o], id[o + k + 2], id[o + k + 1]);
      }
  };
  for (let cj = 0; cj < GRID - 1; cj++) {
    for (let ci = 0; ci < GRID - 1; ci++) {
      const cut = hole.near(X + (ci + 0.5) * STEP, Y + (cj + 0.5) * STEP, STEP);
      patch(ci, cj, cut || wetBetween(water, ci * FINE, cj * FINE, (ci + 1) * FINE, (cj + 1) * FINE) ? FINE : 1, cut);
    }
    if (cj % 6 === 5) await turn();
  }
  return m;
}
/** how far a place is from every line: 0 where the houses are drawn, 1 where the city is only hinted at. @param {import('../sim/line.js').Line[]} lines */
export function remoteness(lines) {
  const cells = new Map();
  const key = (x, y) => `${Math.floor(x / HOUSED)}_${Math.floor(y / HOUSED)}`;
  for (const l of lines)
    for (let i = 0; i < l.n; i += 4) {
      const k = key(l.x[i], l.y[i]);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(l.x[i], l.y[i]);
    }
  return (x, y) => {
    let d = 2 * HOUSED;
    for (const a of [-HOUSED, 0, HOUSED])
      for (const b of [-HOUSED, 0, HOUSED]) {
        const P = cells.get(key(x + a, y + b)) || [];
        for (let i = 0; i < P.length; i += 2) d = Math.min(d, Math.hypot(P[i] - x, P[i + 1] - y));
      }
    return Math.min(1, Math.max(0, (d - HOUSED) / 90));
  };
}
/** places where the line lies in an open cutting. @param {import('../sim/line.js').Line[]} lines */
export function holes(lines) {
  const spots = [];
  const o = {};
  for (const l of lines)
    for (let i = 0; i < l.n; i++) {
      if (l.kinds[i] !== 'ramp') continue;
      for (let k = 0; k < 4; k++) {
        const p = l.at((i + k / 4) * l.step, 1, 0, o);
        if (p.kind === 'ramp' && p.z < p.ground + 0.4) spots.push({ x: p.x, y: p.y, tx: p.tx, ty: p.ty, w: p.gap / 2 + 6.5 });
      }
    }
  return {
    near: (x, y, r) => spots.some((q) => Math.abs(q.x - x) < r + 12 && Math.abs(q.y - y) < r + 12),
    open: (x, y) => spots.some((q) => Math.abs((x - q.x) * q.tx + (y - q.y) * q.ty) < 3.2 && Math.abs((x - q.x) * q.ty - (y - q.y) * q.tx) < q.w),
  };
}
