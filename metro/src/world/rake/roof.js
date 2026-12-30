// The roof: air conditioners of four makes, the pantograph with its insulators and 25 kV cable, aerials and vents.
import { bogieAt, crown } from './layout.js';
import { KIND, pen } from './shape.js';
import { roofHeight, spanOf } from './body.js';

const { roof, panto } = KIND;
/** height at which the folded pantograph lies, and how much taller its drawing is than wide: see `stretch` in index.js */
export const panBase = (rake) => crown(rake) + 0.2;
export const PAN_RISE = 1; // the arms are drawn raised by this much and squeezed or stretched to the wire
const DARK = pen('#24272a', 0.8, 0.1, roof, 0.7);
const STEEL = pen('#a7adb1', 0.35, 0.8, KIND.plain, 0.95);

export function drawRoof(rake, look, nose, pan, out) {
  const [a, b] = spanOf(rake, nose);
  const units = unitsAt(rake, nose, pan);
  for (const x of units) UNITS[look.roof.ac](rake, x, out);
  vents(rake, a, b, units, pan, out);
  if (pan) pantograph(rake, bogieAt(rake) - 0.35, out);
  if (nose) aerials(rake, b, out);
}

/** middles of the two air conditioners; the pantograph takes the place of one end */
export const unitsAt = (rake, nose, pan) => (pan ? [-rake.carL * 0.3, rake.carL * 0.08] : [-rake.carL * 0.25, rake.carL * (nose ? 0.16 : 0.25)]);

/** a box that sits on the curve of the roof: outline across [[z, y above the crown]...] drawn along x, with sloping ends */
export function hood(rake, x0, x1, line, slope, q, out) {
  const top = crown(rake);
  const pts = line.map(([z, y]) => [z, top + y]);
  const foot = pts.map(([z]) => roofHeight(rake, z) - 0.02);
  const xs = (y, i) => {
    const k = Math.max(0, y - foot[i]) * slope;
    return [x0 + k, x1 - k];
  };
  out.use(q);
  out.both(() => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [[z0, y0], [z1, y1]] = [pts[i], pts[i + 1]];
      const [[a0, b0], [a1, b1]] = [xs(y0, i), xs(y1, i + 1)];
      out.poly([[a0, y0, z0], [b0, y0, z0], [b1, y1, z1], [a1, y1, z1]]); // prettier-ignore
      // the ends
      out.poly([[b0, y0, z0], [x1, foot[i], z0], [x1, foot[i + 1], z1], [b1, y1, z1]]); // prettier-ignore
      out.poly([[x0, foot[i], z0], [a0, y0, z0], [a1, y1, z1], [x0, foot[i + 1], z1]]); // prettier-ignore
    }
  });
}
/** a fan under its round guard, lying on a surface at height y */
function fan(x, z, y, r, out) {
  out.use(DARK);
  const ring = (rr, yy) => Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * 6.2832) * rr, yy, z - Math.sin((i / 12) * 6.2832) * rr]);
  out.poly(ring(r, y + 0.006), [0, 1, 0]);
  out.use(pen('#7b8286', 0.5, 0.6, roof, 0.9));
  for (const k of [1, 0.55]) out.tube([...ring(r * k, y + 0.02), ring(r * k, y + 0.02)[0]], 0.008, 3, false);
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI;
    out.tube([[x - Math.cos(t) * r, y + 0.022, z - Math.sin(t) * r], [x + Math.cos(t) * r, y + 0.022, z + Math.sin(t) * r]], 0.007, 3, false); // prettier-ignore
  }
  out.use(pen('#4d5357', 0.6, 0.3, roof, 0.8)).box(x - 0.09, y + 0.006, z - 0.09, x + 0.09, y + 0.014, z + 0.09, 0, '-y');
}
function louvres(x0, x1, y0, y1, z, out) {
  out.use(DARK);
  for (let y = y0; y < y1; y += 0.036) out.both(() => out.box(x0, y, z - 0.02, x1, y + 0.014, z + 0.008, 0, '-z'));
}

const skin = (rake, k = 0) => pen(k ? rake.paint.body : rake.paint.roof, 0.5, 0.3, roof, 0.95);
const UNITS = {
  /** squared steel case with four fans */
  box(rake, x, out) {
    const top = crown(rake) + 0.2;
    hood(rake, x - 1.75, x + 1.75, [[1.02, -0.1], [1.0, 0.17], [0.97, 0.2], [0, 0.2]], 0.12, skin(rake, 1), out); // prettier-ignore
    for (const s of [-1.2, -0.42, 0.42, 1.2]) for (const z of [-0.48, 0.48]) fan(x + s, z, top, 0.27, out);
    louvres(x - 1.5, x + 1.5, crown(rake) - 0.06, crown(rake) + 0.14, 1.01, out);
  },
  /** flat unit sunk between raised side fairings */
  low(rake, x, out) {
    const top = crown(rake) + 0.14;
    hood(rake, x - 2.1, x + 2.1, [[1.2, -0.17], [1.1, 0.02], [0.92, 0.12], [0.6, 0.14], [0, 0.14]], 1.6, skin(rake), out); // prettier-ignore
    for (const s of [-0.75, 0, 0.75]) fan(x + s, 0, top, 0.31, out);
    out.use(DARK);
    for (const s of [-1, 1])
      for (let k = 0; k < 7; k++) out.box(x + s * (1.24 + k * 0.075) - 0.02, top - 0.01, -0.5, x + s * (1.24 + k * 0.075) + 0.02, top + 0.012, 0.5, 0, '-y');
  },
  /** barrel-topped case that follows the roof */
  round(rake, x, out) {
    const line = [[1.24, -0.2], [1.16, 0.0], [0.98, 0.1], [0.72, 0.16], [0.4, 0.195], [0, 0.205]]; // prettier-ignore
    hood(rake, x - 1.6, x + 1.6, line, 0.35, skin(rake, 1), out);
    for (const s of [-0.8, 0.8]) fan(x + s, 0, crown(rake) + 0.205, 0.33, out);
    louvres(x - 0.45, x + 0.45, crown(rake) - 0.14, crown(rake) - 0.02, 1.19, out);
  },
  /** one long smooth fairing */
  fair(rake, x, out) {
    const line = [[1.3, -0.22], [1.22, 0.0], [1.06, 0.13], [0.8, 0.19], [0, 0.2]]; // prettier-ignore
    hood(rake, x - 2.6, x + 2.6, line, 2.6, skin(rake, 1), out);
    out.use(DARK);
    for (let k = -6; k <= 6; k++) out.box(x + k * 0.2 - 0.06, crown(rake) + 0.19, -0.62, x + k * 0.2 + 0.06, crown(rake) + 0.208, 0.62, 0, '-y');
  },
};

function vents(rake, a, b, units, pan, out) {
  const y = crown(rake);
  out.use(skin(rake));
  const mid = (units[0] + units[1]) / 2;
  for (const s of [-0.5, 0.5]) out.box(mid + s - 0.2, y - 0.03, -0.3, mid + s + 0.2, y + 0.07, 0.3, 0.02, '-y');
  // brake resistor or battery vent at the quiet end
  out.use(pen('#6d7377', 0.6, 0.4, roof, 0.9)).box(a + 0.5, y - 0.04, -0.55, a + 1.3, y + 0.08, 0.55, 0.02, '-y');
  if (!pan) return;
  // the high-voltage cable on its insulators
  const from = bogieAt(rake) - 1.5;
  for (let x = from; x > a + 1.6; x -= 1.5) insulator(x, y - 0.04, 0.92, 0.1, out);
  out.use(pen('#3a3c3e', 0.5, 0.2)).tube([[bogieAt(rake) - 0.9, y + 0.12, 0.5], [from, y + 0.09, 0.92], [a + 0.9, y + 0.09, 0.92], [a + 0.05, y - 0.02, 0.92]], 0.018, 6); // prettier-ignore
}
/** ribbed insulator standing on the roof */
function insulator(x, y, z, h, out, q = pen('#5d2a21', 0.25)) {
  out.use(q);
  const n = 3;
  for (let i = 0; i < n; i++) out.tube([[x, y + (h * i) / n, z], [x, y + (h * (i + 0.45)) / n, z]], 0.052, 8); // prettier-ignore
  out.tube([[x, y, z], [x, y + h, z]], 0.03, 6, false); // prettier-ignore
}

function aerials(rake, b, out) {
  const y = roofHeight(rake, 0);
  out.use(pen('#e6e8e8', 0.4)).box(b - 0.9, y - 0.02, -0.11, b - 0.62, y + 0.05, 0.11, 0.03, '-y');
  out.use(pen('#191b1d', 0.5));
  for (const z of [-0.42, 0.42]) out.tube([[b - 0.7, y - 0.05, z], [b - 0.72, y + 0.05, z], [b - 0.86, y + 0.2, z]], 0.012, 6); // prettier-ignore
  // twin air horns
  out.use(STEEL);
  for (const z of [0.6, 0.72]) out.tube([[b - 0.62, y + 0.01, z], [b - 0.3, y + 0.01, z]], 0.026, 8); // prettier-ignore
}

/** single-arm pantograph; everything from the base up is drawn for a rise of PAN_RISE and pulled to the wire by the shader */
function pantograph(rake, x, out) {
  const y = crown(rake);
  const foot = panBase(rake);
  for (const dx of [-0.55, 0.55]) for (const z of [-0.52, 0.52]) insulator(x + dx, y - 0.06, z, 0.2, out);
  out.use(pen('#53585c', 0.5, 0.5));
  for (const z of [-0.52, 0.52]) out.box(x - 0.68, foot - 0.06, z - 0.03, x + 0.68, foot - 0.01, z + 0.03, 0.008);
  for (const dx of [-0.6, 0.6]) out.box(x + dx - 0.03, foot - 0.06, -0.52, x + dx + 0.03, foot - 0.01, 0.52, 0.008);
  const red = pen('#8a3a2d', 0.5, 0.2, panto);
  const grey = pen('#b9bfc3', 0.35, 0.7, panto);
  const at = (dx, h, z) => [x + dx, foot + h, z];
  out.use(red);
  out.tube([at(0.5, 0, 0), at(-0.62, 0.46, 0)], 0.036, 8);
  out.tube([at(0.5, 0, -0.3), at(0.5, 0, 0.3)], 0.035, 8);
  out.use(grey);
  out.tube([at(0.2, 0, 0.06), at(-0.7, 0.4, 0.06)], 0.013, 6);
  for (const s of [-1, 1]) out.tube([at(-0.62, 0.46, s * 0.05), at(0.16, 0.93, s * 0.3)], 0.019, 6);
  out.tube([at(-0.62, 0.46, -0.1), at(-0.62, 0.46, 0.1)], 0.045, 8);
  out.tube([at(0.16, 0.93, -0.34), at(0.16, 0.93, 0.34)], 0.018, 6);
  // the head: two carbon strips with turned-down horns
  for (const dx of [-0.04, 0.32]) {
    out.use(grey).tube([at(dx, 0.97, -0.56), at(dx, 0.97, 0.56)], 0.018, 6);
    out.use(pen('#1a1b1c', 0.7, 0.1, panto)).box(x + dx - 0.022, foot + 0.982, -0.54, x + dx + 0.022, foot + 1, 0.54, 0.004);
    out.use(grey);
    for (const s of [-1, 1]) out.tube([at(dx, 0.97, s * 0.55), at(dx, 0.94, s * 0.68), at(dx, 0.84, s * 0.8)], 0.016, 6);
  }
  for (const s of [-1, 1]) out.tube([at(-0.04, 0.95, s * 0.34), at(0.32, 0.95, s * 0.34)], 0.014, 6);
}
