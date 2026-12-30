// What the city itself puts on the pavement: bus shelters, boxes, bins, railings, planters; and banners, hoardings, dogs and flower pots.
import { BULB, PANEL, Shape } from './shape.js';

const STEEL = '#b4babd';
const RED = '#b3201c';
const LEAF = ['#4b7a35', '#5c8f3e', '#3b6a30', '#6fa048', '#557f3a'];
const TERRACOTTA = '#a5593a';

/** the red shelter of the city's buses, open towards the road at -y */
export function shelter(o) {
  const m = new Shape({ ...o, seed: 31 });
  const [l, w] = [2.9, 0.6];
  m.box(0, 0, 0, l * 2 + 0.2, w * 2 + 0.1, 0.1, 0, '#9c988e');
  for (const x of [-l, -l / 3, l / 3, l]) {
    m.column(x, w - 0.06, 0.1, 2.5, 0.045, 0.045, 7, STEEL);
    m.bar([x, w - 0.06, 2.46], [x, -w - 0.15, 2.62], 0.07, STEEL);
  }
  // roof with a red edge
  const roof = (y) => 2.66 + 0.1 * Math.cos((y / (w + 0.3)) * 1.4);
  const Y = [-w - 0.3, -0.3, 0.1, w + 0.1];
  for (let i = 0; i + 1 < Y.length; i++) {
    m.quad(
      [-l - 0.25, Y[i], roof(Y[i]) + 0.05],
      [l + 0.25, Y[i], roof(Y[i]) + 0.05],
      [l + 0.25, Y[i + 1], roof(Y[i + 1]) + 0.05],
      [-l - 0.25, Y[i + 1], roof(Y[i + 1]) + 0.05],
      RED,
    );
    m.lit(3, () =>
      m.quad([-l - 0.25, Y[i + 1], roof(Y[i + 1])], [l + 0.25, Y[i + 1], roof(Y[i + 1])], [l + 0.25, Y[i], roof(Y[i])], [-l - 0.25, Y[i], roof(Y[i])], '#d9d6cc'),
    );
  }
  m.box(0, -w - 0.3, 2.5, l * 2 + 0.5, 0.05, 0.36, 0, RED);
  m.board('stop', 0, -w - 0.33, 2.53, 3.2, 0.3, -1, PANEL);
  for (const x of [-l - 0.25, l + 0.25]) m.box(x, 0, 2.52, 0.05, w * 2 + 0.6, 0.3, 0, RED);
  // back: frosted glass between posters
  m.lit(3, () => m.box(0.95, w - 0.06, 0.55, 3.7, 0.025, 1.5, 0, '#a9bcbc'));
  m.box(-1.93, w - 0.05, 0.4, 1.36, 0.14, 1.86, 0, '#44484b');
  m.board('poster0', -1.93, w - 0.125, 0.46, 1.22, 1.74, -1, PANEL);
  m.board('poster4', -1.93, w + 0.025, 0.46, 1.22, 1.74, 1, PANEL);
  m.box(l + 0.02, 0.05, 0.4, 0.14, 1.1, 1.86, 0, '#44484b');
  m.print('poster2', [l + 0.095, -0.45, 0.46], [l + 0.095, 0.55, 0.46], [l + 0.095, 0.55, 2.2], [l + 0.095, -0.45, 2.2], PANEL);
  m.print('poster5', [l - 0.055, 0.55, 0.46], [l - 0.055, -0.45, 0.46], [l - 0.055, -0.45, 2.2], [l - 0.055, 0.55, 2.2], PANEL);
  // bench of steel tubes
  for (let k = 0; k < 4; k++) m.bar([-1.0, 0.12 + k * 0.1, 0.52], [2.4, 0.12 + k * 0.1, 0.52], 0.05, '#cfd4d6');
  for (const x of [-0.8, 0.7, 2.2]) m.bar([x, 0.27, 0.1], [x, 0.27, 0.5], 0.07, STEEL);
  m.lit(BULB, () => m.box(0.3, 0.1, 2.58, 3.2, 0.06, 0.04, 0, '#ffffff'));
  return m.done();
}
/** a post with the numbers of the buses */
export function stop(o) {
  const m = new Shape({ ...o, seed: 32 });
  m.column(0, 0, 0, 2.7, 0.035, 0.035, 7, RED);
  m.box(0, -0.24, 1.95, 0.04, 0.46, 0.7, 0, RED);
  for (const s of [1, -1])
    m.print('sign', [s * 0.025, -0.24 - s * 0.22, 1.96], [s * 0.025, -0.24 + s * 0.22, 1.96], [s * 0.025, -0.24 + s * 0.22, 2.63], [s * 0.025, -0.24 - s * 0.22, 2.63]);
  return m.done();
}
/** switch box of the electricity board */
export function feeder(o) {
  const m = new Shape({ ...o, seed: 33 });
  m.box(0, 0, 0, 1.3, 0.5, 0.2, 0, '#96928a');
  m.box(0, 0, 0.2, 1.18, 0.4, 1.15, 0, '#6f8278');
  m.box(0, 0, 1.35, 1.28, 0.5, 0.06, 0, '#5f7068');
  for (const x of [-0.2, 0.2]) m.box(x, -0.205, 0.26, 0.015, 0.01, 1.02, 0, '#3e4a45');
  m.box(-0.06, -0.21, 0.75, 0.03, 0.03, 0.14, 0, '#2c2f30');
  m.board('danger', 0.4, -0.212, 0.86, 0.26, 0.26, -1);
  m.board('banner1', -0.38, -0.212, 0.5, 0.32, 0.2, -1);
  for (let i = 0; i < 5; i++) m.box(-0.4, -0.206, 1.05 + i * 0.045, 0.24, 0.01, 0.02, 0, '#3e4a45');
  return m.done();
}
export function bins(o) {
  const m = new Shape({ ...o, seed: 34 });
  for (const [x, hex, lid] of [
    [-0.36, '#2f7a3c', '#25652f'],
    [0.36, '#2a5fa0', '#214e86'],
  ]) {
    m.hull([[x - 0.24, 0.08], [x + 0.24, 0.08], [x + 0.3, 0.95], [x - 0.3, 0.95]], (z) => 0.22 + z * 0.08, hex); // prettier-ignore
    m.hull([[x - 0.32, 0.95], [x + 0.32, 0.95], [x + 0.28, 1.04], [x - 0.28, 1.04]], () => 0.33, lid); // prettier-ignore
    m.wheel(x - 0.2, 0.24, 0.09, 0.05, { n: 8 });
    m.wheel(x + 0.2, 0.24, 0.09, 0.05, { n: 8 });
    m.box(x, -0.31, 0.5, 0.2, 0.02, 0.14, 0, '#e8e6df');
  }
  for (let i = 0; i < 4; i++) m.ball(-0.1 + m.R() * 1.1, -0.36 + m.R() * 0.1, 0.09, 0.12, i % 2 ? '#26282a' : '#c9c6bd', 5, 0.8);
  return m.done();
}
/** cloth between two bamboo poles */
export const banner = (k) => (o) => {
  const m = new Shape({ ...o, seed: 35 });
  for (const x of [-1.62, 1.62]) m.column(x, 0, 0, 2.95, 0.03, 0.025, 5, '#b08d57');
  m.board(`banner${k}`, 0, -0.03, 1.72, 3.16, 1.14, -1);
  m.board(`banner${k}`, 0, 0.0, 1.72, 3.16, 1.14, 1);
  return m.done();
};
/** a large board on one post that reaches over the edge of the road, printed on both faces */
export const hoarding = (k) => (o) => {
  const m = new Shape({ ...o, seed: 36 });
  const [y0, y1, z, h] = [-3.9, 1.7, 6.3, 2.8];
  m.box(0, 0, 0, 0.9, 0.9, 0.35, 0, '#9c988e');
  m.column(0, 0, 0.3, z, 0.19, 0.16, 10, '#7d8588');
  m.bar([0, y0 + 0.2, z - 0.12], [0, y1 - 0.2, z - 0.12], 0.22, '#6d7578');
  m.box(0, (y0 + y1) / 2, z, 0.22, y1 - y0, h, 0, '#4a4f52');
  for (const s of [1, -1]) {
    const [a, b] = s > 0 ? [y0 + 0.08, y1 - 0.08] : [y1 - 0.08, y0 + 0.08];
    const name = `hoarding${s > 0 ? k : (k + 1) % 4}`;
    m.print(name, [s * 0.12, a, z + 0.08], [s * 0.12, b, z + 0.08], [s * 0.12, b, z + h - 0.08], [s * 0.12, a, z + h - 0.08], PANEL);
    for (let i = 0; i < 4; i++) {
      const y = y0 + 0.7 + i * 1.4;
      m.bar([s * 0.1, y, z + h], [s * 0.85, y, z + h + 0.18], 0.035, '#8b9295');
      m.lit(BULB, () => m.box(s * 0.85, y, z + h + 0.1, 0.14, 0.26, 0.08, 0, '#f4f1e6'));
    }
  }
  return m.done();
};
/** a street dog asleep */
export function dog(o) {
  const m = new Shape({ ...o, seed: 37 });
  m.dyed(() => {
    m.hull([[-0.32, 0.02], [0.24, 0.02], [0.32, 0.14], [0.2, 0.24], [-0.2, 0.25], [-0.36, 0.14]], (z) => 0.13 - Math.abs(z - 0.1) * 0.3, '#ffffff'); // prettier-ignore
    m.ball(0.4, 0.05, 0.1, 0.09, '#ffffff', 7, 0.85);
    m.bar([0.44, 0.08, 0.08], [0.56, 0.12, 0.06], 0.075, '#e6e0d6');
    for (const s of [0.0, 0.1]) m.quad([0.36, s, 0.16], [0.42, s, 0.16], [0.39, s + 0.02, 0.23], [0.39, s + 0.02, 0.23], '#b9a894');
    for (const [x, y] of [[0.16, -0.1], [0.2, -0.2], [-0.22, -0.12], [-0.16, -0.22]]) m.bar([x, y + 0.04, 0.05], [x + 0.2, y - 0.1, 0.035], 0.045, '#e6e0d6'); // prettier-ignore
    m.bar([-0.34, 0, 0.09], [-0.46, -0.16, 0.03], 0.035, '#e6e0d6');
  });
  m.ball(0.56, 0.12, 0.065, 0.025, '#1b1a19', 5);
  return m.done();
}
/** pots with plants, as people set them outside their shops */
export function pots(o) {
  const m = new Shape({ ...o, seed: 38 });
  for (let i = 0; i < 5; i++) {
    const [x, r] = [-0.96 + i * 0.48, 0.13 + m.R() * 0.04];
    m.column(x, 0, 0, 0.3, r * 0.75, r, 9, i % 3 === 2 ? '#d8d3c6' : TERRACOTTA);
    m.disc(x, 0, 0.27, r * 0.95, 8, '#4a3a2c');
    m.bush(x, 0, 0.26, 0.2, 0.34 + m.R() * 0.4, m.fine ? 34 : 9, i % 2 ? LEAF : [...LEAF, '#c23b6a'], 0.09);
  }
  return m.done();
}
/** two metres of the railing that keeps people off the road */
export function rail(o) {
  const m = new Shape({ ...o, seed: 39 });
  const yellow = '#c7a42a';
  for (const x of [-0.98, 0]) m.box(x, 0, 0, 0.07, 0.07, 1.05, 0, '#3f4a44');
  for (const z of [0.3, 1.0]) m.bar([-1, 0, z], [1, 0, z], 0.05, yellow);
  if (m.fine) for (let i = 0; i < 11; i++) m.bar([-0.9 + i * 0.18, 0, 0.3], [-0.9 + i * 0.18, 0, 1.0], 0.02, '#3f4a44');
  else m.bar([-1, 0, 0.65], [1, 0, 0.65], 0.05, '#3f4a44');
  return m.done();
}
/** bed of bushes between two columns of the viaduct */
export const planter = (k) => (o) => {
  const m = new Shape({ ...o, seed: 40 + k });
  const [l, w, h] = [2.8, 0.92, 0.5];
  for (let i = 0; i < 14; i++) for (const s of [1, -1]) m.box(-l + 0.2 + i * 0.4, s * (w - 0.07), 0, 0.4, 0.14, h, 0, i % 2 ? '#c9a21d' : '#26272a');
  for (const s of [1, -1]) m.box(s * (l - 0.07), 0, 0, 0.14, w * 2 - 0.28, h, 0, '#c9a21d');
  m.quad([-l + 0.1, -w + 0.1, h - 0.06], [l - 0.1, -w + 0.1, h - 0.06], [l - 0.1, w - 0.1, h - 0.06], [-l + 0.1, w - 0.1, h - 0.06], '#54402e');
  const bloom = [
    ['#c2356f', '#d24f84'],
    ['#e08a2a', '#e6b23a'],
    ['#e9e4d8', '#d8a0b8'],
  ][k % 3];
  const n = m.fine ? 95 : 22;
  for (let i = 0; i < 4; i++) {
    const [x, tall] = [-2.1 + i * 1.4 + (m.R() - 0.5) * 0.3, 0.55 + m.R() * 0.75];
    m.bush(x, 0, h - 0.1, 0.72, tall, n, (i + k) % 3 ? LEAF : [...LEAF, ...bloom, ...bloom], 0.2);
  }
  return m.done();
};
