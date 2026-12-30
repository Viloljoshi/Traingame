// Geometry and map helpers shared by the metro's data tools.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const raw = (f) => path.join(ROOT, 'metro/data-src', f);
export const out = (f) => path.join(ROOT, 'public/metro', f);
// The same local projection as the suburban game (metres east and north of a point near Mumbra), so both sit on one map.
const LAT0 = 19.1;
const LON0 = 73.0;
const MY = 110700;
const MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
/** @returns {[number, number]} metres east, north */
export const proj = (lat, lon) => [(lon - LON0) * MX, (lat - LAT0) * MY];
/** @returns {[number, number]} latitude, longitude */
export const unproj = (x, y) => [y / MY + LAT0, x / MX + LON0];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** nearest point of a polyline: distance off it, metres along it, side (+ right) and place */
export function nearest(line, q) {
  let best = { off: Infinity };
  let run = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const L = Math.hypot(dx, dy) || 1e-9;
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L / L));
    const p = [a[0] + dx * t, a[1] + dy * t];
    const off = dist(p, q);
    if (off < best.off) best = { off, s: run + L * t, p, i, side: Math.sign(dy * (q[0] - a[0]) - dx * (q[1] - a[1])), t: [dx / L, dy / L] };
    run += L;
  }
  return best;
}
export const lengthOf = (line) => line.reduce((s, p, i) => (i ? s + dist(p, line[i - 1]) : 0), 0);
/** the polyline at even steps, ends kept */
export function resample(line, step) {
  const total = lengthOf(line);
  const n = Math.max(1, Math.round(total / step));
  const res = [];
  let i = 1;
  let run = 0;
  for (let k = 0; k <= n; k++) {
    const want = (total * k) / n;
    while (i < line.length - 1 && run + dist(line[i - 1], line[i]) < want) run += dist(line[i - 1], line[i++]);
    const L = dist(line[i - 1], line[i]) || 1;
    const t = Math.max(0, Math.min(1, (want - run) / L));
    res.push(line[i].map((v, c) => line[i - 1][c] + (v - line[i - 1][c]) * t));
  }
  return res;
}
/** running mean that leaves the ends where they are */
export function smooth(line, reach, times = 1) {
  let a = line;
  for (let k = 0; k < times; k++)
    a = a.map((p, i) => {
      const r = Math.min(reach, i, a.length - 1 - i);
      const w = a.slice(i - r, i + r + 1);
      return p.map((_, c) => w.reduce((s, q) => s + q[c], 0) / w.length);
    });
  return a;
}
/** the same smoothing without its pull to the inside of bends: what it took away is smoothed and given back */
export function faithful(line, reach, times = 1) {
  const once = smooth(line, reach, times);
  const lost = smooth(
    line.map((p, i) => p.map((v, c) => v - once[i][c])),
    reach,
    times,
  );
  return once.map((p, i) => p.map((v, c) => v + lost[i][c]));
}
