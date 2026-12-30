// Everything below the floor: bogies with wheels, brakes, springs and motors, and the equipment boxes between them.
import { AXLES, WHEEL_R, bogieAt } from './layout.js';
import { KIND, pen } from './shape.js';
import { rng } from '../../kit/random.js';

const { frame, wheel } = KIND;
const CAST = pen('#666c70', 0.6, 0.2, frame, 0.95);
const DARK = pen('#2b2e31', 0.75, 0.1, frame, 0.75);
const RUBBER = pen('#131415', 0.9, 0, frame, 0.7);
const TREAD = pen('#b4b8bb', 0.3, 0.75, wheel, 1);
const WEB = pen('#625d57', 0.7, 0.2, wheel, 0.9);
const GAUGE = 0.7175;

export function drawBogies(rake, motored, out) {
  for (const x of [-bogieAt(rake), bogieAt(rake)]) out.at(x, 0, 0, x < 0 ? 1 : -1, 1, () => bogie(motored, out));
}
function bogie(motored, out) {
  for (const a of [-AXLES, AXLES]) wheelset(a, motored, out);
  out.both(() => {
    sideFrame(out);
    for (const a of [-AXLES, AXLES]) axlebox(a, out);
    airSpring(out);
    sander(out);
  });
  crossBeams(motored, out);
}

function wheelset(a, motored, out) {
  out.mark(a);
  out.both(() => {
    const z = GAUGE;
    out.use(TREAD);
    // flange, tread and chamfer
    out.lathe(a, WHEEL_R, [[z - 0.03, WHEEL_R - 0.01], [z - 0.022, WHEEL_R + 0.026], [z - 0.004, WHEEL_R + 0.024], [z + 0.008, WHEEL_R], [z + 0.1, WHEEL_R - 0.004], [z + 0.106, WHEEL_R - 0.012]], 20); // prettier-ignore
    out.use(WEB);
    out.lathe(a, WHEEL_R, [[z + 0.106, WHEEL_R - 0.012], [z + 0.106, WHEEL_R - 0.065], [z + 0.06, WHEEL_R - 0.09]], 20); // prettier-ignore
    // the brake disc bolted to the wheel, with its bolts
    out.use(pen('#85807a', 0.3, 0.8, wheel, 0.75));
    out.lathe(a, WHEEL_R, [[z + 0.06, 0.34], [z + 0.088, 0.335], [z + 0.088, 0.2], [z + 0.06, 0.19]], 16); // prettier-ignore
    out.use(WEB);
    out.lathe(a, WHEEL_R, [[z + 0.06, 0.19], [z + 0.075, 0.13], [z + 0.13, 0.11], [z + 0.13, 0]], 14); // prettier-ignore
    out.use(pen('#23262a', 0.5, 0.6, wheel, 0.8));
    for (let k = 0; k < 6; k++) {
      const t = (k / 6) * Math.PI * 2;
      const [x, y] = [a + Math.cos(t) * 0.225, WHEEL_R + Math.sin(t) * 0.225];
      out.box(x - 0.014, y - 0.014, z + 0.086, x + 0.014, y + 0.014, z + 0.1, 0, '-z');
    }
    out.use(WEB);
    out.lathe(a, WHEEL_R, [[z - 0.03, 0], [z - 0.03, WHEEL_R - 0.01]], 16); // prettier-ignore
  });
  out.use(pen('#5a5753', 0.6, 0.4, wheel, 0.5));
  out.tube([[a, WHEEL_R, -GAUGE], [a, WHEEL_R, GAUGE]], 0.085, 8, false); // prettier-ignore
  out.mark();
  if (!motored) return;
  out.use(pen('#30363a', 0.65, 0.3, frame, 0.45));
  const s = a < 0 ? 1 : -1;
  out.box(a + s * 0.2, 0.32, -0.32, a + s * 0.66, 0.72, 0.4, 0.07);
  out.box(a - 0.2, 0.24, 0.42, a + s * 0.52, 0.66, 0.6, 0.06);
}

/** the side of the frame: thick over the axles, dropped in the middle to carry the air spring */
function sideFrame(out) {
  const top = [[-1.62, 0.62], [-1.5, 0.76], [-0.72, 0.76], [-0.42, 0.6], [0.42, 0.6], [0.72, 0.76], [1.5, 0.76], [1.62, 0.62]]; // prettier-ignore
  const low = [[-1.62, 0.55], [-1.5, 0.56], [-0.8, 0.54], [-0.46, 0.36], [0.46, 0.36], [0.8, 0.54], [1.5, 0.56], [1.62, 0.55]]; // prettier-ignore
  const [z0, z1] = [0.93, 1.13];
  out.use(CAST);
  for (let i = 0; i + 1 < top.length; i++) {
    const [a, b, c, d] = [low[i], low[i + 1], top[i + 1], top[i]];
    const at = ([x, y], z) => [x, y, z];
    out.poly([at(a, z1), at(b, z1), at(c, z1), at(d, z1)], [0, 0, 1]);
    out.poly([at(b, z0), at(a, z0), at(d, z0), at(c, z0)], [0, 0, -1]);
    out.poly([at(d, z1), at(c, z1), at(c, z0), at(d, z0)]);
    out.poly([at(a, z0), at(b, z0), at(b, z1), at(a, z1)]);
  }
  for (const s of [-1, 1]) {
    const [a, d] = s < 0 ? [low[0], top[0]] : [low[7], top[7]];
    const q = [[a[0], a[1], z0], [a[0], a[1], z1], [a[0], d[1], z1], [a[0], d[1], z0]]; // prettier-ignore
    out.poly(s < 0 ? q : q.reverse(), [s, 0, 0]);
  }
  // welded gusset, lifting eye and maker's plate
  out.use(DARK).box(-0.3, 0.42, z1, 0.3, 0.55, z1 + 0.012, 0.004, '-z');
}

function axlebox(a, out) {
  out.use(CAST).box(a - 0.17, 0.28, 0.93, a + 0.17, 0.56, 1.17, 0.03);
  out.use(pen('#6e7478', 0.45, 0.6, frame, 0.8));
  out.lathe(a, WHEEL_R, [[1.17, 0.125], [1.205, 0.12], [1.215, 0.1], [1.215, 0]], 14); // prettier-ignore
  out.use(DARK);
  for (let k = 0; k < 6; k++) {
    const t = (k / 6) * Math.PI * 2;
    out.box(
      a + Math.cos(t) * 0.09 - 0.012,
      WHEEL_R + Math.sin(t) * 0.09 - 0.012,
      1.21,
      a + Math.cos(t) * 0.09 + 0.012,
      WHEEL_R + Math.sin(t) * 0.09 + 0.012,
      1.228,
      0,
      '-z',
    );
  }
  // layered rubber springs either side of the box, leaning against it
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      out.use(k % 2 ? pen('#777d81', 0.5, 0.6, frame, 0.7) : RUBBER);
      const x = a + s * (0.18 + k * 0.034);
      out.box(x, 0.36 + k * 0.022, 0.95, x + s * 0.03, 0.58 + k * 0.022, 1.12);
    }
  // earth cable
  out.use(RUBBER).tube([[a + 0.05, 0.5, 1.2], [a + 0.12, 0.62, 1.24], [a + 0.24, 0.7, 1.16]], 0.011, 5, false); // prettier-ignore
}

/** the air bag the body rides on, with its levelling rod and a damper */
function airSpring(out) {
  const ring = [[0.6, 0.2], [0.63, 0.27], [0.69, 0.285], [0.75, 0.27], [0.78, 0.22], [0.82, 0.26], [0.9, 0.26]]; // prettier-ignore
  const seg = 14;
  ring.slice(1).forEach(([y1, r1], i) => {
    const [y0, r0] = ring[i];
    out.use(i < 4 ? RUBBER : CAST);
    for (let k = 0; k < seg; k++) {
      const [a, b] = [(k / seg) * Math.PI * 2, ((k + 1) / seg) * Math.PI * 2];
      const at = (t, r, y) => [Math.cos(t) * r, y, 1.0 - Math.sin(t) * r];
      const n = (t) => [Math.cos(t), 0, -Math.sin(t)];
      out.smooth([at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)], [n(a), n(b), n(b), n(a)]);
    }
  });
  out.use(pen('#b9a23a', 0.5, 0.3, frame, 0.8)).tube([[0.42, 0.52, 1.17], [0.42, 0.74, 1.17]], 0.034, 8); // prettier-ignore
  out.use(pen('#9da3a7', 0.3, 0.8, frame, 0.8)).tube([[0.42, 0.74, 1.17], [0.42, 0.92, 1.17]], 0.018, 6, false); // prettier-ignore
  out.use(CAST).tube([[-0.4, 0.5, 1.15], [-0.4, 0.9, 1.15]], 0.012, 5, false); // prettier-ignore
}
function sander(out) {
  out.use(DARK).tube([[-1.66, 0.6, GAUGE + 0.05], [-1.68, 0.3, GAUGE + 0.05], [-1.6, 0.1, GAUGE + 0.05]], 0.02, 6); // prettier-ignore
  out.use(CAST).box(-1.72, 0.58, 0.6, -1.6, 0.66, 1.0, 0.01);
}
function crossBeams(motored, out) {
  out.use(CAST);
  out.box(-0.3, 0.4, -0.94, 0.3, 0.6, 0.94, 0.03);
  out.use(DARK).box(-0.18, 0.6, -0.18, 0.18, 0.92, 0.18, 0.02);
  // brake callipers behind the discs
  for (const a of [-AXLES, AXLES]) for (const s of [-1, 1]) out.box(a - Math.sign(a) * 0.52, 0.4, s * 0.86 - 0.07, a - Math.sign(a) * 0.3, 0.6, s * 0.86 + 0.07, 0.02);
  if (!motored) out.use(DARK).tube([[-0.7, 0.5, -0.5], [0.7, 0.5, 0.5]], 0.04, 8); // prettier-ignore
}

const TINTS = ['#474c50', '#3b4043', '#565b5e', '#4a4f4b'];
/** boxes hung under the floor between the bogies; every rake has its own order of them */
export function drawBoxes(rake, look, out, seed) {
  const R = rng(seed);
  const end = bogieAt(rake) - 1.95;
  for (const s of [-1, 1])
    out.at(0, 0, 0, 1, s, () => {
      let x = -end;
      while (x < end - 0.7) {
        const l = Math.min(end - x, 0.8 + R() * 1.7);
        const kind = R();
        if (kind < 0.2 && l > 1.1) tanks(x, l, out);
        else box(x, l, 0.3 + R() * 0.16, pen(TINTS[Math.floor(R() * 4)], 0.6, 0.3, frame, 0.75), kind, out);
        x += l + 0.1 + R() * 0.16;
      }
    });
  out.use(DARK);
  for (const z of [-0.5, 0.42]) out.tube([[-end, 0.86, z], [end, 0.86, z]], 0.035, 6, false); // prettier-ignore
  if (look.skirt) skirts(rake, end, out);
}
function box(x, l, foot, tint, kind, out) {
  const z = 1.34;
  out.use(tint).box(x, foot, 0.42, x + l, 0.92, z, 0.018);
  if (kind < 0.55) {
    // louvres
    for (let y = foot + 0.09; y < 0.82; y += 0.056) out.use(DARK).box(x + 0.12, y, z, x + l - 0.12, y + 0.02, z + 0.012, 0, '-z');
  } else {
    // doors with latches
    const n = Math.max(1, Math.round(l / 0.75));
    for (let i = 0; i < n; i++) {
      const [a, b] = [x + (i * l) / n + 0.04, x + ((i + 1) * l) / n - 0.04];
      out.use(tint).box(a, foot + 0.05, z, b, 0.88, z + 0.014, 0.006, '-z');
      out.use(pen('#a9aeb1', 0.35, 0.8, frame, 0.8));
      for (const q of [a + 0.08, b - 0.08]) out.box(q - 0.018, foot + 0.09, z + 0.012, q + 0.018, foot + 0.14, z + 0.028, 0.004, '-z');
    }
  }
  if (kind > 0.8) out.use(pen('#d8b21f', 0.6, 0, frame, 0.9)).box(x + l / 2 - 0.05, 0.66, z + 0.014, x + l / 2 + 0.05, 0.75, z + 0.017, 0, '-z');
}
function tanks(x, l, out) {
  out.use(pen('#5e6467', 0.5, 0.4, frame, 0.8));
  for (const y of [0.52, 0.76]) out.tube([[x, y, 1.18], [x + 0.03, y, 1.18], [x + l - 0.03, y, 1.18], [x + l, y, 1.18]], 0.105, 12); // prettier-ignore
  out.use(DARK);
  for (const q of [x + 0.2, x + l - 0.2]) out.box(q - 0.02, 0.4, 1.06, q + 0.02, 0.92, 1.3, 0.004);
}
/** smooth panels that cover the boxes on the sleeker trains */
function skirts(rake, end, out) {
  const z = rake.width / 2 - 0.1;
  out.both(() => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const [a, b] = [-end + (i * 2 * end) / n + 0.008, -end + ((i + 1) * 2 * end) / n - 0.008];
      out.use(pen(rake.paint.roof, 0.45, 0.4, frame, 0.85)).box(a, 0.46, z - 0.03, b, 0.83, z, 0.012);
      if (i % 2) for (let k = 0; k < 5; k++) out.use(DARK).box(a + 0.15, 0.54 + k * 0.045, z, b - 0.15, 0.56 + k * 0.045, z + 0.005, 0, '-z');
    }
  });
}
