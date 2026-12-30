// Pictograms of 128 by 128, as on the signs of a station.
import { disc, fill, line, poly, ring } from './brush.js';

const person = (g, ink, x, y, s = 1) => {
  disc(g, ink, x, y - 34 * s, 8 * s);
  fill(g, ink, x - 9 * s, y - 23 * s, 18 * s, 28 * s);
  fill(g, ink, x - 8 * s, y + 3 * s, 7 * s, 26 * s);
  fill(g, ink, x + 1 * s, y + 3 * s, 7 * s, 26 * s);
};
const ban = (g) => {
  ring(g, '#d6322f', 10, 64, 64, 48);
  line(g, '#d6322f', 10, [[31, 31], [97, 97]]); // prettier-ignore
};
const arrow = (g, hex, turn) => {
  g.save();
  g.translate(64, 64);
  g.rotate(turn);
  poly(g, hex, [[0, -58], [44, -8], [18, -8], [18, 58], [-18, 58], [-18, -8], [-44, -8]]); // prettier-ignore
  g.restore();
};
const slope = (g, ink) => {
  const pts = [[14, 106]];
  for (let i = 0; i < 5; i++) pts.push([26 + i * 18, 106 - i * 18], [26 + i * 18, 88 - i * 18]);
  pts.push([116, 16]);
  return line(g, ink, 9, pts);
};
/** [ground, painter]; a painter gets the ink and the ground */
const DRAW = {
  smoke: ['#f4f5f3', (g) => (fill(g, '#1b2326', 26, 60, 60, 10), fill(g, '#e07a2c', 88, 60, 12, 10), ban(g))],
  gap: ['#f2c21d', (g) => (person(g, '#1b2326', 46, 66, 1.2), fill(g, '#1b2326', 14, 102, 52, 8), fill(g, '#1b2326', 86, 94, 30, 8), line(g, '#d6322f', 7, [[76, 78], [76, 116]]))], // prettier-ignore
  in: ['#c4c0b9', (g) => arrow(g, '#f4f5f3', 0)],
  out: ['#c4c0b9', (g) => arrow(g, '#e4b21c', Math.PI)],
  fire: ['#c8261f', (g) => (fill(g, '#ffffff', 48, 44, 32, 66), fill(g, '#ffffff', 56, 26, 16, 14), line(g, '#ffffff', 6, [[72, 32], [96, 32], [100, 62]]))], // prettier-ignore
  lift: ['#1f5f8f', (g, ink) => (line(g, ink, 7, [[22, 34], [106, 34], [106, 114], [22, 114], [22, 34]]), person(g, ink, 46, 80, 0.9), person(g, ink, 82, 80, 0.9), poly(g, ink, [[46, 10], [58, 26], [34, 26]]), poly(g, ink, [[82, 26], [94, 10], [70, 10]]))], // prettier-ignore
  stairs: ['#1f5f8f', (g, ink) => (slope(g, ink), person(g, ink, 44, 54, 0.8))],
  escalator: ['#1f5f8f', (g, ink) => (line(g, ink, 15, [[14, 104], [40, 104], [92, 40], [116, 40]]), person(g, ink, 62, 44, 0.8))], // prettier-ignore
  toilet: ['#1f5f8f', (g, ink) => (person(g, ink, 38, 66, 1.3), fill(g, ink, 62, 18, 4, 92), person(g, ink, 92, 66, 1.3), poly(g, ink, [[92, 38], [112, 78], [72, 78]]))], // prettier-ignore
  help: ['#1f8f5a', (g, ink) => ((g.fillStyle = ink), (g.font = '800 60px "Barlow Condensed"'), (g.textAlign = 'center'), g.fillText('SOS', 64, 68))],
  camera: ['#f4f5f3', (g) => (fill(g, '#1b2326', 24, 44, 58, 36), poly(g, '#1b2326', [[84, 54], [106, 42], [106, 82], [84, 70]]))], // prettier-ignore
  go: ['#0d1512', (g) => arrow(g, '#2ee07f', 0)],
  stop: ['#0d1512', (g) => line(g, '#ff4438', 16, [[34, 34], [94, 94], [64, 64], [94, 34], [34, 94]])], // prettier-ignore
  water: ['#1f7fb0', (g, ink) => (poly(g, ink, [[64, 18], [90, 68], [38, 68]]), disc(g, ink, 64, 78, 28))], // prettier-ignore
  plain: ['#ffffff', () => {}],
  clock: ['#f7f8f6', (g) => (ring(g, '#1b2326', 6, 64, 64, 56), Array.from({ length: 12 }, (_, i) => line(g, '#1b2326', 5, [[64 + Math.sin(i * 0.5236) * 44, 64 - Math.cos(i * 0.5236) * 44], [64 + Math.sin(i * 0.5236) * 50, 64 - Math.cos(i * 0.5236) * 50]])))], // prettier-ignore
  way: ['#1d2529', (g, ink) => arrow(g, ink, Math.PI)],
  seat: ['#1f5f8f', (g, ink) => (disc(g, ink, 52, 26, 11), line(g, ink, 13, [[52, 46], [54, 78], [84, 78], [90, 106]]), ring(g, ink, 7, 58, 88, 26, 0.6, 3.6))], // prettier-ignore
  heart: ['#1f8f5a', (g, ink) => (disc(g, ink, 46, 50, 22), disc(g, ink, 82, 50, 22), poly(g, ink, [[27, 60], [101, 60], [64, 106]]))], // prettier-ignore
  dark: ['#20272b', () => {}],
};
/** @param {string} name, @param {string} [ink] and @param {string} [ground] for signs that bring their own colours */
export function icon(g, name, ink = '#ffffff', ground = null) {
  const [own, draw] = DRAW[name] || DRAW.plain;
  fill(g, ground || own, 0, 0, 128, 128);
  draw(g, ink, ground || own);
}
