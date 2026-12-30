// The distant version of a car: one closed shape with its windows, doors and boxes painted flat, a tenth of the triangles or less.
import { AXLES, DOOR_FOOT, DOOR_HEAD, EAVE, WHEEL_R, bogieAt, crown, doorSpots, halfWidth, roofLine, windowsOf } from './layout.js';
import { KIND, pen } from './shape.js';
import { doorHole, roofSkin, spanOf, wall } from './body.js';
import { drawNose } from './nose.js';
import { hood, panBase, unitsAt } from './roof.js';

const TINY = 0.0005;
const square = (h) => ({ ...h, ru: TINY, rv: TINY });
const HALF = { box: 1.75, low: 1.7, round: 1.6, fair: 2.3 };

export function drawFar(rake, look, nose, pan, out) {
  const [x0, x1] = spanOf(rake, nose);
  const at = wall(rake);
  const windows = windowsOf(rake, look.win, !!nose).map(square);
  const doors = doorSpots(rake).map((x) => ({ ...square(doorHole(x)), v0: DOOR_FOOT, v1: DOOR_HEAD }));
  const glass = pen('#0b0f12', 0.08, 0, KIND.farGlass);
  out.both(() => {
    out.use(pen(rake.paint.body, 0.4, 0.5, KIND.skin));
    out.sheet(at, [x0, x1], [0.8, 1.9, 2.5, EAVE], [...windows, ...doors], 1);
    for (const h of windows) out.use(glass).pane(at, h, [], [2.5], -0.004, -0.008, -0.008, 1);
    for (const h of doors) {
      const pane = { u0: h.u0 + 0.14, u1: h.u1 - 0.14, v0: 1.8, v1: 2.86, ru: TINY, rv: TINY };
      out.use(pen(rake.paint.door, 0.35, 0.1, KIND.door));
      out.sheet(at, [h.u0, h.u1], [h.v0, 2.5, h.v1], [pane], 1);
      out.use(glass).pane(at, pane, [], [2.5], -0.004, -0.008, -0.008, 1);
    }
  });
  roofSkin(rake, x0, x1, out, 5);
  for (const x of unitsAt(rake, nose, pan)) hood(rake, x - HALF[look.roof.ac], x + HALF[look.roof.ac], [[1.05, -0.12], [0.96, 0.15], [0, 0.18]], 0.4, pen(look.roof.ac === 'low' ? rake.paint.roof : rake.paint.body, 0.5, 0.3, KIND.roof), out); // prettier-ignore
  for (const end of nose ? [-1] : [-1, 1]) endOf(rake, x0, end, out);
  if (nose) drawNose(nose, rake, { out }, true);
  below(rake, out);
  if (pan) arm(rake, out);
}
function endOf(rake, x0, end, out) {
  const x = Math.abs(x0);
  const side = [[0.8, halfWidth(rake, 0.8)], [1.9, halfWidth(rake, 1.9)], ...roofLine(rake, 5)]; // prettier-ignore
  out.at(0, 0, 0, end, 1, () => {
    out.use(pen('#4a4e51', 0.7, 0.1, KIND.plain, 0.45));
    for (let i = 0; i + 1 < side.length; i++) {
      const [[y0, h0], [y1, h1]] = [side[i], side[i + 1]];
      out.poly([[x, y0, h0], [x, y0, -h0], [x, y1, -h1], [x, y1, h1]], [1, 0, 0]); // prettier-ignore
    }
    out.use(pen('#2b2d30', 0.9, 0, KIND.plain, 0.6)).box(x, 0.98, -1.02, x + 0.345, 3.36, 1.02, 0, '-x');
  });
}
function below(rake, out) {
  const dark = pen('#2c2f32', 0.85, 0.1, KIND.frame, 0.6);
  for (const x of [-bogieAt(rake), bogieAt(rake)]) {
    out.both(() => {
      out.use(dark).box(x - 1.6, 0.42, 0.93, x + 1.6, 0.76, 1.16);
      for (const a of [-AXLES, AXLES]) {
        out.use(pen('#6d6a66', 0.4, 0.7, KIND.wheel, 0.7)).mark(x + a);
        out.lathe(x + a, WHEEL_R, [[0.69, WHEEL_R], [0.82, WHEEL_R], [0.82, 0]], 12); // prettier-ignore
        out.mark();
      }
    });
    out.use(dark).box(x - 1.5, 0.3, -0.68, x + 1.5, 0.8, 0.68);
  }
  const end = bogieAt(rake) - 2;
  out.use(pen('#454a4e', 0.7, 0.2, KIND.frame, 0.6)).box(-end, 0.36, -1.34, end, 0.9, 1.34);
}
function arm(rake, out) {
  const foot = panBase(rake);
  const x = bogieAt(rake) - 0.35;
  out.use(pen('#53585c', 0.5, 0.5)).box(x - 0.6, crown(rake) - 0.04, -0.55, x + 0.6, foot - 0.01, 0.55, 0, '-y');
  out.use(pen('#8b8f92', 0.4, 0.6, KIND.panto));
  out.tube([[x + 0.5, foot, 0], [x - 0.62, foot + 0.46, 0], [x + 0.16, foot + 0.95, 0]], 0.04, 4); // prettier-ignore
  out.tube([[x + 0.16, foot + 0.98, -0.78], [x + 0.16, foot + 0.98, 0.78]], 0.035, 4); // prettier-ignore
}
