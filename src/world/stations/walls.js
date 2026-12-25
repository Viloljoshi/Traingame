// Walls with windows and roofs of every common shape, from which the buildings around a station are put together.
import { chance, mix, plate, shade } from './paint.js';
import { uv } from './signs.js';

/** the four sides of a box in a frame: [direction it faces, half its length, distance from the middle] */
const sides = (l, w) => [
  [-Math.PI / 2, l / 2, w / 2],
  [0, w / 2, l / 2],
  [Math.PI / 2, l / 2, w / 2],
  [Math.PI, w / 2, l / 2],
];
/**
 * Walls all round, storey by storey, one picture to a bay.
 * @param {{l: number, w: number, storeys: number, high?: number, bay?: number, wall: string, ground?: string, upper?: string, band?: string, from?: number}} o
 * @returns {number} height of the top
 */
export function walls(k, f, { l, w, storeys, high = 3.4, bay = 3.6, wall, ground = 'window', upper = 'window', band, from = 0 }) {
  sides(l, w).forEach(([turn, half, out], side) => {
    const yaw = f.yaw + turn;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const n = Math.max(1, Math.round((half * 2) / bay));
    const step = (half * 2) / n;
    for (let i = 0; i < storeys; i++)
      for (let j = 0; j < n; j++) {
        const o = -half + step * (j + 0.5);
        const p = [f.x + c * out - s * o, f.y + s * out + c * o, f.z + from + i * high];
        k.sign.lit = chance(f.x, side, i, j) > 0.55 ? 0.85 : 0.12;
        plate(k.sign, p, yaw, step, high, uv(i ? upper : ground), shade(wall, 0.96 + 0.08 * chance(j, i, side)));
      }
  });
  const top = from + storeys * high;
  if (band) for (let i = 1; i <= storeys; i++) ring(k, f, l, w, from + i * high - 0.15, 0.3, 0.22, band);
  return top;
}
/** a ledge or parapet all the way round */
export function ring(k, f, l, w, z, h, out, hex) {
  for (const s of [-1, 1]) {
    k.frame.box(...f.at(0, (s * w) / 2, z), l + out * 2, out * 2, h, f.yaw, hex);
    k.frame.box(...f.at((s * l) / 2, 0, z), out * 2, w + out * 2, h, f.yaw, hex);
  }
}
/** flat roof with a parapet, water tanks and a stair head */
export function flat(k, f, l, w, z, hex, wall) {
  k.frame.quad(f.at(-l / 2, w / 2, z), f.at(l / 2, w / 2, z), f.at(l / 2, -w / 2, z), f.at(-l / 2, -w / 2, z), hex);
  ring(k, f, l, w, z - 0.1, 0.95, 0.11, wall);
  if (l < 7 || w < 5) return;
  const e = chance(f.x, f.y) - 0.5;
  k.frame.box(...f.at(l * 0.3 * Math.sign(e || 1), 0, z), 3.4, 2.8, 2.5, f.yaw, shade(wall, 0.95));
  for (let i = 0; i < 2; i++) k.small.tube(...f.at(l * e * 0.5 + i * 1.9, w * 0.22, z + 0.25), 0.75, 1.25, i ? '#23272a' : '#e4e2da', 9, 0.6);
}
/** two slopes of sheet or tiles with closed gables; the ridge runs along l */
export function gable(k, f, l, w, z, rise, hex, { eave = 0.6, end = '#cfc8b6' } = {}) {
  const [a, b] = [l / 2 + eave * 0.6, w / 2 + eave];
  const low = z - (rise * eave) / (w / 2);
  for (const s of [-1, 1])
    k.sheet.quad(f.at(-a, s * b, low), f.at(a, s * b, low), f.at(a, 0, z + rise), f.at(-a, 0, z + rise), hex, [
      [0, 0],
      [(a * 2) / 4, 0],
      [(a * 2) / 4, b / 4],
      [0, b / 4],
    ]);
  for (const s of [-1, 1]) k.frame.quad(f.at((s * l) / 2, -w / 2, z), f.at((s * l) / 2, w / 2, z), f.at((s * l) / 2, 0, z + rise), f.at((s * l) / 2, 0, z + rise), end);
  k.frame.bar(f.at(-a, 0, z + rise + 0.05), f.at(a, 0, z + rise + 0.05), 0.24, shade(hex, 0.8));
}
/** four slopes meeting in a short ridge, as on old tiled buildings */
export function hipped(k, f, l, w, z, rise, hex) {
  const [a, b, r] = [l / 2 + 0.7, w / 2 + 0.7, Math.max(0, (l - w) / 2)];
  for (const s of [-1, 1]) {
    k.frame.quad(f.at(-a, s * b, z), f.at(a, s * b, z), f.at(r, 0, z + rise), f.at(-r, 0, z + rise), hex);
    k.frame.quad(f.at(s * a, -b, z), f.at(s * a, b, z), f.at(s * r, 0, z + rise), f.at(s * r, 0, z + rise), shade(hex, 0.92));
  }
  k.frame.bar(f.at(-r, 0, z + rise), f.at(r, 0, z + rise), 0.25, shade(hex, 0.75));
}
/** barrel vault, its axis along l */
export function vault(k, f, l, w, z, rise, hex, n = 8) {
  const at = (i, a) => {
    const e = (i / n) * Math.PI;
    return f.at(a, (-w / 2) * Math.cos(e), z + rise * Math.sin(e));
  };
  for (let i = 0; i < n; i++)
    k.sheet.quad(at(i, -l / 2), at(i, l / 2), at(i + 1, l / 2), at(i + 1, -l / 2), hex, [
      [0, i / 4],
      [l / 4, i / 4],
      [l / 4, (i + 1) / 4],
      [0, (i + 1) / 4],
    ]);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) k.frame.quad(f.at((s * l) / 2, 0, z), at(i, (s * l) / 2), at(i + 1, (s * l) / 2), f.at((s * l) / 2, 0, z), shade(hex, 0.8));
}
/** pointed turret: shaft, ledge and spire */
export function turret(k, p, r, h, spire, hex, roof) {
  k.frame.tube(p[0], p[1], p[2], r, h, hex, 8);
  k.frame.tube(p[0], p[1], p[2] + h, r * 1.3, 0.5, shade(hex, 0.8), 8);
  k.frame.tube(p[0], p[1], p[2] + h + 0.5, r * 1.15, spire, roof, 8, 0.05);
}
/** canopy of cloth or sheet over a door, on two posts; `s` the side of the building */
export function porch(k, f, s, w, along, len, deep, hex, col, free = () => true) {
  const o = (v) => s * (w / 2 + v);
  for (let a = -len / 2; a <= len / 2; a += 1) if (!free(...f.at(along + a, o(deep)))) return; // no room beside the track
  k.sheet.quad(f.at(along - len / 2, o(0), 3.5), f.at(along + len / 2, o(0), 3.5), f.at(along + len / 2, o(deep), 3), f.at(along - len / 2, o(deep), 3), hex);
  for (const a of [-1, 1]) k.frame.box(...f.at(along + a * (len / 2 - 0.2), o(deep - 0.2)), 0.16, 0.16, 3, f.yaw, col);
  k.glow.box(...f.at(along, o(deep * 0.5), 3.05), Math.min(2.4, len * 0.6), 0.09, 0.05, f.yaw, '#f3f8ff');
}
/** which way side s of a frame looks */
export const facing = (f, s) => f.yaw - (s * Math.PI) / 2;
export const stone = (hex) => mix(hex, '#5a4632', 0.35);
