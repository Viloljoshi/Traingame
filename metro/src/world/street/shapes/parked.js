// Vehicles without anybody in them. Front at +x, their middle at 0, 0.
import * as THREE from 'three';
import { shapeOf } from '../../vehicles.js';
import { Shape, TINTED } from './shape.js';
import { tileOf } from './sheet.js';

const [BLACK, GREY, CHROME] = ['#1b1c1d', '#3c3f41', '#b6bbbe'];
/** two-wheelers rest on their side stand */
const leaned = (g) => g.rotateX(0.14);

export function bike(o) {
  const m = new Shape({ ...o, seed: 51 });
  const [f, b, r] = [0.66, -0.62, 0.3];
  m.wheel(f, 0, r, 0.09, { spokes: 0, hub: '#777c80' });
  m.wheel(b, 0, r, 0.11, { spokes: 0, hub: '#777c80' });
  m.hull([[-0.3, 0.26], [0.22, 0.24], [0.3, 0.42], [0.12, 0.62], [-0.28, 0.6]], () => 0.11, GREY); // prettier-ignore
  m.hull([[-0.1, 0.36], [0.12, 0.36], [0.1, 0.56], [-0.08, 0.56]], () => 0.16, '#5a5e61'); // prettier-ignore
  m.dyed(() => {
    m.hull([[-0.06, 0.7], [0.1, 0.62], [0.36, 0.7], [0.42, 0.82], [0.26, 0.93], [0.0, 0.86]], (z) => 0.145 - Math.abs(z - 0.76) * 0.3, '#ffffff'); // prettier-ignore
    m.hull([[-0.78, 0.76], [-0.3, 0.58], [-0.14, 0.62], [-0.2, 0.74], [-0.84, 0.86]], () => 0.1, '#f2f2f2'); // prettier-ignore
    m.bar([f - 0.22, 0, r * 2 + 0.03], [f + 0.2, 0, r * 2 + 0.01], 0.1, '#ffffff');
  });
  m.hull([[-0.82, 0.86], [-0.7, 0.78], [-0.06, 0.74], [0.0, 0.86], [-0.3, 0.83], [-0.6, 0.92]], () => 0.12, BLACK); // prettier-ignore
  m.bar([-0.9, 0, 0.9], [-0.66, 0, 0.92], 0.05, CHROME);
  m.bar([b - 0.18, 0, 0.62], [b + 0.12, 0, 0.66], 0.1, BLACK);
  for (const s of [1, -1]) {
    m.bar([f, s * 0.07, r], [f - 0.24, s * 0.07, 0.94], 0.04, CHROME);
    m.bar([b, s * 0.08, r], [-0.16, s * 0.08, 0.36], 0.04, GREY);
    m.bar([b, s * 0.1, r + 0.03], [-0.46, s * 0.1, 0.7], 0.045, CHROME);
    m.bar([0.38, s * 0.04, 0.99], [0.27, s * 0.34, 1.02], 0.03, BLACK);
    if (m.fine) m.bar([0.36, s * 0.24, 1.0], [0.38, s * 0.33, 1.2], 0.015, BLACK);
    if (m.fine) m.box(0.38, s * 0.34, 1.17, 0.02, 0.1, 0.07, 0, BLACK);
  }
  m.bar([0.0, -0.13, 0.28], [-0.74, -0.15, 0.36], 0.07, CHROME);
  m.box(0.46, 0, 0.82, 0.12, 0.16, 0.16, 0, BLACK);
  m.box(0.53, 0, 0.84, 0.02, 0.13, 0.12, 0, '#dfe4e6');
  m.box(-0.88, 0, 0.74, 0.03, 0.12, 0.07, 0, '#8e1512');
  m.bar([0.02, 0.1, 0.28], [-0.06, 0.24, 0.0], 0.025, BLACK);
  m.print('plate', [-0.93, 0.1, 0.56], [-0.93, -0.1, 0.56], [-0.92, -0.1, 0.66], [-0.92, 0.1, 0.66]);
  return leaned(m.done());
}
export function scooter(o) {
  const m = new Shape({ ...o, seed: 52 });
  const [f, b, r] = [0.62, -0.5, 0.22];
  m.wheel(f, 0, r, 0.09);
  m.wheel(b, 0, r, 0.1);
  m.dyed(() => {
    m.hull([[-0.86, 0.62], [-0.72, 0.34], [-0.16, 0.24], [-0.06, 0.4], [-0.12, 0.7], [-0.7, 0.74]], (z) => 0.2 - Math.abs(z - 0.52) * 0.18, '#ffffff'); // prettier-ignore
    m.hull([[0.3, 0.26], [0.4, 0.28], [0.5, 0.86], [0.42, 0.98], [0.34, 0.9]], (z) => 0.23 - z * 0.08, '#ffffff'); // prettier-ignore
    m.hull([[0.42, 0.44], [0.74, 0.4], [0.86, 0.3], [0.7, 0.52], [0.5, 0.56]], () => 0.08, '#f0f0f0'); // prettier-ignore
    m.box(0.4, 0, 0.96, 0.16, 0.3, 0.1, 0, '#ffffff');
  });
  m.box(0.12, 0, 0.22, 0.5, 0.34, 0.05, 0, GREY);
  m.hull([[-0.84, 0.74], [-0.14, 0.7], [-0.08, 0.76], [-0.3, 0.82], [-0.8, 0.84]], () => 0.15, BLACK); // prettier-ignore
  m.bar([-0.95, 0, 0.82], [-0.78, 0, 0.8], 0.05, CHROME);
  for (const s of [1, -1]) {
    m.bar([0.38, s * 0.12, 1.02], [0.33, s * 0.33, 1.04], 0.035, BLACK);
    if (m.fine) m.bar([0.38, s * 0.22, 1.03], [0.38, s * 0.3, 1.2], 0.014, BLACK);
    if (m.fine) m.box(0.38, s * 0.31, 1.17, 0.02, 0.1, 0.07, 0, BLACK);
  }
  m.box(0.49, 0, 0.98, 0.03, 0.18, 0.08, 0, '#e4e9ea');
  m.box(-0.87, 0, 0.6, 0.03, 0.2, 0.08, 0, '#8e1512');
  m.bar([-0.3, -0.18, 0.22], [-0.78, -0.2, 0.28], 0.08, GREY);
  m.print('plate', [-0.9, 0.1, 0.42], [-0.9, -0.1, 0.42], [-0.89, -0.1, 0.52], [-0.89, 0.1, 0.52]);
  return leaned(m.done());
}
/** a vehicle of the traffic at rest: lamps off, painted in the colour of its instance where it is white */
function still(kind, length, tinted) {
  const g = shapeOf(kind);
  g.translate(length / 2, 0, 0);
  const [u0, v0, u1, v1] = tileOf('white');
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (u0 + u1) / 2, (v0 + v1) / 2);
  g.setAttribute('lamp', new THREE.Float32BufferAttribute(new Float32Array(uv.count).fill(tinted ? TINTED : 0), 1));
  return g;
}
const car = (kind, length) => () => still(kind, length, true);
export const [hatch, sedan, suv] = [car('hatch', 3.8), car('sedan', 4.4), car('suv', 4.4)];
export const taxi = () => still('taxi', 3.9, false);
export const auto = () => still('auto', 2.7, false);
