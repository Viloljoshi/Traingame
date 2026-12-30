// The shell of a car: side walls with rounded window and door openings, glass, roof skin, end walls and the bellows between cars.
import { DOOR_FOOT, DOOR_HEAD, DOOR_W, EAVE, FLOOR, GAP, WALL, doorSpots, halfWidth, roofLine, windowsOf } from './layout.js';
import { KIND, pen, roundedOutline, vec } from './shape.js';

const SILL = 0.8;
const ROWS = [SILL, 0.92, 1.12, 1.9, 2.2, 2.5, 2.8, EAVE];
const BLACK = pen('#0a0b0d', 0.1);
const RUBBER = pen('#101112', 0.75);
/** the passage between cars: half width, foot and head */
export const PASSAGE = { half: 0.78, foot: 1.1, head: 3.1 };

/** the outer face of the right-hand wall: u along the car, v height; `off` metres further out */
export const wall =
  (rake, off = 0) =>
  (u, v) => {
    const e = 0.01;
    const k = (halfWidth(rake, v + e) - halfWidth(rake, v - e)) / (2 * e);
    const n = vec.unit([0, -k, 1]);
    return { p: vec.along([u, v, halfWidth(rake, v)], n, off), n };
  };
/** the same wall seen from inside: u runs backwards so that it stays right-handed */
export const lining =
  (rake, off = -WALL) =>
  (u, v) => {
    const { p, n } = wall(rake, off)(-u, v);
    return { p, n: n.map((q) => -q) };
  };
export const flipHole = (h) => ({ ...h, u0: -h.u1, u1: -h.u0 });
export const doorHole = (x, more = 0) => ({ u0: x - DOOR_W / 2 - more, u1: x + DOOR_W / 2 + more, v0: DOOR_FOOT, v1: DOOR_HEAD, ru: 0.03, rv: 0.03 });

/** where the straight part of a car ends: rear, front */
export const spanOf = (rake, nose) => [-(rake.carL / 2 - GAP), nose ? nose.x0 : rake.carL / 2 - GAP];

/** @param {{out: Shape, inn: Shape, glass: Shape}} set */
export function drawShell(rake, look, nose, set) {
  const { out, glass } = set;
  const [x0, x1] = spanOf(rake, nose);
  const windows = windowsOf(rake, look.win, !!nose);
  const doors = doorSpots(rake).map((x) => doorHole(x));
  const at = wall(rake);
  out.both(() => {
    out.use(pen(rake.paint.body, 0.4, 0.5, KIND.skin)).mark();
    out.sheet(at, [x0, x1], ROWS, [...windows, ...doors], 5);
    for (const h of windows) paneOf(rake, h, set);
    for (const h of doors) {
      out.use(RUBBER);
      out.rim(at, h, [0, 0], 0, [0, 0], -WALL);
      out.use(pen('#8f9598', 0.45, 0.8));
      out.box(h.u0 - 0.03, 1.055, halfWidth(rake, 1.08) - 0.06, h.u1 + 0.03, DOOR_FOOT, halfWidth(rake, 1.08) + 0.055, 0.008);
    }
    // the gutter above the doors
    out.use(pen(rake.paint.roof, 0.5, 0.5));
    const h = halfWidth(rake, EAVE);
    out.box(x0, EAVE - 0.012, h - 0.02, x1, EAVE + 0.014, h + 0.016, 0.004, '-z');
  });
  glass.mark();
  roofSkin(rake, x0, x1, out);
  for (const end of nose ? [-1] : [-1, 1]) endWall(rake, x0, end, set);
  underside(rake, x0, x1, out);
}

/** a bonded pane: black printed border, tinted glass a few millimetres behind the skin, and the reveal seen from inside */
function paneOf(rake, h, { out, inn, glass }) {
  const at = wall(rake);
  out.use(BLACK);
  out.rim(at, h, [0, 0], 0, [0.004, 0.004], -0.006, 5);
  out.rim(at, h, [0.004, 0.004], -0.006, [0.035, 0.035], -0.006, 5);
  glass.use(pen('#0c1416', 0.04, 0, KIND.glass, 0.62));
  glass.pane(at, h, [], [2.2, 2.45, 2.7], -0.012, 0.004, 0.004, 5);
  inn.use(pen('#15171a', 0.6, 0, KIND.saloon, 0.7));
  inn.rim(at, h, [0.035, 0.035], -0.015, [0.012, 0.012], -0.015, 5);
  inn.use(pen('#c9cdcd', 0.5, 0, KIND.saloon, 0.75));
  inn.rim(at, h, [0.012, 0.012], -0.015, [0, 0], -WALL, 5);
}

export function roofSkin(rake, x0, x1, out, n = 12) {
  const line = roofLine(rake, n);
  const at = (u, v) => {
    const i = Math.round(v);
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(n, i + 1)]];
    const up = i === n ? [0, 1, 0] : vec.unit([0, -(b[1] - a[1]), b[0] - a[0]]);
    return { p: [u, ...line[i]], n: up };
  };
  out.use(pen(rake.paint.roof, 0.6, 0.35, KIND.roof));
  out.both(() =>
    out.sheet(
      at,
      [x0, x1],
      line.map((_, i) => i),
    ),
  );
  if (n < 12) return;
  // stiffening beads pressed into the roof
  for (const z of [0.18, 0.36, 0.54, 0.72, 0.9]) {
    const y = roofHeight(rake, z);
    out.both(() => out.box(x0 + 0.1, y - 0.01, z - 0.012, x1 - (x1 > 10 ? 0.1 : 0.05), y + 0.012, z + 0.012, 0, '-y-x+x'));
  }
}
/** height of the bare roof z metres from its middle */
export function roofHeight(rake, z) {
  const line = roofLine(rake, 24);
  const i = Math.max(
    1,
    line.findIndex(([, h]) => h <= Math.abs(z)),
  );
  const [a, b] = [line[i - 1], line[i]];
  return a[0] + ((b[0] - a[0]) * (a[1] - Math.abs(z))) / (a[1] - b[1] || 1);
}

function underside(rake, x0, x1, out) {
  const h = halfWidth(rake, SILL);
  out.use(pen('#2a2c2d', 0.9, 0, KIND.frame, 0.35));
  out.poly(
    [
      [x0, SILL + 0.12, h],
      [x0, SILL + 0.12, -h],
      [x1, SILL + 0.12, -h],
      [x1, SILL + 0.12, h],
    ],
    [0, -1, 0],
  );
  out.both(() =>
    out.poly(
      [
        [x1, SILL, h - 0.025],
        [x0, SILL, h - 0.025],
        [x0, SILL + 0.12, h - 0.025],
        [x1, SILL + 0.12, h - 0.025],
      ],
      [0, 0, -1],
    ),
  );
}

/** the end wall round the passage, and half of the bellows */
function endWall(rake, x0, end, { out, inn }) {
  const side = [...ROWS.map((y) => [y, halfWidth(rake, y)]), ...roofLine(rake, 12).slice(1)];
  const { half, foot, head } = PASSAGE;
  const x = Math.abs(x0);
  out.at(0, 0, 0, end, 1, () => {
    out.use(pen('#4a4e51', 0.7, 0.1, KIND.plain, 0.45));
    const at = (y, z) => [x, y, z];
    for (let i = 0; i + 1 < side.length; i++) {
      const [[y0, h0], [y1, h1]] = [side[i], side[i + 1]];
      const cuts = [y0, ...[foot, head].filter((y) => y > y0 && y < y1), y1];
      const h = (y) => h0 + ((h1 - h0) * (y - y0)) / (y1 - y0 || 1);
      for (let k = 0; k + 1 < cuts.length; k++) {
        const [a, b] = [cuts[k], cuts[k + 1]];
        const open = (a + b) / 2 > foot && (a + b) / 2 < head;
        if (!open) out.poly([at(a, h(a)), at(a, -h(a)), at(b, -h(b)), at(b, h(b))], [1, 0, 0]);
        else
          for (const s of [1, -1]) {
            const q = [at(a, s * h(a)), at(a, s * half), at(b, s * half), at(b, s * h(b))];
            out.poly(s > 0 ? q : q.reverse(), [1, 0, 0]);
          }
      }
    }
    bellows(out, x, rake.width / 2 - 0.2);
    jumpers(out, x);
  });
  inn.at(0, 0, 0, end, 1, () => passage(inn, x));
}
/** rubber folds; the last one is a hair short of the middle of the gap, where the next car's begins */
function bellows(out, x, h) {
  const box = { u0: -h, u1: h, v0: 0.94, v1: EAVE + 0.24, ru: 0.3, rv: 0.3 };
  const n = 10;
  const rings = Array.from({ length: n + 1 }, (_, i) =>
    roundedOutline(box, i % 2 ? 0.055 : 0, i % 2 ? 0.055 : 0, 3).map(([z, y]) => [x + ((GAP + 0.004) * i) / n, y, -z]),
  );
  out.use(pen('#2b2d30', 0.85, 0, KIND.plain, 0.6));
  for (let i = 0; i < n; i++)
    for (let k = 0; k < rings[0].length; k++) {
      const j = (k + 1) % rings[0].length;
      out.poly([rings[i][k], rings[i + 1][k], rings[i + 1][j], rings[i][j]].reverse());
    }
}
/** cables hanging from car to car beside the passage */
function jumpers(out, x) {
  out.use(pen('#141516', 0.7, 0, KIND.frame, 0.6));
  for (const z of [-1.22, -1.15, 1.18, 1.25])
    out.tube(
      [
        [x - 0.02, 0.98, z],
        [x + 0.08, 0.86, z],
        [x + GAP * 0.6, 0.74, z],
        [x + GAP, 0.7, z],
      ],
      0.018,
      5,
      false,
    );
  out.use(pen('#2e3133', 0.8, 0.2, KIND.frame, 0.5));
  out.box(x - 0.1, 0.62, -0.13, x + GAP, 0.82, 0.13, 0.02);
}
/** walls, floor and ceiling of the wide passage */
function passage(inn, x) {
  const { half, foot, head } = PASSAGE;
  const [a, b] = [x - WALL, x + GAP + 0.002];
  const quad = (p, n) => inn.poly(p, n);
  inn.use(pen('#54595c', 0.7, 0, KIND.saloon, 0.7));
  quad([[a, FLOOR, half], [b, FLOOR, half], [b, FLOOR, -half], [a, FLOOR, -half]], [0, 1, 0]); // prettier-ignore
  inn.use(pen('#b9bec0', 0.6, 0, KIND.saloon, 0.75));
  quad([[a, head, -half], [b, head, -half], [b, head, half], [a, head, half]], [0, -1, 0]); // prettier-ignore
  for (const s of [1, -1]) {
    const q = [[b, foot, s * half], [a, foot, s * half], [a, head, s * half], [b, head, s * half]]; // prettier-ignore
    quad(s > 0 ? q : q.reverse(), [0, 0, -s]);
  }
}
