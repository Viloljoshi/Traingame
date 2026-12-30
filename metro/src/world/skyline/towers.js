// Towers: homes, luxury flats, glass offices, the stone-faced ones of Hiranandani, twin spires, and those still going up.
import { KIND } from '../../kit/towerwalls.js';
import { inset, middle, ngon, sidesOf } from '../../kit/shell.js';

const CONCRETE = '#a7a39a';
const ROOF = '#8f8b83';
const DARK = '#3a3d3f';
const STEEL = '#c9ccc9';
const LONG = 8.5; // metres a side needs to carry a stack of balconies
const HIGH = 150;

/** what stands on every flat roof here: lift house, tanks, a mast */
export function roofs(m, P, z, r, hex, much = 1) {
  const [x, y] = middle(P);
  const S = sidesOf(P).sort((a, b) => b.L - a.L)[0];
  const w = Math.min(S.L * 0.34, 9);
  m.box(x, y, z, w, w * 0.7, 3.4 + (r % 3), S.yaw, hex);
  if (much < 1) return;
  const at = (a, b) => [x + S.tx * a - S.ty * b, y + S.ty * a + S.tx * b];
  for (let i = 0; i < 2 + (r % 3); i++) {
    const [a, b] = at((i - 1) * w * 0.9, w * 0.62);
    if (i % 2)
      m.turned(a, b, z, [[0.95, 0], [0.95, 1.9], [0.3, 2.2], [0.01, 2.2]], 8, '#25282a'); // prettier-ignore
    else m.box(a, b, z, 2.8, 2.2, 1.9, S.yaw, '#b9b4a8');
  }
  m.box(...at(w * 0.4, 0), z + 3.4, 0.14, 0.14, 5.5, 0, STEEL);
}
/** vertical stacks that stand out of the wall. @param {(side: object) => {n: number, wide: number, deep: number}|null} plan */
function stacks(m, P, z0, z1, kind, hex, o, plan) {
  for (const s of sidesOf(P)) {
    if (s.L < LONG) continue;
    const { n, wide, deep } = plan(s);
    for (let i = 0; i < n; i++) {
      const c = ((i + 0.5) / n) * s.L;
      const at = (a, d) => [s.p[0] + s.tx * a + s.nx * d, s.p[1] + s.ty * a + s.ny * d];
      const Q = [at(c - wide / 2, -0.2), at(c - wide / 2, deep), at(c + wide / 2, deep), at(c + wide / 2, -0.2)];
      const L = [Q[0], Q[3], Q[2], Q[1]].reverse();
      m.walls(L, z0, z1, kind, hex, { ...o, base: o.base });
      m.lid(L, z1, hex);
    }
  }
}
/** open frame over the roof, as builders like to finish their towers */
function pergola(m, P, z, h, hex) {
  const O = inset(P, 0.8);
  for (const s of sidesOf(O)) {
    for (let a = 0; a < s.L; a += 5.5) m.box(s.p[0] + s.tx * a, s.p[1] + s.ty * a, z, 0.55, 0.55, h, s.yaw, hex);
    m.box((s.p[0] + s.q[0]) / 2, (s.p[1] + s.q[1]) / 2, z + h, s.L + 0.6, 0.7, 0.7, s.yaw, hex);
  }
}
/** car parks and lobby in the lowest floors of a high tower */
function foot(m, b, high) {
  m.walls(inset(b.P, -0.5), b.z, b.z + high, 9, b.g, { seed: b.r }); // louvres
  m.ring(b.P, b.z + high, 0.9, 0.9, b.c);
}
export function res(m, b, fine) {
  const { P, z, h, r, c } = b;
  const top = z + h;
  const o = { base: z, seed: r };
  m.walls(P, z, top, KIND.HOMES, c, o).lid(P, top, ROOF);
  if (!fine) return;
  if (h > 60 && r > 0.35) foot(m, b, 3.1 * (2 + Math.floor(r * 3)));
  stacks(m, P, z + 6.2, top - 3.1 * (1 + Math.floor(r * 3)), KIND.HOMES, c, { base: z, seed: (r + 0.31) % 1 }, (s) => ({
    n: Math.max(1, Math.floor(s.L / 9)),
    wide: 3.5,
    deep: 1.3,
  }));
  m.ring(P, top, 1.1, 0.25, c);
  roofs(m, P, top, b.n, c);
  if (r > 0.6 || h > 100) pergola(m, P, top + 1.1, 3.6 + r * 3, r > 0.8 ? b.g : c);
}
export function lux(m, b, fine) {
  const { P, z, h, r, c } = b;
  const o = { base: z, seed: r };
  const tier = h > HIGH ? h * (0.86 + r * 0.07) : h;
  const Q = inset(P, 2.2);
  m.walls(P, z, z + tier, KIND.FLATS, c, o).lid(P, z + tier, ROOF);
  if (tier < h) m.walls(Q, z + tier, z + h, KIND.FLATS, c, o).lid(Q, z + h, ROOF);
  if (!fine) return;
  foot(m, b, 14);
  stacks(m, P, z + 16.5, z + tier - 3.3, KIND.FLATS, c, { base: z, seed: (r + 0.4) % 1 }, (s) => ({ n: Math.max(1, Math.floor(s.L / 13)), wide: 4.4, deep: 1.7 }));
  // white fins from the ground over the roof
  for (const s of sidesOf(P))
    if (s.L > 6) for (const a of [0.4, s.L - 0.4]) m.box(s.p[0] + s.tx * a + s.nx * 0.35, s.p[1] + s.ty * a + s.ny * 0.35, z + 14, 0.7, 1.2, tier - 11, s.yaw, c);
  pergola(m, tier < h ? Q : P, z + h, 6 + r * 5, c);
  roofs(m, tier < h ? Q : P, z + h, b.n, c);
}
export function glass(m, b, fine) {
  const { P, z, h, r, c } = b;
  const o = { base: z, seed: r };
  m.walls(P, z, z + h, KIND.CURTAIN, c, o).lid(P, z + h, ROOF);
  if (!fine) return;
  m.ring(P, z + 4.6, 0.5, 1.6, c); // canopy over the entrances
  m.ring(P, z + h, 1.3, 0.3, c);
  const big = sidesOf(P).sort((p, q) => q.L - p.L)[0];
  // a stone lift tower at one end
  if (big.L > 16) {
    const w = Math.min(7, big.L * 0.2);
    const a = r > 0.5 ? w / 2 : big.L - w / 2;
    m.box(big.p[0] + big.tx * a - big.nx * 1.5, big.p[1] + big.ty * a - big.ny * 1.5, z, w, 5, h + 5, big.yaw, c);
  }
  roofs(m, P, z + h, b.n, '#b3b6b6');
  if (h > HIGH) pergola(m, P, z + h + 1.3, 9, c);
}
/** cream stone, cornices, a drawn-in top with a pitched roof or a little temple */
export function neo(m, b, fine) {
  const { P, z, h, r, c, g } = b;
  const o = { base: z, seed: r };
  const steps = h > 40 ? [[0.8, 0], [0.92, 1.8], [1, 4]] : [[1, 0]]; // prettier-ignore
  let from = z;
  for (const [k, d] of steps) {
    const Q = inset(P, d);
    m.walls(Q, from, z + h * k, KIND.NEO, c, o).lid(Q, z + h * k, ROOF);
    if (fine) m.ring(Q, z + h * k - 0.7, 1.5, 0.8, g);
    from = z + h * k;
  }
  if (!fine) return;
  m.ring(P, z + 9.4, 0.9, 0.7, g);
  const [x, y] = middle(P);
  const top = z + h;
  if (r < 0.3) {
    const R = Math.min(
      9,
      inset(P, 4).reduce((s, p) => Math.min(s, Math.hypot(p[0] - x, p[1] - y)), 99),
    );
    m.walls(ngon(x, y, R * 0.8, 8), top, top + 4.5, KIND.NEO, c, o);
    m.turned(x, y, top + 4.5, [[R * 0.95, 0], [R * 0.5, 3.2], [0.1, 7.5]], 8, r < 0.15 ? '#4f8a72' : '#a4553d'); // prettier-ignore
  } else if (r < 0.6) {
    for (const p of inset(P, 5)) m.box(p[0], p[1], top, 0.8, 0.8, 5, 0, c);
    m.ring(inset(P, 5), top + 5, 1, 0.6, g);
  } else roofs(m, inset(P, 4), top, b.n, c);
}
/** the twin towers of Tardeo and their kin: white, stepping in, with a crown and a needle */
export function spire(m, b, fine) {
  const { P, z, h, r, c } = b;
  const o = { base: z, seed: r };
  const body = h * 0.8;
  const [x, y] = middle(P);
  const R = Math.min(19, Math.sqrt(sidesOf(P).reduce((s, e) => s + (e.p[0] * e.q[1] - e.q[0] * e.p[1]) / 2, 0) / 2.6));
  let from = z;
  for (const [k, q] of [
    [0.52, 1],
    [0.7, 0.9],
    [0.8, 0.8],
    [0.87, 0.6],
    [0.91, 0.4],
  ]) {
    // prettier-ignore
    const Q = ngon(x, y, R * q, 16, 0.2);
    m.walls(Q, from, z + h * k, KIND.FLATS, c, o).lid(Q, z + h * k, c);
    if (fine) m.ring(Q, z + h * k - 1, 2.4, 0.9, c);
    from = z + h * k;
  }
  m.turned(x, y, from, [[R * 0.36, 0], [R * 0.2, h * 0.04], [0.5, h * 0.055], [0.12, h * 0.09]], 10, b.g); // prettier-ignore
  if (!fine) return;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * Math.PI;
    m.box(x + Math.cos(a) * R, y + Math.sin(a) * R, z, 1.1, 1.5, body * 0.88, a, c);
  }
  foot(m, { ...b, P: ngon(x, y, R + 1.5, 16, 0.2) }, 12);
}
/** a carcass with sheets round the newest floors, a hoist and a crane */
export function site(m, b, fine) {
  const { P, z, h, r, c } = b;
  const o = { base: z, seed: r };
  const net = z + h * (0.62 + r * 0.16);
  m.walls(P, z, net, KIND.CARCASS, c, o)
    .walls(inset(P, -0.7), net, z + h - 3, KIND.NET, c, o)
    .lid(P, z + h - 3, CONCRETE);
  const S = sidesOf(P).sort((p, q) => q.L - p.L)[0];
  const [x, y] = [(S.p[0] + S.q[0]) / 2 + S.nx * 3.2, (S.p[1] + S.q[1]) / 2 + S.ny * 3.2];
  crane(m, x, y, z, h + 16 + r * 12, 34 + r * 14, r * 6.28, fine);
  if (!fine) return;
  for (const s of sidesOf(P))
    for (let a = 0; a < s.L; a += 5.2) m.box(s.p[0] + s.tx * a - s.nx * 0.5, s.p[1] + s.ty * a - s.ny * 0.5, z + h - 3, 0.6, 0.6, 3.4, s.yaw, CONCRETE);
  const [u, v] = [S.p[0] + S.tx * 4 + S.nx * 1.6, S.p[1] + S.ty * 4 + S.ny * 1.6];
  m.box(u, v, z, 1.4, 1.4, h, S.yaw, '#b88a2c');
  m.box(u + S.nx * 1.6, v + S.ny * 1.6, z + h * r, 1.6, 2.6, 2.6, S.yaw, '#d9a522');
}
function crane(m, x, y, z, h, arm, a, fine) {
  const hex = '#d8a21f';
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (d, e = 0) => [x + c * d, y + s * d, z + h + e];
  if (!fine) {
    m.box(x, y, z, 1.1, 1.1, h, a, hex);
    m.bar(at(-arm * 0.3), at(arm), 0.9, hex);
    return;
  }
  for (const [i, j] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) m.box(x + i, y + j, z, 0.2, 0.2, h, 0, hex); // prettier-ignore
  for (let q = 0; q < h - 3; q += 3) {
    m.bar([x - 0.8, y - 0.8, z + q], [x + 0.8, y - 0.8, z + q + 3], 0.1, hex);
    m.bar([x + 0.8, y + 0.8, z + q], [x - 0.8, y + 0.8, z + q + 3], 0.1, hex);
  }
  m.box(x, y, z + h, 1.9, 1.9, 2.2, a, '#e9e6da');
  m.bar(at(0, 2), at(0, 8), 0.5, hex);
  for (const e of [0, 1.3]) m.bar(at(0, 1 + e), at(arm, 1 + e * 0.6), 0.22, hex);
  for (let d = 0; d < arm; d += 2.4) m.bar(at(d, 1), at(d + 1.2, 2), 0.1, hex);
  m.bar(at(0, 1.4), at(-arm * 0.3, 1.4), 0.6, hex);
  m.box(...at(-arm * 0.27, -1), 3, 1.6, 2.6, a, DARK);
  m.bar(at(0, 8), at(arm * 0.7, 2), 0.09, DARK);
  m.bar(at(0, 8), at(-arm * 0.28, 1.6), 0.09, DARK);
  m.bar(at(arm * 0.6, 1), at(arm * 0.6, -h * 0.35), 0.07, DARK);
}
