// Landmarks that are not towers: the old stone buildings, malls, hospitals and colleges, places of worship, stadiums.
import { KIND } from '../../kit/towerwalls.js';
import { inset, middle, ngon, sidesOf } from '../../kit/shell.js';
import { roofs } from './towers.js';

const ROOF = '#96918a';
const TILE = '#a4553d';
const BIG = 900; // square metres from which a building has more than one of its towers
const areaOf = (P) => Math.abs(sidesOf(P).reduce((s, e) => s + (e.p[0] * e.q[1] - e.q[0] * e.p[1]) / 2, 0));
const longest = (P) => sidesOf(P).sort((a, b) => b.L - a.L)[0];

export function mall(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  const o = { base: z, seed: r };
  m.walls(P, z, z + h, KIND.MALL, c, o).lid(P, z + h, ROOF);
  if (!fine) return;
  m.ring(P, z + 4.9, 0.6, 2.2, g);
  m.ring(P, z + h, 1.4, 0.2, c);
  const [x, y] = middle(P);
  const L = longest(P);
  const w = Math.min(26, L.L * 0.4);
  m.box(x, y, z + h, w, w * 0.4, 2.4, L.yaw, '#9fc0c8'); // skylight over the hall
  for (let i = -2; i < 3; i++) m.box(x + L.tx * i * 7 + L.nx * w * -0.36, y + L.ty * i * 7 + L.ny * w * -0.36, z + h, 3.4, 2.4, 2.2, L.yaw, '#c4c6c3');
  // a tower of the second colour beside the entrance
  const s = b.front;
  if (s.L > 18) m.box(s.p[0] + s.tx * s.L * 0.3 + s.nx * 0.6, s.p[1] + s.ty * s.L * 0.3 + s.ny * 0.6, z, 7, 3, h + 5, s.yaw, g);
}
export function slab(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  m.walls(P, z, z + h, KIND.RIBBON, c, { base: z, seed: r }).lid(P, z + h, ROOF);
  if (!fine) return;
  m.ring(P, z + h, 1, 0.25, c);
  roofs(m, P, z + h, b.n, c);
  const s = b.front;
  if (s.L < 9) return;
  const at = (a, d) => [s.p[0] + s.tx * a + s.nx * d, s.p[1] + s.ty * a + s.ny * d];
  m.box(...at(s.L * 0.3, 0.4), z, Math.min(5, s.L * 0.18), 3.2, h + 3.4, s.yaw, r > 0.5 ? g : c); // stairs
  m.box(...at(s.L * 0.5, 2.2), z + 3.3, 7, 4.6, 0.4, s.yaw, c); // porch
  for (const q of [-3, 3]) m.box(...at(s.L * 0.5 + q, 4), z, 0.45, 0.45, 3.3, s.yaw, c);
}
/** domed corner towers and a great dome over the middle, as on the corporation and the railway terminus */
export function stone(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  const o = { base: z, seed: r };
  m.walls(P, z, z + h * 0.7, KIND.STONE, c, o).lid(P, z + h * 0.7, TILE);
  m.ring(P, z + h * 0.7, 1.2, 0.5, g);
  const s = b.front;
  const tower = (x, y, R, high) => {
    m.walls(ngon(x, y, R, 8, 0.39), z, z + high, KIND.STONE, c, o);
    m.ring(ngon(x, y, R, 8, 0.39), z + high, 1, 0.5, g);
    m.walls(ngon(x, y, R * 0.86, 8, 0.39), z + high + 1, z + high + 1 + R, KIND.STONE, c, o);
    m.dome(x, y, z + high + 1 + R, R * 0.92, g, { tall: 1.25, tip: 0.6 });
  };
  const at = (a, d) => [s.p[0] + s.tx * a + s.nx * d, s.p[1] + s.ty * a + s.ny * d];
  tower(...at(s.L / 2, -3), Math.min(8, s.L * 0.13), h * 1.25);
  if (!fine) return;
  for (const p of sidesOf(P).filter((e) => e.L > 14)) tower(p.p[0], p.p[1], Math.min(3.6, p.L * 0.1), h * 0.84);
  for (const e of sidesOf(P)) for (let a = 6; a < e.L - 5; a += 8) m.turned(e.p[0] + e.tx * a, e.p[1] + e.ty * a, z + h * 0.7 + 1.2, [[0.7, 0], [0.6, 1.4], [0.05, 3.4]], 6, g); // prettier-ignore
}
export function hall(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  m.walls(P, z, z + h, KIND.STONE, c, { base: z, seed: r }).lid(P, z + h, TILE);
  m.ring(P, z + h, 1.2, 0.8, g);
  if (!fine) return;
  const s = b.front;
  const n = Math.min(8, Math.floor(s.L / 4));
  const at = (a, d) => [s.p[0] + s.tx * a + s.nx * d, s.p[1] + s.ty * a + s.ny * d];
  const from = s.L / 2 - (n - 1) * 1.9;
  for (let i = 0; i < n; i++) m.turned(...at(from + i * 3.8, 4), z + 2, [[0.75, 0], [0.62, h - 4]], 10, c); // prettier-ignore
  m.box(...at(s.L / 2, 2.4), z + h - 2, n * 3.8 + 1, 5.4, 2.4, s.yaw, g);
  for (let i = 0; i < 6; i++) m.box(...at(s.L / 2, 4 + i * 0.5), z, n * 3.8 + 2, 5 - i * 0.2, 2 - i * 0.33, s.yaw, c);
}
/** a cinema under a great white dome */
export function dome(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  const [x, y] = middle(P);
  const R = Math.min(h * 0.95, Math.sqrt(areaOf(P)) * 0.42);
  m.walls(P, z, z + 9, KIND.MALL, g, { base: z, seed: r }).lid(P, z + 9, ROOF);
  m.dome(x, y, z + 6, R, c, { n: 26, tall: 0.95, tip: 0.02 });
  if (fine) m.ring(P, z + 9, 1, 0.3, c);
}
export function temple(m, b, fine) {
  const { P, z, h, c, g } = b;
  const [x, y] = middle(P);
  const R = Math.max(1.8, Math.min(6, Math.sqrt(areaOf(P)) * 0.3));
  const base = Math.min(h * 0.45, 5);
  m.walls(P, z, z + base, 0, c, { base: z, seed: b.r }).lid(P, z + base, c);
  // the curved spire over the shrine
  const tall = Math.max(6, R * 2.6);
  m.turned(x, y, z + base, [[R, 0], [R * 0.98, tall * 0.2], [R * 0.86, tall * 0.45], [R * 0.62, tall * 0.7], [R * 0.34, tall * 0.88], [R * 0.46, tall * 0.9], [R * 0.42, tall * 0.96], [0.1, tall]], 12, g, 0.2); // prettier-ignore
  m.turned(x, y, z + base + tall, [[0.35, 0], [0.45, 0.5], [0.05, 1.3]], 8, '#d9a72c'); // prettier-ignore
  if (!fine) return;
  m.ring(P, z + base, 0.6, 0.4, g);
  m.bar([x, y, z + base + tall], [x, y, z + base + tall + 4], 0.09, '#8a7a5a');
  m.quad([x, y, z + base + tall + 4], [x + 1.6, y, z + base + tall + 3.5], [x, y, z + base + tall + 3], [x, y, z + base + tall + 3], '#e8761f');
  for (const p of inset(P, R * 0.3)) m.turned(p[0], p[1], z + base, [[R * 0.3, 0], [R * 0.27, tall * 0.2], [0.06, tall * 0.42]], 8, g); // prettier-ignore
}
export function mosque(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  const o = { base: z, seed: r };
  const A = areaOf(P);
  const R = Math.max(1.8, Math.min(6.5, Math.sqrt(A) * 0.23));
  const [x, y] = middle(P);
  m.walls(P, z, z + h, KIND.NEO, c, o).lid(P, z + h, c);
  m.walls(ngon(x, y, R, 12), z + h, z + h + R * 0.5, -1, c);
  m.dome(x, y, z + h + R * 0.5, R * 1.05, g, { n: 18, tall: 1.12, tip: 0.35 });
  const s = b.front;
  for (const a of A > 160 ? [0.6, s.L - 0.6] : [0.6]) {
    const [u, v] = [s.p[0] + s.tx * a, s.p[1] + s.ty * a];
    const tall = h * 1.5 + 7;
    m.turned(u, v, z, [[1.15, 0], [1, tall * 0.62], [1.7, tall * 0.64], [1.7, tall * 0.68], [0.85, tall * 0.68], [0.75, tall * 0.9]], 10, c); // prettier-ignore
    m.dome(u, v, z + tall * 0.9, 0.95, g, { n: 10, tall: 1.4, tip: 0.8 });
  }
  if (!fine) return;
  m.ring(P, z + h, 0.9, 0.35, g);
  for (const e of sidesOf(P)) for (let a = 1.4; a < e.L; a += 1.4) m.box(e.p[0] + e.tx * a, e.p[1] + e.ty * a, z + h + 0.9, 0.6, 0.3, 0.8, e.yaw, c);
}
export function church(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  const o = { base: z, seed: r };
  const L = longest(P);
  const [x, y] = middle(P);
  const wide = areaOf(P) / Math.max(L.L, 1);
  m.walls(P, z, z + h * 0.7, KIND.STONE, c, o).lid(P, z + h * 0.7, g);
  // pitched roof along the longest side
  const at = (a, d, e) => [x + L.tx * a + L.nx * d, y + L.ty * a + L.ny * d, z + h * 0.7 + e];
  const [l, w, up] = [L.L * 0.48, wide * 0.46, wide * 0.36];
  m.quad(at(-l, w, 0), at(l, w, 0), at(l, 0, up), at(-l, 0, up), g);
  m.quad(at(l, -w, 0), at(-l, -w, 0), at(-l, 0, up), at(l, 0, up), g);
  for (const e of [-l, l]) m.quad(at(e, w * Math.sign(e), 0), at(e, -w * Math.sign(e), 0), at(e, 0, up), at(e, 0, up), c);
  const t = Math.min(4.6, wide * 0.32);
  for (const e of areaOf(P) > BIG / 3 ? [-1, 1] : [0]) {
    const p = at(l, e * w * 0.72, 0);
    m.box(p[0], p[1], z, t, t, h * 1.35, L.yaw, c);
    m.turned(p[0], p[1], z + h * 1.35, [[t * 0.72, 0], [t * 0.3, t * 1.1], [0.05, t * 2]], 4, g, L.yaw + Math.PI / 4); // prettier-ignore
    if (!fine) continue;
    m.box(p[0], p[1], z + h * 1.35 + t * 2, 0.16, 0.16, 1.8, L.yaw, '#f1efe8');
    m.box(p[0], p[1], z + h * 1.35 + t * 2 + 1.1, 0.16, 1, 0.16, L.yaw, '#f1efe8');
  }
}
/** raked stands round a pitch, a roof on arms, four light masts */
export function bowl(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  const [x, y] = middle(P);
  const R = Math.sqrt(areaOf(P) / Math.PI);
  const n = P.length < 12 ? 40 : 0;
  const O = n ? ngon(x, y, R, n) : P;
  const at = (k) => O.map((p) => [x + (p[0] - x) * k, y + (p[1] - y) * k]);
  m.walls(O, z, z + h * 0.8, KIND.RIBBON, c, { base: z, seed: r });
  const [I, T] = [at(0.6), at(0.8)];
  O.forEach((p, i) => {
    const j = (i + 1) % O.length;
    m.quad([...I[i], z + 1.5], [...O[i], z + h * 0.8], [...O[j], z + h * 0.8], [...I[j], z + 1.5].slice(), i % 5 ? g : c);
    m.quad([...T[i], z + h], [...O[i], z + h * 0.92], [...O[j], z + h * 0.92], [...T[j], z + h], '#eceeec');
    m.quad([...O[i], z + h * 0.92], [...T[i], z + h], [...T[j], z + h], [...O[j], z + h * 0.92], '#c9cccb');
    if (fine) m.bar([...O[i], z + h * 0.7], [...T[i], z + h], 0.4, '#dfe1df');
  });
  m.lid(I, z + 0.4, '#5f8f47');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 2 * Math.PI + 0.6;
    const [u, v] = [x + Math.cos(a) * R * 1.04, y + Math.sin(a) * R * 1.04];
    m.box(u, v, z, 1.3, 1.3, h * 1.9, a, '#cfd2d1');
    m.box(u, v, z + h * 1.9, 1, 8, 5, a, '#f2f3ee');
  }
}
