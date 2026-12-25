// How much daylight, bounced light and lamp light reaches each point of a cab. Worked out once when the cab is built and stored with its corners.
// Runs over some 70 000 corners, so the inner loops work on plain numbers and make no objects.
import { add, cross, sub, unit } from './build.js';
import { CEILING, FLOOR } from './shell.js';

const GRID = [4, 5]; // points on each window that are tested for things standing in the way
const SOFT = 0.05; // light that passes through less of a box than this is not wholly held back
const LAMP_Y = [-0.2, 0.2];

/** a pane as a flat rounded rectangle: middle c, unit directions a (across) and b (up), half sizes and corner radius */
export function flatPane(p) {
  const [ym, zm] = [(p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2];
  const c = p.at(ym, zm);
  const across = sub(p.at(p.y1, zm), p.at(p.y0, zm));
  const up = sub(p.at(ym, p.z1), p.at(ym, p.z0));
  const a = unit(across);
  const b = unit(up);
  return { c, a, b, n: unit(cross(a, b)), ha: Math.hypot(...across) / 2, hb: Math.hypot(...up) / 2, r: Math.min(p.r, 0.3) };
}
/** how much a box [x0, x1, y0, y1, z0, z1] holds back of the light along the line from (x, y, z) by (dx, dy, dz): grazing a corner only dims it, so shadows end softly */
function blocked(s, x, y, z, dx, dy, dz) {
  let near = 0.02;
  let far = 0.98;
  for (let k = 0; k < 3; k++) {
    const inv = 1 / ((k === 0 ? dx : k === 1 ? dy : dz) || 1e-9);
    const o = k === 0 ? x : k === 1 ? y : z;
    const a = (s[k * 2] - o) * inv;
    const b = (s[k * 2 + 1] - o) * inv;
    if (a < b) {
      if (a > near) near = a;
      if (b < far) far = b;
    } else {
      if (b > near) near = b;
      if (a < far) far = a;
    }
    if (near > far) return 0;
  }
  return Math.min(1, ((far - near) * Math.sqrt(dx * dx + dy * dy + dz * dz)) / SOFT);
}
/** a window as its four corners and a net of points on it */
function opening(pane) {
  const w = flatPane(pane);
  const at = (u, v) => add(add(w.c, w.a, u * w.ha), w.b, v * w.hb);
  const points = Array.from({ length: GRID[0] * GRID[1] }, (_, i) => at((((i % GRID[0]) + 0.5) / GRID[0]) * 2 - 1, ((Math.floor(i / GRID[0]) + 0.5) / GRID[1]) * 2 - 1));
  return { n: w.n, least: (4 * w.ha * w.hb) / 8, points: points.flat(), corners: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)].flat() };
}
const poly = new Float64Array(24);
/** keeps a direction, shortened to length 1, as corner i of the polygon */
function corner(i, x, y, z) {
  const k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
  poly[i * 3] = x * k;
  poly[i * 3 + 1] = y * k;
  poly[i * 3 + 2] = z * k;
  return i + 1;
}
/** share of all the light falling on a small surface at p facing n that comes through a window: exact for a flat polygon, the part behind the surface cut off */
function shareOf(q, x, y, z, nx, ny, nz) {
  let m = 0;
  for (let i = 0; i < 4; i++) {
    const [j, k] = [i * 3, ((i + 1) % 4) * 3];
    const ax = q[j] - x;
    const ay = q[j + 1] - y;
    const az = q[j + 2] - z;
    const bx = q[k] - x;
    const by = q[k + 1] - y;
    const bz = q[k + 2] - z;
    const da = ax * nx + ay * ny + az * nz;
    const db = bx * nx + by * ny + bz * nz;
    if (da > 0) m = corner(m, ax, ay, az);
    if (da > 0 !== db > 0) {
      const t = da / (da - db);
      m = corner(m, ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t);
    }
  }
  if (m < 3) return 0;
  let sum = 0;
  for (let i = 0; i < m; i++) {
    const [j, k] = [i * 3, ((i + 1) % m) * 3];
    const cx = poly[j + 1] * poly[k + 2] - poly[j + 2] * poly[k + 1];
    const cy = poly[j + 2] * poly[k] - poly[j] * poly[k + 2];
    const cz = poly[j] * poly[k + 1] - poly[j + 1] * poly[k];
    const len = Math.sqrt(cx * cx + cy * cy + cz * cz);
    const cos = poly[j] * poly[k] + poly[j + 1] * poly[k + 1] + poly[j + 2] * poly[k + 2];
    if (len > 1e-9) sum += (Math.atan2(len, cos) * (cx * nx + cy * ny + cz * nz)) / len;
  }
  return Math.abs(sum) / (2 * Math.PI);
}
const got = [0, 0];
/** adds the sky and ground light that comes through one window to `got`, less what the boxes in the cab hide */
function through(w, shade, x, y, z, nx, ny, nz) {
  const whole = shareOf(w.corners, x, y, z, nx, ny, nz);
  if (whole < 1e-4) return;
  let all = 0;
  let sky = 0;
  let ground = 0;
  for (let i = 0; i < w.points.length; i += 3) {
    const dx = w.points[i] - x;
    const dy = w.points[i + 1] - y;
    const dz = w.points[i + 2] - z;
    const facing = dx * nx + dy * ny + dz * nz;
    if (facing <= 0) continue;
    const rr = Math.max(dx * dx + dy * dy + dz * dz, w.least);
    const k = (facing * Math.abs(dx * w.n[0] + dy * w.n[1] + dz * w.n[2])) / (rr * rr);
    all += k;
    const free = k * (1 - hidden(shade, x, y, z, dx, dy, dz));
    const up = Math.max(0, Math.min(1, 0.5 + (dz / Math.sqrt(rr)) * 3.5));
    sky += free * up;
    ground += free * (1 - up);
  }
  got[0] += all > 0 ? (whole * sky) / all : whole * 0.5;
  got[1] += all > 0 ? (whole * ground) / all : whole * 0.5;
}
const facingBoxes = [];
/** the boxes of which some part lies in front of a surface: only those can shade it */
function inFront(shade, x, y, z, nx, ny, nz) {
  facingBoxes.length = 0;
  for (const s of shade) {
    const far = (nx > 0 ? s[1] - x : s[0] - x) * nx + (ny > 0 ? s[3] - y : s[2] - y) * ny + (nz > 0 ? s[5] - z : s[4] - z) * nz;
    if (far > 0.01) facingBoxes.push(s);
  }
  return facingBoxes;
}
/** 0 for a clear line, 1 for one that something in the cab stands across */
function hidden(shade, x, y, z, dx, dy, dz) {
  let most = 0;
  for (const s of shade) {
    const k = blocked(s, x, y, z, dx, dy, dz);
    if (k >= 1) return 1;
    if (k > most) most = k;
  }
  return most;
}
/** corners of the room are a little darker than the middle of a wall */
function nook(p, n, i, room) {
  let k = 1;
  for (const [axis, at] of room) k *= 1 - 0.42 * Math.exp(-Math.abs(p[i + axis] - at) / 0.1) * (1 - Math.abs(n[i + axis]));
  return k;
}
/** bounced light is weaker where something hangs over a point or stands close to it */
function under(shade, x, y, z) {
  let k = 1;
  k -= 0.24 * hidden(shade, x, y, z, 0, 0, 0.5);
  k -= 0.17 * hidden(shade, x, y, z, -0.5, 0, 0.12);
  k -= 0.17 * hidden(shade, x, y, z, 0, 0.5, 0.12);
  k -= 0.17 * hidden(shade, x, y, z, 0, -0.5, 0.12);
  return k;
}
/** light of the strip lamp on the ceiling, stronger straight under it */
function lampLight(lamps, shade, x, y, z, nx, ny, nz) {
  let sum = 0;
  for (const q of lamps) {
    const dx = q[0] - x;
    const dy = q[1] - y;
    const dz = q[2] - z;
    const facing = dx * nx + dy * ny + dz * nz;
    if (facing <= 0) continue;
    const rr = Math.max(dx * dx + dy * dy + dz * dz, 0.02);
    const r = Math.sqrt(rr);
    sum += ((1 - hidden(shade, x, y, z, dx, dy, dz)) * facing * (0.35 + (0.65 * Math.max(0, dz)) / r)) / (rr * r) / lamps.length;
  }
  return Math.min(sum, 6);
}
/**
 * light for every corner of a build
 * @param {import('./build.js').Build} b @param {object} o panes, shade (boxes that block light), f (from frontOf)
 * @returns {Float32Array} four numbers for each corner: share of sky seen, share of ground seen, bounced light, light of the ceiling lamp
 */
export function bake(b, { panes, shade, f }) {
  const windows = panes.map(opening);
  const lamps = LAMP_Y.map((y) => [f.nose - 1.35, y, CEILING - 0.075]);
  const room = [
    [2, FLOOR],
    [2, CEILING],
    [1, f.side(2.2)],
    [1, -f.side(2.2)],
    [0, f.back],
  ];
  const { p, n } = b;
  const out = new Float32Array(b.count * 4);
  for (let i = 0, k = 0; i < p.length; i += 3, k += 4) {
    const [x, y, z, nx, ny, nz] = [p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]];
    got[0] = got[1] = 0;
    const near = inFront(shade, x, y, z, nx, ny, nz);
    for (const w of windows) through(w, near, x, y, z, nx, ny, nz);
    out[k] = Math.min(got[0], 0.9);
    out[k + 1] = Math.min(got[1], 0.9);
    out[k + 2] = nook(p, n, i, room) * under(shade, x, y, z);
    out[k + 3] = lampLight(lamps, near, x, y, z, nx, ny, nz);
  }
  return out;
}
