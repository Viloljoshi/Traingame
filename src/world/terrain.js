// Ground of one scenery tile: coarse over the open country, fine beside the rails where cuttings, banks and tunnel mouths need it.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { nearTrack, shapeGround } from './ground.js';
import { waterField, wetBetween, bank } from './water.js';

export const TILE = 1000;
export const GRID = 25; // points along the side of a tile in the height data
export const STEP = TILE / (GRID - 1);
const FINE = 8; // parts into which a square beside the track is split
const F = STEP / FINE;
const N = (GRID - 1) * FINE + 1;

/** the banks and beds of a tile, on the grid its fine ground is drawn on */
export const banks = (rows) => waterField(rows, N, F);

/** height in metres at (u, v) metres into a tile, from its height data */
export function sample(h, u, v) {
  const a = Math.min(GRID - 1.001, Math.max(0, u / STEP));
  const b = Math.min(GRID - 1.001, Math.max(0, v / STEP));
  const [i, j] = [a | 0, b | 0];
  const [p, q] = [a - i, b - j];
  const H = (m, n) => h[n * GRID + m] / 10;
  return (H(i, j) * (1 - p) + H(i + 1, j) * p) * (1 - q) + (H(i, j + 1) * (1 - p) + H(i + 1, j + 1) * p) * q;
}
const BASE = new THREE.Color('#9a8a68');
const GREEN = new THREE.Color('#76804f');
const tint = new THREE.Color();

/**
 * @param {{h: number[], X: number, Y: number, urban: ArrayLike<number>, water: object|null, index: import('./trackIndex.js').TrackIndex, tunnels: object, turn: () => Promise<void>}} tile
 * @returns {Promise<Mesher>}
 */
export async function terrain({ h, X, Y, urban, water, index, tunnels, turn }) {
  const m = new Mesher(X, Y);
  const memo = new Float32Array(N * N).fill(NaN);
  const H = (i, j) => {
    const [a, b] = [Math.max(0, Math.min(N - 1, i)), Math.max(0, Math.min(N - 1, j))];
    const k = b * N + a;
    if (Number.isNaN(memo[k])) {
      const natural = sample(h, a * F, b * F);
      memo[k] = shapeGround(index, X + a * F, Y + b * F, water ? bank(natural, water.s[k], water.l[k]) : natural);
    }
    return memo[k];
  };
  const town = (i, j) => {
    const [a, b] = [Math.min(GRID - 2, (i / FINE) | 0), Math.min(GRID - 2, (j / FINE) | 0)];
    const [p, q] = [i / FINE - a, j / FINE - b];
    const U = (x, y) => urban[y * GRID + x] || 0;
    return (U(a, b) * (1 - p) + U(a + 1, b) * p) * (1 - q) + (U(a, b + 1) * (1 - p) + U(a + 1, b + 1) * p) * q;
  };
  const vert = (i, j, r) => {
    const [gx, gy] = [H(i + r, j) - H(i - r, j), H(i, j + r) - H(i, j - r)];
    const run = 2 * r * F;
    const l = Math.hypot(gx, gy, run);
    const steep = Math.hypot(gx, gy) / run;
    tint.copy(BASE).lerp(GREEN, Math.min(1, steep * 5.9 + Math.max(0, H(i, j) - 25) / 40));
    return m.vert(X + i * F, Y + j * F, H(i, j), -gx / l, -gy / l, run / l, [tint.r, tint.g, tint.b], town(i, j), 0);
  };
  const patch = (ci, cj, k) => {
    const r = FINE / k;
    const id = [];
    for (let b = 0; b <= k; b++) for (let a = 0; a <= k; a++) id.push(vert(ci * FINE + a * r, cj * FINE + b * r, r));
    const point = (v) => [m.p[v * 3] + X, Y - m.p[v * 3 + 2], m.p[v * 3 + 1]];
    for (let b = 0; b < k; b++)
      for (let a = 0; a < k; a++) {
        const o = b * (k + 1) + a;
        for (const t of [
          [o, o + 1, o + k + 2],
          [o, o + k + 2, o + k + 1],
        ]) {
          const v = t.map((q) => id[q]);
          if (k > 1 && inMouth(tunnels, v.map(point))) continue;
          m.i.push(...v);
        }
      }
  };
  const detailed = (ci, cj) =>
    nearTrack(index, X + (ci + 0.5) * STEP, Y + (cj + 0.5) * STEP, STEP * 0.71) || wetBetween(water, ci * FINE, cj * FINE, (ci + 1) * FINE, (cj + 1) * FINE);
  for (let cj = 0; cj < GRID - 1; cj++) {
    for (let ci = 0; ci < GRID - 1; ci++) patch(ci, cj, detailed(ci, cj) ? FINE : 1);
    if (cj % 5 === 4) await turn();
  }
  return m;
}
/** corners alone could straddle a narrow opening, so the middles of the sides are looked at too */
function inMouth(tunnels, [a, b, c]) {
  if (!tunnels.mouths.some((q) => Math.abs(a[0] - q.x) < 40 && Math.abs(a[1] - q.y) < 40)) return false;
  const mid = (p, q) => p.map((v, i) => (v + q[i]) / 2);
  return tunnels.opens([a, b, c, mid(a, b), mid(b, c), mid(c, a)]);
}
