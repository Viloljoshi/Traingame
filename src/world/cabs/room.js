// The cab's furniture and fittings that are not the desk: seats, the holder of the timetable card, a trodden floor.
import { facing } from './build.js';
import { FLOOR } from './shell.js';
import { M } from './kit.js';
import { sideWalls } from './sides.js';
import { backWall, headPanel } from './back.js';
import { canopy, overGlass, ceiling, fans, blindGear, boards } from './roof.js';

/** driver's chair on a pedestal; h is the height of the cushion's top */
function chair(k, x, y, look, h = 1.7) {
  const { cover, frame } = look.seat;
  k.body.turn(
    x,
    y,
    [
      [0.17, FLOOR],
      [0.17, FLOOR + 0.015],
      [0.06, FLOOR + 0.03],
      [0.045, FLOOR + 0.05],
      [0.045, h - 0.14],
    ],
    frame,
    { n: 20 },
  );
  k.body.box(x, y, h - 0.15, 0.36, 0.34, 0.045, frame, { r: 0.012 });
  k.body.box(x + 0.01, y, h - 0.11, 0.46, 0.48, 0.115, cover, { r: 0.045, seg: 3, cell: 0.12 });
  for (const s of [-1, 1])
    k.body.tube(
      [-0.17, -0.06, 0.08, 0.19].map((t) => [x + t, y + s * 0.13, h + 0.0035]),
      0.003,
      frame,
      { n: 6 },
    );
  k.in(facing([x - 0.235, y, h + 0.02], -0.14, Math.PI), () => {
    k.body.box(0, 0.28, 0, 0.46, 0.54, 0.09, cover, { r: 0.04, seg: 3, cell: 0.12 });
    k.body.box(0, 0.29, -0.028, 0.4, 0.44, 0.03, frame, { r: 0.012 });
    if (look.style === 'modern') {
      k.body.box(0, 0.655, 0.012, 0.27, 0.15, 0.07, cover, { r: 0.032, seg: 3 });
      for (const s of [-0.07, 0.07]) k.body.box(s, 0.56, 0.035, 0.014, 0.08, 0.01, M.steel, { r: 0.003 });
    }
  });
  k.shadeBox(x - 0.19, x + 0.2, y - 0.18, y + 0.18, h - 0.1, h - 0.05);
  k.shadeBox(x - 0.31, x - 0.27, y - 0.18, y + 0.18, h + 0.1, h + 0.5);
  if (look.style !== 'modern') return;
  for (const s of [-1, 1]) {
    k.body.box(x - 0.02, y + s * 0.285, h + 0.15, 0.3, 0.055, 0.045, M.black, { r: 0.018, seg: 2 });
    k.body.tube(
      [
        [x - 0.2, y + s * 0.255, h + 0.02],
        [x - 0.2, y + s * 0.285, h + 0.1],
        [x - 0.12, y + s * 0.285, h + 0.165],
      ],
      0.012,
      frame,
      { n: 8 },
    );
  }
}
/** place of the working timetable: a frame on the pillar between the windows, or on the desk when there is no pillar */
function cardHolder(k, f, d, look) {
  const flat = f.panes.length === 1;
  const old = look.style === 'old';
  const [w, h] = old ? [0.27, 0.36] : [0.24, 0.32];
  const mid = flat
    ? facing([f.nose - 0.79, -0.25, 2.03], 1.1, -0.4)
    : facing([f.at(0, 2.7)[0] - (old ? 0.17 : 0.07), old ? 0.14 : 0.02, old ? 2.5 : 2.68], (f.at(0, 2.5)[0] - f.at(0, 2.8)[0]) * -3.3, old ? -0.3 : -0.18);
  let card;
  k.in(mid, () => {
    k.body.box(0, 0, -0.03, w + 0.03, h + 0.03, 0.034, old ? look.low : M.crinkle, { r: 0.006, seg: 2 });
    for (const s of [-1, 1]) k.body.box(s * (w / 2 + 0.002), 0, 0.003, 0.012, h + 0.02, 0.006, M.steel, { r: 0.002 });
    k.body.box(0, -h / 2 - 0.004, 0.003, w + 0.02, 0.014, 0.008, M.steel, { r: 0.002 });
    card = { o: k.f.o.map((v, i) => v + k.f.n[i] * 0.0062), u: k.f.u, v: k.f.v, n: k.f.n, w, h };
  });
  return card;
}
/** dirt where feet leave it */
function age(k, f) {
  k.in({ o: [f.nose - 1.5, 0, FLOOR], u: [0, -1, 0], v: [1, 0, 0], n: [0, 0, 1] }, () => {
    k.soil('grease', -1.2, -0.2, -0.3, 0.45);
    k.soil('grease', -0.5, 0.6, -0.8, -0.1);
    k.soil('rub', 0.2, 1.5, -0.6, 0.5);
  });
}
/**
 * furnishes the room
 * @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} d heights of the desk @param {object} look an entry of LOOKS
 * @returns {{o: number[], u: number[], v: number[], n: number[], w: number, h: number}} where the timetable card is held
 */
export function furnish(k, f, d, look) {
  const old = look.style === 'old';
  chair(k, f.nose - (old ? 1.22 : 1.5), old ? 0.95 : 0.72, look, old ? 1.68 : 1.72);
  chair(k, f.nose - (old ? 1.3 : 1.45), -0.95, look, old ? 1.68 : 1.72);
  backWall(k, f, look);
  sideWalls(k, f, look);
  const c = canopy(k, f, look);
  if (old) blindGear(k, f, look);
  else boards(k, f);
  overGlass(k, f, look, c);
  ceiling(k, f, look);
  fans(k, f, look);
  headPanel(k, f, look);
  age(k, f);
  return cardHolder(k, f, d, look);
}
