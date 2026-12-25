// The platform itself: paving, tactile strip, painted edges, walls and fences behind it.
import { rowAt } from '../platformShape.js';
import { board, chance, mix, plate, shade } from './paint.js';
import { ADVERTS, MURALS, own, uv } from './signs.js';

const FLOORS = { flag: '#ffffff', paver: '#f3dccb', concrete: '#e6e2d4', tile: '#eef2f4' };
const RED = '#b5392d';
const WHITE = '#e9e5da';
const at = (r, o, z = 0) => [r.x + r.rx * o, r.y + r.ry * o, r.z + z];

/** what every builder needs to know about one platform */
export class Island {
  constructor(shape, i, { edges, nums, upper = false }) {
    Object.assign(this, shape, { i, edges, nums, upper, busy: [], cover: [], stairs: [] });
    this.mid = rowAt(this.rows, (this.from + this.to) / 2);
    this.wide = this.rows.reduce((a, r) => a + r.w, 0) / this.rows.length;
  }
  at(d, o, z = 0) {
    return at(rowAt(this.rows, d), o, z);
  }
  row(d) {
    return rowAt(this.rows, d);
  }
  yaw(d) {
    const r = rowAt(this.rows, d);
    return Math.atan2(r.ty, r.tx);
  }
  /** is this place under a roof */
  roofed(d) {
    return this.cover.some(([a, b]) => d >= a && d <= b);
  }
  /** keeps a stretch for one thing; false when something is there already */
  take(d0, d1, o0 = -1, o1 = 99) {
    if (d0 < this.from + 1 || d1 > this.to - 1) return false;
    if (this.busy.some((b) => d0 < b[1] && d1 > b[0] && o0 < b[3] && o1 > b[2])) return false;
    this.busy.push([d0, d1, o0, o1]);
    return true;
  }
}
/** strip of quads between two offsets, facing up whichever way the rows run */
function strip(kit, isl, i, o0, o1, z, hex, uvs) {
  const [a, b] = [isl.rows[i], isl.rows[i + 1]];
  const f = (o, r) => (typeof o === 'function' ? o(r) : o);
  const q = [at(a, f(o0, a), z), at(b, f(o0, b), z), at(b, f(o1, b), z), at(a, f(o1, a), z)];
  if (!isl.up) {
    q.reverse();
    uvs?.reverse();
  }
  kit.quad(...q, hex, uvs);
}
function edge(k, isl, i, side, style) {
  const o = (v) => (side ? (r) => r.w - v : v);
  strip(k.frame, isl, i, o(side ? 0.3 : 0), o(side ? 0 : 0.3), 0, '#d9d5ca');
  strip(k.frame, isl, i, o(side ? 0.62 : 0.3), o(side ? 0.3 : 0.62), 0.003, '#dcae1f');
  const [a, b] = [isl.rows[i], isl.rows[i + 1]];
  const [e, s] = side ? [(r) => r.w, -1] : [() => 0, 1];
  const face = (oa, z0, z1, hex) => k.frame.quad(at(a, e(a) + s * oa, z0), at(b, e(b) + s * oa, z0), at(b, e(b) + s * oa, z1), at(a, e(a) + s * oa, z1), hex);
  face(0, -0.16, 0, '#cfcabd');
  face(0.14, -1.8, -0.16, shade('#a59d8d', 0.9 + 0.15 * chance(i, side)));
  k.frame.quad(at(a, e(a), -0.16), at(b, e(b), -0.16), at(b, e(b) + s * 0.14, -0.16), at(a, e(a) + s * 0.14, -0.16), '#8d8678');
  if (style.edge === 'plain') return;
  const [c1, c2] = style.edge === 'by' ? ['#e2b51c', '#26231d'] : style.edge === 'rm' ? ['#7a2f28', '#7a2f28'] : [RED, WHITE];
  const n = 5;
  for (let j = 0; j < n; j++) {
    const mixed = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, w: a.w + (b.w - a.w) * t, rx: a.rx, ry: a.ry });
    const [p, q] = [mixed(j / n), mixed((j + 1) / n)];
    const hex = (i * n + j) % 2 ? c1 : c2;
    const out = -s * 0.004;
    k.small.quad(at(p, e(p) + out, -0.16), at(q, e(q) + out, -0.16), at(q, e(q) + out, 0.004), at(p, e(p) + out, 0.004), hex);
    k.small.quad(at(p, e(p), 0.004), at(q, e(q), 0.004), at(q, e(q) + s * 0.16, 0.004), at(p, e(p) + s * 0.16, 0.004), hex);
  }
}
/** the paved top, its edges and ends */
export function* slab(k, isl, style) {
  const { rows, edges } = isl;
  const tint = FLOORS[style.floor] || FLOORS.flag;
  for (let i = 0; i + 1 < rows.length; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    k.light(isl.roofed((a.d + b.d) / 2) ? 0.62 : 0.24);
    const maroon = style.strip ? 0.34 : 0;
    const [l, r] = edges.map((e) => (e ? 0.62 : 0));
    const [lo, hi] = [l + (l ? maroon : 0), r + (r ? maroon : 0)];
    const old = chance(isl.i, i >> 2);
    const pts = [
      [a.d / 3.6, lo / 3.6],
      [b.d / 3.6, lo / 3.6],
      [b.d / 3.6, (b.w - hi) / 3.6],
      [a.d / 3.6, (a.w - hi) / 3.6],
    ];
    // repairs and new concrete at the lengthened ends show as a paler or darker stretch
    strip(k.floor, isl, i, lo, (q) => q.w - hi, 0, old > 0.8 ? mix(tint, '#b9b2a4', 0.45) : old < 0.12 ? mix(tint, '#ffffff', 0.5) : tint, pts);
    if (l && maroon) strip(k.frame, isl, i, l, lo, 0.001, '#7d3b34');
    if (r && maroon)
      strip(
        k.frame,
        isl,
        i,
        (q) => q.w - hi,
        (q) => q.w - r,
        0.001,
        '#7d3b34',
      );
    for (const side of [0, 1]) if (edges[side]) edge(k, isl, i, side, style);
    if (i % 24 === 23) yield;
  }
  k.light(0.2);
  for (const r of [rows[0], rows.at(-1)]) {
    k.frame.quad(at(r, 0, -1.8), at(r, r.w, -1.8), at(r, r.w, 0), at(r, 0, 0), '#a59d8d');
    if (isl.upper) continue;
    for (let o = 0.75; o < r.w - 0.6; o += 1.3) k.small.box(...at(r, o), 0.07, 0.07, 1.05, 0, '#e2b51c');
    for (const z of [0.55, 1]) k.small.bar(at(r, 0.75, z), at(r, r.w - 0.7, z), 0.05, '#e2b51c');
    if (r.w > 3) board(k.sign, at(r, r.w / 2, 1.15), Math.atan2(r.ty, r.tx), 1.5, 0.75, uv('cross'), 0.04);
  }
}

/** openings in the wall behind a platform, at the booking offices and stairs beside it */
const open = (gates, r, side) => {
  const p = at(r, side ? r.w : 0);
  return gates.some((g) => Math.hypot(g[0] - p[0], g[1] - p[1]) < g[2]);
};
/** wall or fence along the side of a platform that has no track */
export function* walls(k, isl, style, gates, free = () => true) {
  const { rows, edges } = isl;
  if (isl.upper) {
    for (const side of [0, 1]) if (!edges[side]) for (let i = 0; i + 1 < rows.length; i++) railing(k, isl, i, side, style);
    return;
  }
  for (const side of [0, 1]) {
    if (edges[side] || style.fence === 'none') continue;
    for (let i = 0; i + 1 < rows.length; i++) {
      const [a, b] = [rows[i], rows[i + 1]];
      if (open(gates, a, side) || open(gates, b, side)) continue;
      if (![a, b].every((r) => free(...at(r, side ? r.w + 0.3 : -0.3)))) continue; // a track runs there
      k.light(isl.roofed(a.d) ? 0.4 : 0.14);
      if (style.fence === 'grille') railing(k, isl, i, side, style);
      else wall(k, isl, i, side, style);
    }
    yield;
  }
}
function wall(k, isl, i, side, style) {
  const [a, b] = [isl.rows[i], isl.rows[i + 1]];
  const [oa, ob] = side ? [a.w, b.w] : [0, 0];
  const s = side ? 1 : -1;
  const h = style.fence === 'low' ? 1.05 : 2;
  const skirt = 0.62;
  const tone = shade(style.wall, 0.95 + 0.1 * chance(isl.i, i));
  const lay = (o, z0, z1, hex) => k.frame.quad(at(a, oa + s * o, z0), at(b, ob + s * o, z0), at(b, ob + s * o, z1), at(a, oa + s * o, z1), hex);
  lay(0, 0, skirt, style.skirt);
  lay(0, skirt, h, tone);
  lay(0.22, -1.9, h, shade(style.wall, 0.8));
  k.frame.quad(at(a, oa - s * 0.05, h), at(b, ob - s * 0.05, h), at(b, ob + s * 0.27, h), at(a, oa + s * 0.27, h), shade(style.wall, 0.7));
  const yaw = Math.atan2(a.ty, a.tx);
  k.frame.box(...at(a, oa + s * 0.08), 0.42, 0.42, h + 0.12, yaw, shade(style.wall, 0.86));
  if (h < 1.5) return;
  const p = at(a, oa - s * 0.03);
  const m = [(p[0] + at(b, ob - s * 0.03)[0]) / 2, (p[1] + at(b, ob - s * 0.03)[1]) / 2, a.z];
  const face = Math.atan2(-s * a.ry, -s * a.rx);
  const pick = chance('wall', isl.i, i);
  if (style.extra?.includes('murals') && i % 2) plate(k.sign, [m[0], m[1], m[2] + 0.5], face, 4.4, 1.45, uv(MURALS[i % 4]));
  else if (i % 9 === 4) plate(k.name, [m[0], m[1], m[2] + 1.1], face, 4.2, 0.62, own.strip);
  else if (pick > 0.72) plate(k.sign, [m[0], m[1], m[2] + 0.72], face, 2.3, 1.12, uv(ADVERTS[Math.floor(pick * 997) % 8]));
}
function railing(k, isl, i, side, style) {
  const [a, b] = [isl.rows[i], isl.rows[i + 1]];
  const off = (r) => (side ? r.w - 0.06 : 0.06);
  const hex = style.col;
  k.frame.bar(at(a, off(a)), at(a, off(a), 1.95), 0.09, hex);
  for (const z of [0.2, 1.8]) k.frame.bar(at(a, off(a), z), at(b, off(b), z), 0.05, hex);
  for (let j = 1; j < 24; j++) {
    const t = j / 24;
    const p = [a.x + (b.x - a.x) * t + a.rx * off(a), a.y + (b.y - a.y) * t + a.ry * off(a)];
    const [dx, dy] = [a.tx * 0.014, a.ty * 0.014];
    k.small.quad([p[0] - dx, p[1] - dy, a.z + 0.1], [p[0] + dx, p[1] + dy, a.z + 0.1], [p[0] + dx, p[1] + dy, a.z + 1.92], [p[0] - dx, p[1] - dy, a.z + 1.92], hex);
  }
}
