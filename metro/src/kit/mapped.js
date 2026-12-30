// Buildings whose outlines are on the map: walls from the outline, the roof in its mapped colour, ledges, balconies, parapets and what stands on roofs here.
import { Shell, rgb, middle, sidesOf } from './shell.js';
import { WALLS } from './city.js';
import { KIND } from './towerwalls.js';
import { facade } from './facade.js';

const HUT = ['#5b7f9c', '#8a8f8e', '#a06a4d', '#6f8f86', '#9b8a72', '#c4b8a0', '#4f6f8f'];
const SECOND = ['#a0613c', '#6d7f89', '#8b5a3b', '#a34a34', '#b87a43', '#5e6f64', '#7b6a58', '#4f6c80', '#c9b48c', '#94503a'];
const ROOF = ['#8d8880', '#9c968b', '#a8a196', '#7f7c75', '#97705c'];
const TARP = ['#2f6ea5', '#7c8387', '#8b5a41', '#9aa0a2', '#3f7fb0', '#686d70'];
/** roofs as mapped, by the number tools/city/read.mjs gives: grey, white, blue, silver, red, brown, orange, green, yellow */
const MAPPED = [null, '#8f8f8b', '#d5d5cd', '#3f78a8', '#adb3b5', '#9a4a3a', '#7a5a45', '#b5673a', '#55806a', '#c0a55c'];
const [HOUSE, HUTMENT, SHED, TOWER] = [0, 1, 2, 3];
const STOREY = 3.1;
const GRAND = 13; // metres from which a house is a block of flats
const pick = (a, r) => a[r % a.length];

/** one mesh for all mapped buildings of a tile */
export function buildings(B, X, Y) {
  const m = new Shell(X, Y);
  for (const b of B) house(m, read(b, X, Y));
  return m.built(facade, true);
}
function read(b, X, Y) {
  const P = [];
  for (let i = 4; i < b.length; i += 2) P.push([X + b[i] / 10, Y + b[i + 1] / 10]);
  return { h: b[0] / 10, z: b[1] / 10, k: b[2] % 10, roof: MAPPED[Math.floor(b[2] / 10)], n: b[3], P };
}
function house(m, { h, z, k, roof, n, P }) {
  const hex = pick(k === HUTMENT ? HUT : WALLS, n);
  const flats = k === TOWER || (k === HOUSE && h > GRAND && n % 3);
  m.tone = flats ? rgb(pick(SECOND, n >> 1)) : [0, 0, 0];
  m.walls(P, z, z + h, flats ? KIND.HOMES : k, hex, { base: z, seed: n / 255 });
  const top = roof || pick(k === HUTMENT || k === SHED ? TARP : ROOF, n >> 1);
  m.lid(P, z + h, top);
  if (k === HUTMENT || k === SHED) return;
  trim(m, P, z, h, n, hex);
  clutter(m, P, z + h, h, n, hex);
}
/** parapet, sunshades and balconies */
function trim(m, P, z, h, n, hex) {
  const floors = Math.floor(h / STOREY);
  const every = floors > 14 ? 3 : floors > 7 ? 2 : 1;
  sidesOf(P).forEach((s, i) => {
    if (s.L < 3) return;
    slab(m, s, 0, s.L, z + h, 0.12, 0.85, hex);
    m.quad([...s.q, z + h], [...s.p, z + h], [...s.p, z + h + 0.85], [...s.q, z + h + 0.85], hex);
    for (let f = 1; f < floors; f += every) {
      slab(m, s, 0, s.L, z + f * STOREY - 0.08, 0.32, 0.12, hex);
      if (floors > 8 || s.L < 9 || (n + i + f) % 3) continue;
      const a = s.L * (0.2 + ((n >> 2) % 5) * 0.08);
      slab(m, s, a, Math.min(s.L - 0.5, a + 3.2), z + f * STOREY - 0.1, 1.15, 1.05, hex);
    }
  });
}
/** a ledge along part of a wall: front, top and underside */
function slab(m, { p, tx, ty, nx, ny }, a, b, z, d, t, hex) {
  const at = (u, e, w) => [p[0] + tx * u + nx * e, p[1] + ty * u + ny * e, w];
  m.quad(at(a, d, z), at(b, d, z), at(b, d, z + t), at(a, d, z + t), hex);
  m.quad(at(a, d, z + t), at(b, d, z + t), at(b, 0, z + t), at(a, 0, z + t), hex);
  m.quad(at(a, 0, z), at(b, 0, z), at(b, d, z), at(a, d, z), hex);
}
/** stair head, black water tanks, a sheet roof against the monsoon, solar panels, dishes, a phone mast */
function clutter(m, P, z, h, n, hex) {
  const [x, y] = middle(P);
  const long = sidesOf(P).sort((a, b) => b.L - a.L)[0];
  const w = Math.min(...P.map((p) => Math.hypot(p[0] - x, p[1] - y)));
  if (w < 3) return;
  const at = (a, b) => [x + long.tx * a * w + long.nx * b * w, y + long.ty * a * w + long.ny * b * w];
  if (h > 9) m.box(...at(0.1, -0.15), z, 3.4, 2.8, 2.6, long.yaw, hex);
  for (let i = 0; i < 1 + (n % 3); i++) m.turned(...at(-0.45 + i * 0.02, -0.3 + i * (2.1 / w)), z, [[0.75, 0], [0.75, 1.3], [0.28, 1.6], [0.01, 1.62]], 7, n % 5 ? '#24272a' : '#d8d6cc'); // prettier-ignore
  if (n % 7 === 3 && w > 4.5) monsoon(m, long, at, w, z, n);
  else if (n % 9 === 1 && w > 5)
    for (let i = 0; i < 4; i++)
      m.quad(
        [...at(0.2 + i * 0.16, 0.6), z + 0.5],
        [...at(0.32 + i * 0.16, 0.6), z + 0.9],
        [...at(0.32 + i * 0.16, 0.1), z + 0.9],
        [...at(0.2 + i * 0.16, 0.1), z + 0.5],
        '#22344e',
      );
  else if (n % 23 === 5 && h > 15) {
    m.box(...at(0.4, 0.3), z, 0.5, 0.5, 9, 0, '#b8bcbc');
    for (const e of [-0.5, 0.5]) m.box(at(0.4, 0.3)[0] + e, at(0.4, 0.3)[1], z + 7, 0.25, 0.4, 2, 0, '#e4e6e4');
  }
  if (n % 4 === 2) m.dome(...at(0.5, -0.45), z + 0.6, 0.5, '#d9dad5', { n: 7, tall: 0.4, tip: 0.1 });
}
function monsoon(m, side, at, w, z, n) {
  const hex = pick(TARP, n >> 3);
  const q = (a, b, e) => [...at(a, b), z + e];
  m.quad(q(-0.6, 0.6, 2.5), q(0.6, 0.6, 2.5), q(0.6, 0, 3.6), q(-0.6, 0, 3.6), hex);
  m.quad(q(0.6, -0.6, 2.5), q(-0.6, -0.6, 2.5), q(-0.6, 0, 3.6), q(0.6, 0, 3.6), hex);
  m.quad(q(-0.6, 0, 3.55), q(0.6, 0, 3.55), q(0.6, 0.6, 2.45), q(-0.6, 0.6, 2.45), '#5c5f60');
  m.quad(q(0.6, 0, 3.55), q(-0.6, 0, 3.55), q(-0.6, -0.6, 2.45), q(0.6, -0.6, 2.45), '#5c5f60');
  for (const a of [-0.58, 0.58]) for (const b of [-0.58, 0.58]) m.box(...at(a, b), z, 0.12, 0.12, 2.6, side.yaw, '#77797a');
}
