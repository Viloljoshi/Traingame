// How much daylight, reflected light and lamp light reaches every corner of a cab: worked out once when the cab is built and kept with its points.
import { cross, dot, sub, unit } from './build.js';

const NET = [-0.67, 0, 0.67]; // places on a window that are tested for things in the way
const SOFT = 0.05; // light that passes through less of a box than this is not wholly held back
const NEAR = 0.45; // how far off a thing still darkens a corner, m
const DOMES = 14;

/** how much of the way from p by d a box [x0, y0, z0, x1, y1, z1] holds back */
function held(s, p, d) {
  let [near, far] = [0.01, 0.99];
  for (let k = 0; k < 3; k++) {
    const inv = 1 / (d[k] || 1e-9);
    const [a, b] = [(s[k] - p[k]) * inv, (s[k + 3] - p[k]) * inv];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return 0;
  }
  return Math.min(1, ((far - near) * Math.hypot(d[0], d[1], d[2])) / SOFT);
}
const open = (boxes, p, d) => {
  let k = 1;
  for (const s of boxes) {
    k *= 1 - held(s, p, d);
    if (k < 0.01) return 0;
  }
  return k;
};
/** share of the light on a small surface at p facing n that comes through a flat window, what lies behind the surface cut off (Lambert's formula) */
export function shareOf(q, p, n) {
  const pts = q.corners.map((c) => sub(c, p));
  const kept = [];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % 4]];
    const [da, db] = [dot(a, n), dot(b, n)];
    if (da >= 0) kept.push(unit(a));
    if (da * db < 0) kept.push(unit(a.map((v, k) => v + ((b[k] - v) * da) / (da - db))));
  }
  let sum = 0;
  for (let i = 0; i < kept.length; i++) {
    const [a, b] = [kept[i], kept[(i + 1) % kept.length]];
    const c = cross(a, b);
    const m = Math.hypot(...c);
    if (m > 1e-7) sum += (Math.atan2(m, dot(a, b)) * dot(c, n)) / m;
  }
  return Math.min(1, Math.abs(sum) / (2 * Math.PI));
}
/** even directions over a half sphere round +n */
const DOME = Array.from({ length: DOMES }, (_, i) => {
  const [h, a] = [Math.sqrt((i + 0.5) / DOMES), i * 2.39996];
  return [Math.cos(a) * Math.sqrt(1 - h * h), Math.sin(a) * Math.sqrt(1 - h * h), h];
});
/** 1 in the open, less in corners between things */
function airy(boxes, room, p, n) {
  const u = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(n, u);
  let sum = 0;
  const close = boxes.filter((s) => [0, 1, 2].every((i) => p[i] > s[i] - NEAR && p[i] < s[i + 3] + NEAR));
  for (const [a, b, c] of DOME) {
    const d = [0, 1, 2].map((i) => (u[i] * a + v[i] * b + n[i] * c) * NEAR);
    const y = p[1] + d[1];
    const wall = y < room.floor ? (p[1] - room.floor) / -d[1] : y > room.ceiling ? (room.ceiling - p[1]) / d[1] : 1;
    sum += open(close, p, d) * Math.min(1, Math.max(0, wall || 0));
  }
  return sum / DOMES;
}
/** the pieces of window made ready */
export const prepared = (quads) =>
  quads.map(({ c, a, b }) => {
    const at = (i, j) => c.map((v, k) => v + a[k] * i + b[k] * j);
    return { corners: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], net: NET.flatMap((i) => NET.map((j) => at(i, j))) };
  });
/**
 * light at a point: [from the sky, from the ground, reflected about the room, from the cab lamp]
 * @param {{quads: Object[], boxes: number[][], lamps: number[][], floor: number, ceiling: number}} room
 */
export function lightAt(room, p0, n) {
  const p = p0.map((v, i) => v + n[i] * 0.006);
  let [sky, ground] = [0, 0];
  for (const q of room.quads) {
    const share = shareOf(q, p, n);
    if (share < 1e-4) continue;
    let [up, down] = [0, 0];
    for (const g of q.net) {
      const d = sub(g, p);
      const k = open(room.boxes, p, d) / q.net.length;
      const above = Math.min(1, Math.max(0, (d[1] / Math.hypot(...d) + 0.12) / 0.24));
      up += k * above;
      down += k * (1 - above);
    }
    sky += share * up;
    ground += share * down;
  }
  const air = airy(room.boxes, room, p, n);
  let lamp = 0;
  for (const l of room.lamps) {
    const d = sub(l, p);
    const m = Math.hypot(...d);
    lamp += (Math.max(0, dot(d, n) / m) * Math.max(0.15, d[1] / m) * open(room.boxes, p, d)) / (0.35 + m * m);
  }
  return [sky, ground, air, lamp / room.lamps.length + 0.09 * air];
}
/** light at every point of a build as one list */
export function baked(room, b) {
  const out = new Float32Array(b.count * 4);
  const seen = new Map(); // corners shared by neighbouring faces are worked out once
  for (let i = 0; i < b.count; i++) {
    const p = b.p.slice(i * 3, i * 3 + 3);
    const n = b.n.slice(i * 3, i * 3 + 3);
    const key = [...p.map((v) => Math.round(v * 200)), ...n.map((v) => Math.round(v * 6))].join();
    let l = seen.get(key);
    if (!l) seen.set(key, (l = lightAt(room, p, n)));
    out.set(l, i * 4);
  }
  return out;
}
