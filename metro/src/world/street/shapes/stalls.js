// What is sold on the pavement: carts and kiosks. The buyers stand at +y; kiosks and cloths against the houses are open towards the road, at -y.
import { BULB, DARK, Shape, WARM } from './shape.js';

const STEEL = '#b9bfc3';
const WOOD = '#7d5a3a';
const BAMBOO = '#b08d57';
const ORANGE = ['#e8801e', '#ee9427', '#dd6d18'];
const APPLE = ['#b3202a', '#c43431', '#a81d25'];
const LIME = ['#8fae3a', '#a4bd45'];
const TOMATO = ['#c8301f', '#d6402a'];
const ONION = ['#9c4a68', '#8a3f5b', '#ad5f7b'];
const POTATO = ['#b7925c', '#a7834f'];
const GREENS = ['#3f7a34', '#4f8f3b', '#2f6630'];
const MARIGOLD = ['#f0901a', '#f4b41c', '#ee7c12'];

const stall = (o, seed) => new Shape({ ...o, light: WARM, seed });
/** a bulb on a wire */
const bulb = (m, x, y, z, from = z + 0.25) => {
  m.lit(DARK, () => m.bar([x, y, z + 0.05], [x, y, from], 0.012, '#222'));
  m.lit(BULB, () => m.ball(x, y, z, 0.05, '#fff3d6', 6, 1.25));
};
/** four posts and a cloth over them, higher towards the buyers */
function awning(m, l, w, low, high, post = BAMBOO) {
  for (const [x, y, h] of [[-l, -w, low], [l, -w, low], [l, w, high], [-l, w, high]]) m.column(x, y, 0, h, 0.022, 0.02, 5, post); // prettier-ignore
  m.dyed(() => m.tarp([-l - 0.12, -w - 0.15, low], [l + 0.12, -w - 0.15, low], [l + 0.12, w + 0.3, high + 0.06], [-l - 0.12, w + 0.3, high + 0.06]));
}
/** the hand cart with four bicycle wheels on which fruit is sold all over the city */
function thela(m, l = 1.0, w = 0.44) {
  for (const x of [-l + 0.3, l - 0.3]) for (const y of [-w + 0.02, w - 0.02]) m.wheel(x, y, 0.27, 0.04, { spokes: m.fine ? 8 : 0, hub: '#9aa0a3' });
  for (const x of [-l + 0.3, l - 0.3]) m.bar([x, -w, 0.27], [x, w, 0.27], 0.04, '#5b4a3a');
  for (const y of [-w + 0.1, w - 0.1]) m.bar([-l + 0.1, y, 0.6], [l - 0.1, y, 0.6], 0.06, WOOD);
  for (const x of [-l + 0.3, l - 0.3]) for (const y of [-w + 0.1, w - 0.1]) m.bar([x, y, 0.27], [x, y, 0.62], 0.05, WOOD);
  m.box(0, 0, 0.63, l * 2, w * 2, 0.07, 0, '#8d6b47');
  for (const y of [-w, w]) m.box(0, y, 0.68, l * 2, 0.03, 0.1, 0, WOOD);
  for (const x of [-l, l]) m.box(x, 0, 0.68, 0.03, w * 2, 0.1, 0, WOOD);
  m.bar([l, -w + 0.05, 0.68], [l + 0.22, -w + 0.05, 0.86], 0.035, WOOD);
  m.bar([l, w - 0.05, 0.68], [l + 0.22, w - 0.05, 0.86], 0.035, WOOD);
  m.bar([l + 0.22, -w + 0.05, 0.86], [l + 0.22, w - 0.05, 0.86], 0.035, WOOD);
}
const scales = (m, x, y, z) => {
  m.box(x, y, z, 0.26, 0.26, 0.08, 0, '#d8dadb');
  m.box(x, y, z + 0.1, 0.24, 0.24, 0.015, 0, STEEL);
};
export function fruit(o) {
  const m = stall(o, 11);
  thela(m);
  m.heap(-0.72, 0, 0.7, 0.46, 0.72, 0.045, ORANGE);
  m.heap(-0.2, 0.02, 0.7, 0.46, 0.72, 0.046, APPLE);
  m.heap(0.28, -0.02, 0.7, 0.4, 0.7, 0.05, LIME);
  // bananas hang from a bar
  m.bar([-0.9, -0.36, 0.7], [-0.9, -0.36, 1.55], 0.03, BAMBOO);
  m.bar([0.55, -0.36, 0.7], [0.55, -0.36, 1.55], 0.03, BAMBOO);
  m.bar([-0.95, -0.36, 1.53], [0.6, -0.36, 1.53], 0.03, BAMBOO);
  for (let i = 0; i < (m.fine ? 5 : 2); i++)
    for (let k = 0; k < 5; k++) m.bar([-0.75 + i * 0.28 + k * 0.03, -0.36, 1.5], [-0.8 + i * 0.28 + k * 0.05, -0.3, 1.27], 0.035, k % 2 ? '#e2c229' : '#d3b31f');
  scales(m, 0.76, 0.1, 0.7);
  m.shade(0.55, -0.2, 2.02, 1.18, 0.42);
  bulb(m, -0.2, -0.34, 1.42, 1.53);
  return m.done();
}
export function veg(o) {
  const m = stall(o, 12);
  thela(m);
  m.heap(-0.78, 0.18, 0.7, 0.36, 0.36, 0.038, TOMATO);
  m.heap(-0.78, -0.22, 0.7, 0.36, 0.36, 0.04, ONION);
  m.heap(-0.36, 0.18, 0.7, 0.36, 0.36, 0.042, POTATO);
  for (let i = 0; i < 7; i++) m.bar([-0.52 + i * 0.05, -0.4, 0.74], [-0.5 + i * 0.05, -0.05, 0.76], 0.04, i % 2 ? '#5c3a78' : '#6a4488');
  m.bush(0.06, 0.02, 0.68, 0.24, 0.26, m.fine ? 46 : 14, GREENS, 0.09);
  m.bush(0.44, 0.04, 0.68, 0.22, 0.24, m.fine ? 46 : 14, ['#6fa04a', '#88b35a', '#4f8f3b'], 0.09);
  for (let i = 0; i < 8; i++) m.ball(0.7 + (i % 3) * 0.1, -0.3 + Math.floor(i / 3) * 0.13, 0.75, 0.05, '#e8e4d2', 5);
  scales(m, 0.8, 0.25, 0.7);
  awning(m, 0.98, 0.42, 1.92, 2.08);
  bulb(m, 0.1, 0.1, 1.68, 1.95);
  return m.done();
}
export function coconut(o) {
  const m = stall(o, 13);
  thela(m);
  m.heap(-0.35, 0, 0.7, 1.15, 0.8, 0.095, ['#5f8f3a', '#6f9c40', '#4f7f34', '#86a34a']);
  m.box(0.6, 0.05, 0.7, 0.3, 0.3, 0.2, 0.2, '#6b4a30');
  m.bar([0.5, 0.05, 0.93], [0.82, 0.12, 0.94], 0.03, '#aeb4b8');
  for (let i = 0; i < 9; i++) m.ball(-0.9 + m.R() * 1.7, -0.3 + m.R() * 0.5, 0.08, 0.09, i % 2 ? '#8a8a4a' : '#a8a068', 5, 0.8);
  m.shade(0.4, -0.25, 2.0, 1.1, 0.4, '#e9e4d6');
  m.board('board3', -0.1, 0.46, 0.36, 1.1, 0.26, 1);
  bulb(m, 0.2, -0.2, 1.75, 2.1);
  return m.done();
}
/** steel counter on small wheels with cupboards below */
function counter(m, l, w, name) {
  m.box(0, 0, 0.2, l * 2, w * 2, 0.66, 0, STEEL);
  m.box(0, 0, 0.86, l * 2 + 0.08, w * 2 + 0.08, 0.04, 0, '#d3d7d9');
  m.board(name, 0, w + 0.012, 0.3, l * 1.85, 0.46, 1);
  for (const x of [-l + 0.22, l - 0.22]) for (const y of [-w + 0.05, w - 0.05]) m.wheel(x, y, 0.16, 0.05, { n: 8 });
}
/** glass case for what is fried or cut */
function glassCase(m, x, y, l, w, h, fill) {
  const z = 0.9;
  for (const u of [-1, 1]) for (const v of [-1, 1]) m.bar([x + (u * l) / 2, y + (v * w) / 2, z], [x + (u * l) / 2, y + (v * w) / 2, z + h], 0.022, '#cfd4d6');
  m.box(x, y, z + h, l + 0.03, w + 0.03, 0.02, 0, '#cfd4d6');
  m.box(x, y, z + h / 2, l, w, 0.012, 0, '#c4d2d6');
  fill(z + 0.01);
  fill(z + h / 2 + 0.02);
}
/** gas ring with a deep pan */
function pan(m, x, y, fill) {
  m.box(x, y, 0.9, 0.36, 0.36, 0.1, 0, '#2d2f31');
  m.column(x, y, 1.0, 1.13, 0.13, 0.23, 10, '#3a3a3a');
  m.disc(x, y, 1.1, 0.215, 10, '#b57a1e');
  for (let i = 0; i < (m.fine ? 7 : 2); i++) m.ball(x + Math.cos(i * 0.9) * 0.12 * (i ? 1 : 0), y + Math.sin(i * 0.9) * 0.12 * (i ? 1 : 0), 1.12, 0.04, fill, 5);
}
export function snack(o) {
  const m = stall(o, 14);
  counter(m, 0.92, 0.4, 'board0');
  glassCase(m, -0.5, 0.12, 0.72, 0.4, 0.46, (z) => m.heap(-0.5, 0.12, z, 0.6, 0.3, 0.038, ['#c98a2b', '#b87822', '#d69a3a']));
  pan(m, 0.18, -0.08, '#d1912d');
  // bread in trays and plates
  for (let k = 0; k < 3; k++) m.box(0.66, -0.1, 0.9 + k * 0.1, 0.36, 0.42, 0.075, 0, k % 2 ? '#d9a865' : '#cf9a55');
  m.drum(0.64, 0.24, 0.9, 0.08, 0.08, 0.16, 8, '#e8e8e4');
  m.drum(0.42, 0.28, 0.9, 0.05, 0.05, 0.12, 6, '#3f8f3a', '#2f6f2e');
  m.drum(0.28, 0.3, 0.9, 0.05, 0.05, 0.12, 6, '#b3301f', '#8f2417');
  m.lit(DARK, () => m.drum(-1.05, -0.1, 0, 0.15, 0.15, 0.5, 8, '#b3241d'));
  awning(m, 0.95, 0.4, 2.0, 2.2, '#9aa0a3');
  m.board('board0', 0, 0.56, 1.86, 1.7, 0.36, 1);
  bulb(m, -0.35, 0.1, 1.72, 2.05);
  bulb(m, 0.45, 0.1, 1.72, 2.05);
  return m.done();
}
export function chai(o) {
  const m = stall(o, 15);
  for (const x of [-0.75, 0.75]) for (const y of [-0.33, 0.33]) m.bar([x, y, 0], [x, y, 0.8], 0.05, WOOD);
  m.box(0, 0, 0.8, 1.7, 0.78, 0.05, 0, '#8d6b47');
  m.box(0, 0, 0.3, 1.5, 0.6, 0.03, 0, '#7a5c3c');
  m.board('board1', 0, 0.4, 0.42, 1.55, 0.36, 1);
  m.box(-0.42, -0.05, 0.85, 0.5, 0.36, 0.13, 0, '#3a3d40');
  // kettle and milk pan
  m.drum(-0.54, -0.05, 0.98, 0.12, 0.09, 0.17, 10, '#c3c8ca');
  m.bar([-0.44, -0.05, 1.05], [-0.33, -0.05, 1.15], 0.03, '#c3c8ca');
  m.drum(-0.27, -0.05, 0.98, 0.12, 0.13, 0.12, 10, '#aab0b2', '#a8743e');
  for (let i = 0; i < 12; i++) m.drum(0.0 + (i % 6) * 0.075, 0.2 + Math.floor(i / 6) * 0.08, 0.85, 0.024, 0.03, 0.075, 6, i % 3 ? '#b07a45' : '#cfe0df', '#a0602c');
  for (let i = 0; i < 4; i++) m.drum(0.18 + i * 0.17, -0.2, 0.85, 0.07, 0.07, 0.24, 8, ['#d8b27a', '#c9a06a', '#e2c28e', '#b98a55'][i], '#b3241d');
  m.lit(DARK, () => {
    m.drum(0.45, -0.1, 0.0, 0.17, 0.19, 0.28, 9, '#2a63a8', '#4b7fae');
    m.drum(-0.5, -0.1, 0.0, 0.14, 0.14, 0.29, 8, '#b3241d');
  });
  awning(m, 0.85, 0.38, 1.95, 2.12);
  bulb(m, 0, 0.05, 1.68, 1.98);
  return m.done();
}
export function juice(o) {
  const m = stall(o, 16);
  counter(m, 1.02, 0.4, 'board2');
  glassCase(m, 0.58, 0.14, 0.76, 0.38, 0.4, (z) => m.heap(0.58, 0.14, z, 0.66, 0.28, 0.046, z > 1.05 ? ORANGE : ['#d9b13a', '#e0bf4a']));
  // press with its wheel, and the cane that waits beside it
  m.box(-0.5, 0, 0.9, 0.4, 0.36, 0.46, 0, '#2f7a4a');
  for (const z of [1.02, 1.2]) m.bar([-0.72, 0.19, z], [-0.28, 0.19, z], 0.09, '#c9ced0');
  for (let i = 0; i < 8; i++) m.bar([-0.76, -0.12, 1.12], [-0.76 + Math.cos(i * 0.785) * 0.22, -0.12, 1.12 + Math.sin(i * 0.785) * 0.22], 0.025, '#a8322a');
  for (let i = 0; i < (m.fine ? 9 : 3); i++)
    m.bar([-1.0 + i * 0.035, -0.3, 0.04], [-0.98 + i * 0.045, -0.42 + (i % 3) * 0.02, 1.95 + (i % 4) * 0.08], 0.035, i % 2 ? '#7f8f3a' : '#6a5a48');
  for (let i = 0; i < 5; i++) m.drum(-0.16 + i * 0.09, 0.28, 0.9, 0.028, 0.035, 0.13, 6, i % 2 ? '#e79a2c' : '#c8d36a');
  awning(m, 1.0, 0.4, 2.02, 2.22, '#9aa0a3');
  m.board('board2', 0, 0.56, 1.88, 1.8, 0.36, 1);
  for (let i = 0; i < (m.fine ? 7 : 0); i++) m.ball(-0.9 + i * 0.3, 0.38, 1.86, 0.045, ORANGE[i % 3], 5);
  bulb(m, 0, 0.1, 1.74, 2.05);
  return m.done();
}
export function flowers(o) {
  const m = stall(o, 17);
  m.box(0, 0, 0.55, 1.45, 0.66, 0.05, 0, '#7a5c3c');
  for (const x of [-0.65, 0.65]) for (const y of [-0.28, 0.28]) m.bar([x, y, 0], [x, y, 0.55], 0.045, WOOD);
  m.dyed(() => m.quad([0.74, 0.335, 0.1], [-0.74, 0.335, 0.1], [-0.74, 0.335, 0.6], [0.74, 0.335, 0.6], '#ffffff'));
  for (const [x, hexes] of [
    [-0.48, MARIGOLD],
    [0, ['#f3efe2', '#e9e2cf']],
    [0.48, ['#b51f3a', '#c93350']],
  ]) {
    m.column(x, 0, 0.6, 0.7, 0.17, 0.22, 9, '#9a7446');
    m.heap(x, 0, 0.66, 0.34, 0.34, 0.036, hexes);
  }
  for (const x of [-0.72, 0.72]) m.column(x, 0.1, 0, 1.75, 0.02, 0.02, 5, BAMBOO);
  m.bar([-0.72, 0.1, 1.72], [0.72, 0.1, 1.72], 0.025, BAMBOO);
  // garlands
  for (let i = 0; i < 9; i++)
    for (let k = 0; k < (m.fine ? 11 : 1); k++) {
      const hex = i % 3 === 1 ? '#efe9d8' : MARIGOLD[(i + k) % 3];
      if (m.fine) m.ball(-0.62 + i * 0.155, 0.1, 1.66 - k * 0.062, 0.034, hex, 4);
      else m.box(-0.62 + i * 0.155, 0.1, 1.05, 0.06, 0.06, 0.62, 0, hex);
    }
  bulb(m, 0.2, 0.25, 1.6, 1.72);
  return m.done();
}
/** kiosk for betel leaves and sweets, open at -y by day */
export const tapri = (o) => kiosk(stall(o, 18), true);
export const tapriShut = (o) => kiosk(new Shape({ ...o, seed: 18 }), false);
function kiosk(m, open) {
  const [l, w] = [0.7, 0.44];
  for (const x of [-l + 0.06, l - 0.06]) for (const y of [-w + 0.06, w - 0.06]) m.box(x, y, 0, 0.07, 0.07, 0.34, 0, '#4a4d50');
  m.dyed(() => {
    m.box(0, 0, 0.3, l * 2, w * 2, 0.62, 0, '#ffffff');
    for (const x of [-l + 0.02, l - 0.02]) m.box(x, 0.05, 0.92, 0.04, w * 2 - 0.1, 1.15, 0, '#ffffff');
    m.box(0, w - 0.02, 0.92, l * 2, 0.04, 1.15, 0, '#ffffff');
  });
  if (open) wares(m, l, w);
  else m.dyed(() => m.box(0, -w + 0.02, 0.92, l * 2, 0.04, 1.12, 0, '#d5d5d5'));
  m.board('board4', 0, -w - 0.2, 1.98, l * 2.05, 0.34, -1);
  m.lit(DARK, () => {
    m.quad([-l - 0.12, -w - 0.42, 2.32], [l + 0.12, -w - 0.42, 2.32], [l + 0.12, w + 0.08, 2.12], [-l - 0.12, w + 0.08, 2.12], '#7f8a90');
    m.quad([-l - 0.12, w + 0.08, 2.1], [l + 0.12, w + 0.08, 2.1], [l + 0.12, -w - 0.42, 2.3], [-l - 0.12, -w - 0.42, 2.3], '#59626a');
  });
  return m.done();
}
function wares(m, l, w) {
  m.box(0, -w - 0.04, 0.9, l * 2 + 0.06, 0.34, 0.04, 0, '#8f5a34');
  m.board('packets', 0, w - 0.05, 1.12, l * 1.86, 0.78, -1);
  if (m.fine) m.board('strips', 0, -w + 0.04, 1.62, l * 1.8, 0.36, -1);
  for (let i = 0; i < 6; i++)
    m.drum(-0.56 + i * 0.13, -0.32, 0.94, 0.05, 0.05, 0.15, 7, ['#c8812f', '#e9e2cf', '#8c2f26', '#d8b13a', '#5d8f3a', '#e4d7b8'][i], '#c9ced0');
  m.bush(0.4, -0.36, 0.92, 0.15, 0.09, m.fine ? 22 : 6, ['#3c7a35', '#559a45', '#2d6330'], 0.08);
  m.lit(BULB, () => m.bar([-0.35, -w + 0.1, 2.02], [0.35, -w + 0.1, 2.02], 0.035, '#ffffff'));
}
/** vegetables and fish baskets on a cloth on the ground */
export function spread(o) {
  const m = stall(o, 19);
  m.lit(DARK, () => m.dyed(() => m.box(0, 0, 0, 1.7, 0.95, 0.02, 0, '#ffffff')));
  const L = [TOMATO, ONION, POTATO, LIME, ORANGE, ['#5c3a78', '#6a4488']];
  L.forEach((hexes, i) => {
    const [x, y] = [-0.56 + (i % 3) * 0.55, -0.22 + Math.floor(i / 3) * 0.44];
    m.column(x, y, 0.02, 0.12, 0.16, 0.2, 9, '#a07c4a');
    m.heap(x, y, 0.06, 0.3, 0.3, 0.036, hexes);
  });
  m.lit(DARK, () => m.column(0.86, 0.3, 0, 1.05, 0.012, 0.012, 4, '#444'));
  m.lit(BULB, () => m.ball(0.86, 0.3, 1.1, 0.045, '#fff3d6'));
  return m.done();
}
/** a cart put to bed under its cloth */
export function covered(o) {
  const m = new Shape({ ...o, seed: 20 });
  for (const x of [-0.65, 0.65]) for (const y of [-0.38, 0.38]) m.wheel(x, y, 0.25, 0.05, { n: 10 });
  const [A, B] = [[[-0.95, -0.44, 0.34], [0.95, -0.44, 0.34], [0.95, 0.44, 0.34], [-0.95, 0.44, 0.34]], [[-0.8, -0.32, 1.12], [0.75, -0.34, 1.2], [0.72, 0.3, 1.22], [-0.82, 0.32, 1.1]]]; // prettier-ignore
  m.dyed(() => {
    for (let i = 0; i < 4; i++) m.quad(A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i], i % 2 ? '#e2e2e2' : '#ffffff');
    m.quad(...B, '#ffffff');
  });
  for (const x of [-0.4, 0.35]) for (const y of [-1, 1]) m.bar([x, y * 0.45, 0.34], [x, y * 0.335, 1.18], 0.02, '#e8dfc4');
  return m.done();
}
