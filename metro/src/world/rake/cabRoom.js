// What one sees of the cab from outside through the windscreen: desk, screens, chair, floor. The real cab, for the driver's view, is world/cab.
import { FLOOR, halfWidth } from './layout.js';
import { KIND, pen } from './shape.js';

const { cab } = KIND;
export function drawCabRoom(rake, nose, inn) {
  const x0 = nose.x0 - 0.02;
  const at = (y) => x0 + (nose.reach(y) + 0.02) * 0.93;
  const desk = Math.min(at(1.7) - 0.35, x0 + 1.55);
  const h = halfWidth(rake, 1.5) - 0.42;
  const wide = (y) => halfWidth(rake, y) - 0.012;
  inn.use(pen('#3a3f43', 0.8, 0, cab, 0.35));
  inn.poly([[x0, FLOOR, 1.35], [desk, FLOOR, h], [desk, FLOOR, -h], [x0, FLOOR, -1.35]], [0, 1, 0]); // prettier-ignore
  inn.poly([...[FLOOR, 1.9, 2.5, 3.2].map((y) => [x0, y, -wide(y)]), ...[3.2, 2.5, 1.9, FLOOR].map((y) => [x0, y, wide(y)])], [1, 0, 0]); // prettier-ignore
  inn.use(pen('#4b5156', 0.6, 0, cab, 0.6)).box(desk - 0.5, FLOOR, -h, desk, 1.78, h, 0.05);
  inn.use(pen('#23272a', 0.5, 0, cab, 0.7)).box(desk - 0.46, 1.78, -h + 0.1, desk - 0.12, 1.96, h - 0.1, 0.04);
  inn.use(pen('#2f6f86', 0.2, 0, KIND.saloon, 0.35));
  for (const z of [-0.42, 0, 0.42]) inn.box(desk - 0.475, 1.8, z - 0.15, desk - 0.462, 1.93, z + 0.15);
  inn.use(pen('#1d2023', 0.85, 0, cab, 0.6));
  inn.box(x0 + 0.25, FLOOR + 0.42, -0.25, x0 + 0.7, FLOOR + 0.52, 0.25, 0.04);
  inn.box(x0 + 0.2, FLOOR + 0.5, -0.24, x0 + 0.3, FLOOR + 1.15, 0.24, 0.04);
  inn.box(x0 + 0.42, FLOOR, -0.05, x0 + 0.52, FLOOR + 0.44, 0.05);
}

/** coupler, its rubber gear and the ribbed anti-climbers either side */
export function drawCoupler(rake, look, nose, out) {
  const x = nose.tipX;
  const steel = pen('#4d5357', 0.45, 0.7, KIND.frame, 0.85);
  const dark = pen('#17191b', 0.7, 0.3, KIND.frame, 0.8);
  if (look.coupler === 'open') {
    out.use(dark).box(x - 0.9, 0.6, -0.1, x - 0.06, 0.78, 0.1, 0.03);
    // the automatic head: a block with a cone, a hole and the electrical box below
    out.use(steel).box(x - 0.1, 0.56, -0.17, x + 0.13, 0.86, 0.17, 0.03);
    out.use(pen('#7d858a', 0.3, 0.85, KIND.plain, 0.9)).box(x + 0.13, 0.58, -0.15, x + 0.142, 0.84, 0.15, 0.004, '-x');
    out.use(steel).tube([[x + 0.13, 0.71, -0.07], [x + 0.18, 0.71, -0.07], [x + 0.2, 0.71, -0.07]], 0.045, 10); // prettier-ignore
    out.use(pen('#050606', 0.9)).tube([[x + 0.14, 0.71, 0.075], [x + 0.146, 0.71, 0.075]], 0.05, 12); // prettier-ignore
    out.use(dark).box(x - 0.08, 0.46, -0.13, x + 0.12, 0.555, 0.13, 0.015);
    out.use(pen('#101112', 0.7)).tube([[x - 0.2, 0.62, 0.16], [x - 0.05, 0.5, 0.24], [x + 0.03, 0.62, 0.2]], 0.014, 6, false); // prettier-ignore
  }
  out.use(pen('#2b2f32', 0.6, 0.4, KIND.plain, 0.9));
  for (const s of [-1, 1]) {
    const q = nose.place(s * 0.66, 0.99);
    for (let k = 0; k < 3; k++) out.box(q.p[0] - 0.12, 0.9 + k * 0.04, s * 0.54 - 0.12, q.p[0] + 0.03, 0.92 + k * 0.04, s * 0.54 + 0.12, 0.004, '-x');
  }
  // life guard down to the rails and the plough
  out.use(steel);
  for (const s of [-1, 1]) out.box(x - 0.75, 0.12, s * 0.72 - 0.05, x - 0.69, 0.62, s * 0.72 + 0.05, 0.01);
  out.use(dark).box(x - 0.8, 0.22, -1.0, x - 0.74, 0.5, 1.0, 0.012);
}
