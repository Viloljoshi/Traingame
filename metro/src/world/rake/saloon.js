// The inside of a car: lining, ceiling with its light lines, floor, benches, poles, rails and grab handles.
import { DOOR_W, FLOOR, SEAT_D, WALL, benches, crown, doorSpots, halfWidth, innerHalf, windowsOf } from './layout.js';
import { KIND, pen, vec } from './shape.js';
import { PASSAGE, doorHole, flipHole, lining, spanOf } from './body.js';

const { saloon } = KIND;
const WHITE = pen('#cfd3d2', 0.4, 0, saloon, 0.72);
const LOW = pen('#aab0b2', 0.5, 0, saloon, 0.75);
const DARK = pen('#2c3033', 0.6, 0, saloon, 0.55);
const STEEL = pen('#aeb4b8', 0.2, 0.85, saloon, 0.8);
const COVE = { y0: 3.02, y1: 3.25, z1: 1.0 };
const HEAD = 3.0;

/** the slanting panel between wall and ceiling, where the route displays hang; u runs backwards, v 0 at the wall to 1 */
export function cove(rake, off = 0) {
  const a = [COVE.y0, halfWidth(rake, COVE.y0) - WALL];
  const b = [COVE.y1, COVE.z1];
  const n = vec.unit([0, b[1] - a[1], a[0] - b[0]]);
  return (u, v) => ({ p: vec.along([-u, a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v], n, off), n });
}
/** height of the middle of the ceiling */
const ridge = (rake) => Math.min(3.33, crown(rake) - 0.24);

/** @param {{inn: Shape}} set */
export function drawSaloon(rake, look, nose, { inn }) {
  const [x0, x1] = spanOf(rake, nose);
  const front = nose ? x1 - 0.06 : x1 - WALL;
  const span = [x0 + WALL, front];
  walls(rake, look, nose, span, inn);
  ceiling(rake, span, inn);
  floor(rake, span, inn);
  inside(rake, span, !!nose, inn);
  for (const b of benches(rake, !!nose)) bench(rake, look.saloon, b, inn);
  rails(rake, look.saloon, span, inn);
}

function walls(rake, look, nose, [a, b], inn) {
  const holes = windowsOf(rake, look.win, !!nose);
  const doors = doorSpots(rake).map((x) => ({ ...doorHole(x), v0: FLOOR, v1: HEAD, ru: 0.0005, rv: 0.0005 }));
  const { wall: tint, post } = look.saloon ?? {};
  inn.both(() => {
    inn.use(tint ? pen(tint, 0.4, 0, saloon, 0.72) : WHITE);
    inn.sheet(lining(rake), [-b, -a], [FLOOR, 1.3, 1.6, 1.8, 2.2, 2.5, 2.8, COVE.y0], [...holes, ...doors].map(flipHole), 5);
    // door pockets stand a little proud of the wall and carry a dark seal
    for (const x of doorSpots(rake))
      for (const s of [-1, 1]) {
        const z = innerHalf(rake) + 0.02;
        const at = x + (s * DOOR_W) / 2;
        inn.use(post ? pen(post, 0.35, 0, saloon, 0.9) : pen('#b4babc', 0.4, 0.2, saloon, 0.8));
        inn.box(at + s * 0.002, FLOOR, z - (post ? 0.06 : 0.035), at + s * (post ? 0.17 : 0.05), COVE.y0, z, 0, '+z-y');
      }
  });
}

function ceiling(rake, [a, b], inn) {
  const top = ridge(rake);
  const strip = 0.1;
  const y = (z) => COVE.y1 + (top - COVE.y1) * Math.min(1, (COVE.z1 - z) / 0.5);
  const panel = (z0, z1, q) => {
    const n = vec.unit([0, z1 - z0, y(z0) - y(z1)]);
    inn.use(q);
    inn.poly([[b, y(z0), z0], [a, y(z0), z0], [a, y(z1), z1], [b, y(z1), z1]], n); // prettier-ignore
  };
  inn.both(() => {
    inn.use(WHITE);
    inn.sheet(cove(rake), [-b, -a], [0, 1]);
    panel(COVE.z1, 0.84, WHITE);
    panel(0.84, 0.84 - strip, pen('#ffffff', 0.4, 0, KIND.tube));
    panel(0.84 - strip, 0.5, WHITE);
    panel(0.5, 0.3, WHITE);
    panel(0.3, 0.2, pen('#43484b', 0.7, 0, saloon, 0.5)); // the slot the cool air comes from
    panel(0.2, 0, pen('#cfd3d3', 0.5, 0, saloon, 0.8));
    // the light lines are framed by a thin edge
    inn.use(STEEL);
    for (const z of [0.846, 0.734]) inn.box(a, y(z) - 0.012, z - 0.006, b, y(z) + 0.01, z + 0.006, 0, '+y-x+x');
  });
  // cross joints and air grilles
  inn.use(pen('#8b9194', 0.6, 0.2, saloon, 0.7));
  for (let x = a + 1.2; x < b - 0.5; x += 1.34) inn.both(() => inn.box(x - 0.006, top - 0.004, 0, x + 0.006, top + 0.01, 0.5, 0, '+y-z'));
}

function floor(rake, [a, b], inn) {
  const h = halfWidth(rake, FLOOR) - WALL;
  const strip = (x0, x1, z0, z1, q) => {
    inn.use(q);
    inn.poly([[x0, FLOOR, z1], [x1, FLOOR, z1], [x1, FLOOR, z0], [x0, FLOOR, z0]], [0, 1, 0]); // prettier-ignore
  };
  const GREY = pen('#6b7074', 0.32, 0, saloon, 0.72);
  const zone = pen('#4d5357', 0.4, 0, saloon, 0.75);
  const edge = pen('#e0b52c', 0.6, 0, saloon, 0.9);
  strip(a, b, -h + 0.32, h - 0.32, GREY);
  const doors = doorSpots(rake);
  const cuts = [a, ...doors.flatMap((x) => [x - DOOR_W / 2, x + DOOR_W / 2]), b];
  inn.both(() => {
    cuts.slice(1).forEach((x, i) => {
      const from = cuts[i];
      if (i % 2) {
        strip(from, x, h - 0.32, h - 0.1, zone);
        strip(from, x, h - 0.1, h - 0.03, edge);
        strip(from, x, h - 0.03, h + WALL, pen('#a4aaad', 0.4, 0.7, saloon, 0.8));
      } else strip(from, x, h - 0.32, h, GREY);
    });
  });
}

/** end walls: the passage to the next car, or the wall of the cab with its door and window */
function inside(rake, [a, b], cab, inn) {
  const h = innerHalf(rake) + 0.02;
  const top = ridge(rake);
  const { half, head } = PASSAGE;
  const wallAt = (x, face, open) => {
    inn.at(x, 0, 0, face, 1, () => {
      const quad = (z0, z1, y0, y1, q) => {
        inn.use(q);
        inn.poly([[0, y0, z1], [0, y0, z0], [0, y1, z0], [0, y1, z1]], [1, 0, 0]); // prettier-ignore
      };
      inn.both(() => quad(open, h, FLOOR, HEAD, WHITE));
      quad(-h, h, head > HEAD ? HEAD : head, top + 0.05, WHITE);
      if (open < half) cabDoor(inn, open);
      else
        inn.both(() => {
          inn.use(STEEL).box(-0.02, FLOOR, half - 0.012, 0.03, HEAD, half + 0.03, 0.008, '-y');
          inn.use(LOW).box(0, FLOOR, half + 0.12, 0.16, 2.5, h, 0.02, '-y-x'); // equipment cupboard
        });
    });
  };
  wallAt(a, 1, half);
  // driverless trains are open to the front window
  if (!cab || rake.mode !== 'auto') wallAt(b, -1, cab ? 0.42 : half);
}
/** drawn with the wall at 0 facing +x */
function cabDoor(inn, open) {
  inn.use(LOW).box(-0.05, FLOOR, -open, -0.02, HEAD, open, 0.004, '-x-y');
  inn.use(pen('#0b0e10', 0.08, 0, saloon, 0.5)).box(-0.03, 1.95, -0.27, -0.014, 2.75, 0.27, 0.006, '-x');
  inn.use(STEEL).box(-0.02, 2.0, 0.31, 0.03, 2.16, 0.335, 0.01);
  inn.use(DARK).box(0, 1.95, 0.6, 0.012, 2.8, 1.15, 0.004, '-x');
}

/** one bench along the wall: moulded seats and backs on a steel box, a draught screen and pole at each end */
function bench(rake, fit = {}, { x0, x1, side, n }, inn) {
  const z = innerHalf(rake);
  const w = (x1 - x0) / n;
  const [seat, back, rim] = [
    pen(rake.paint.seat, fit.seat ? 0.3 : 0.42, fit.seat ?? 0, saloon, 0.88),
    pen(rake.paint.seat, fit.seat ? 0.34 : 0.46, fit.back ?? 0, saloon, 0.8),
    pen('#d3d7d9', 0.3, 0.5, saloon, 0.8),
  ];
  inn.at(0, 0, 0, 1, side, () => {
    inn.use(DARK).box(x0 + 0.03, FLOOR, z - 0.27, x1 - 0.03, 1.5, z + 0.01, 0, '-y+z');
    inn.use(rim).box(x0, 1.5, z - SEAT_D + 0.03, x1, 1.535, z + 0.01, 0, '+z');
    for (let i = 0; i < n; i++) {
      const [a, b] = [x0 + i * w + 0.008, x0 + (i + 1) * w - 0.008];
      inn.use(seat).box(a, 1.535, z - SEAT_D, b, 1.578, z - 0.05, 0.02, '-y');
      // the back leans: a flat front face, a lip at the top and closed ends
      const [zb, zt] = [z - 0.075, z - 0.012];
      inn.use(back);
      inn.poly([[b, 1.57, zb], [a, 1.57, zb], [a, 1.88, zt - 0.02], [b, 1.88, zt - 0.02]]); // prettier-ignore
      inn.poly([[b, 1.88, zt - 0.02], [a, 1.88, zt - 0.02], [a, 1.905, z + 0.01], [b, 1.905, z + 0.01]]); // prettier-ignore
    }
    for (const [x, s] of [
      [x0, -1],
      [x1, 1],
    ]) {
      inn.use(pen('#c3c9cb', 0.3, 0.2, saloon, 0.85)).box(x + s * 0.02, 1.5, z - SEAT_D + 0.02, x + s * 0.045, 2.1, z + 0.01, 0, '+z');
      inn.use(STEEL);
      inn.tube(
        [
          [x + s * 0.033, FLOOR, z - SEAT_D],
          [x + s * 0.033, 2.6, z - SEAT_D],
          [x + s * 0.033, 2.86, z - SEAT_D - 0.06],
          [x + s * 0.033, 3.27, z - SEAT_D - 0.16],
        ],
        0.016,
        8,
        false,
      );
      inn.box(x + s * 0.02, 1.98, z - SEAT_D - 0.02, x + s * 0.046, 2.02, z + 0.01, 0, '+z');
    }
  });
}

function rails(rake, fit = {}, [a, b], inn) {
  const zr = innerHalf(rake) - 0.62;
  const y = 2.98;
  const doors = doorSpots(rake);
  const top = ridge(rake);
  inn.use(STEEL);
  inn.both(() => {
    inn.tube([[a + 0.4, y, zr], [b - 0.4, y, zr]], 0.016, 8); // prettier-ignore
    for (let x = a + 0.7; x < b - 0.4; x += 1.34) inn.tube([[x, y, zr], [x, 3.3, zr]], 0.011, 6, false); // prettier-ignore
  });
  // poles in the middle of the entrances part into three at hand height
  for (const x of doors) {
    inn.tube([[x, FLOOR, 0], [x, 1.75, 0]], 0.018, 8, false); // prettier-ignore
    for (let k = 0; k < 3; k++) {
      const [c, s] = [Math.cos((k * 2 * Math.PI) / 3) * 0.075, Math.sin((k * 2 * Math.PI) / 3) * 0.075];
      inn.tube([[x, 1.72, 0], [x + c, 1.9, s], [x + c, 2.65, s], [x, 2.83, 0]], 0.013, 6, false); // prettier-ignore
    }
    inn.tube([[x, 2.8, 0], [x, top, 0]], 0.018, 8, false); // prettier-ignore
  }
  if (fit.ring) for (const x of doors) hoop(x, top - 0.14, inn);
  handles(rake, fit, [a, b], zr, y, inn);
}
/** an oval rail under the ceiling round the pole of an entrance */
function hoop(x, y, inn) {
  const ring = Array.from({ length: 29 }, (_, i) => [x + Math.cos((i / 28) * 2 * Math.PI) * 0.62, y, Math.sin((i / 28) * 2 * Math.PI) * 0.4]);
  inn.use(STEEL).tube(ring, 0.014, 6, false);
}
/** grab handles: a strap and a rounded triangle, hanging from the rails between the doorways */
function handles(rake, fit, [a, b], zr, y, inn) {
  const doors = doorSpots(rake);
  const loop = Array.from({ length: 8 }, (_, i) => {
    const t = Math.PI / 2 + (i / 7) * Math.PI * 2;
    const r = 0.062 * (1 + 0.16 * Math.cos(3 * (t - Math.PI / 2)));
    return [Math.cos(t) * r, Math.sin(t) * r];
  });
  for (let x = a + 0.62; x < b - 0.5; x += 0.52) {
    if (doors.some((d) => Math.abs(d - x) < 0.3)) continue;
    inn.both(() => {
      inn.use(pen('#24272a', 0.7, 0, saloon, 0.8)).box(x - 0.014, y - 0.2, zr - 0.004, x + 0.014, y + 0.018, zr + 0.004, 0, '-y+y');
      if (fit.tag) inn.use(pen(fit.tag, 0.6, 0, saloon, 0.9)).box(x - 0.045, y - 0.15, zr - 0.008, x + 0.045, y - 0.07, zr + 0.008);
      inn.use(pen(fit.handle ?? rake.paint.seat, 0.4, 0, saloon, 0.9)).tube(
        loop.map(([p, q]) => [x + p, y - 0.262 + q, zr]),
        0.0095,
        4,
        false,
      );
    });
  }
}
