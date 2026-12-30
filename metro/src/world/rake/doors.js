// Door leaves with rubber edges and windows, the frames round them and the lamps above. The shader slides them (glsl.js).
import { DOOR_FOOT, DOOR_HEAD, DOOR_W, doorSpots, halfWidth } from './layout.js';
import { KIND, pen } from './shape.js';
import { doorHole, flipHole, lining, wall } from './body.js';

const THICK = 0.036;
const RUB = 0.022; // width of the rubber where the leaves meet
const PANES = {
  tall: { u0: 0.13, u1: 0.57, v0: 1.62, v1: 2.86, r: 0.07 },
  split: { u0: 0.12, u1: 0.58, v0: 1.98, v1: 2.88, r: 0.05 },
  round: { u0: 0.13, u1: 0.57, v0: 1.86, v1: 2.86, r: 0.2 },
};

/** how far the outer face of a leaf stands from the skin: flush, or hung in front of it */
export const doorFace = (look) => (look.door.type === 'hung' ? 0.052 : -0.004);

/** @param {{out: Shape, inn: Shape, glass: Shape}} set */
export function drawDoors(rake, look, set) {
  const face = doorFace(look);
  for (const x of doorSpots(rake)) {
    for (const part of [set.out, set.inn, set.glass]) {
      const each = (draw) => part.both(() => [1, -1].forEach((dir) => part.at(x, 0, 0, dir, 1, () => draw(part))));
      if (part === set.out) each((s) => leafOutside(rake, look, face, s));
      if (part === set.inn) each((s) => leafInside(rake, look, face, s));
      if (part === set.glass) each((s) => leafGlass(rake, look, face, s));
      part.mark();
    }
    set.out.both((s) => {
      header(rake, look, x, s);
      seal(rake, face, x, s);
      if (look.door.post) posts(rake, look, x, s);
    });
    if (look.door.mosaic) mosaic(rake, look.door.mosaic, x, set.out);
  }
}
const holeOf = (look) => {
  const { r, ...h } = PANES[look.door.style];
  return { ...h, ru: r, rv: r };
};
const EDGE = DOOR_W / 2 - 0.006;
const [LOW, HIGH] = [DOOR_FOOT + 0.006, DOOR_HEAD - 0.006];
const ROWS = [LOW, 1.9, 2.3, 2.7, HIGH];

/** the leaf that slides towards +x, drawn with the middle of the doorway at 0 */
function leafOutside(rake, look, face, s) {
  const at = wall(rake, face);
  const hole = holeOf(look);
  const skin = pen(rake.paint.door, look.finish.metal > 0.7 ? 0.38 : 0.3, look.finish.metal > 0.7 ? 0.35 : 0.1, KIND.door);
  const rubber = pen('#0f1011', 0.8, 0, KIND.door);
  s.mark(1, 1);
  const stripe = look.door.edge ? RUB + 0.055 : RUB;
  s.use(rubber);
  s.sheet(at, [0.001, RUB], ROWS);
  if (look.door.edge) s.use(pen(rake.paint[look.door.edge], 0.3, 0.05, KIND.door)).sheet(at, [RUB, stripe], ROWS);
  s.use(skin);
  s.sheet(at, [stripe, EDGE], ROWS, [hole], 4);
  s.use(pen('#08090a', 0.1, 0, KIND.door));
  s.rim(at, hole, [0, 0], 0, [0.03, 0.03], -0.003, 4);
  // the edges of the leaf, seen while it stands open
  s.use(rubber);
  const [a, b] = [(v) => at(0.001, v).p, (v) => wall(rake, face - THICK)(0.001, v).p];
  for (let i = 0; i + 1 < ROWS.length; i++) s.poly([b(ROWS[i]), a(ROWS[i]), a(ROWS[i + 1]), b(ROWS[i + 1])], [-1, 0, 0]);
  s.use(pen('#3a3d40', 0.6, 0.3, KIND.door));
  const out = (u, v, k) => wall(rake, face - k)(u, v).p;
  s.poly([out(0.001, LOW, THICK), out(EDGE, LOW, THICK), out(EDGE, LOW, 0), out(0.001, LOW, 0)], [0, -1, 0]);
  s.poly([out(0.001, HIGH, 0), out(EDGE, HIGH, 0), out(EDGE, HIGH, THICK), out(0.001, HIGH, THICK)], [0, 1, 0]);
  for (let i = 0; i + 1 < ROWS.length; i++)
    s.poly([out(EDGE, ROWS[i], 0), out(EDGE, ROWS[i], THICK), out(EDGE, ROWS[i + 1], THICK), out(EDGE, ROWS[i + 1], 0)], [1, 0, 0]);
}

function leafInside(rake, look, face, s) {
  const at = lining(rake, face - THICK);
  const hole = flipHole(holeOf(look));
  s.mark(1, 1);
  s.use(pen('#c3c8c9', 0.35, 0.3, KIND.doorIn, 0.8));
  s.sheet(at, [-EDGE, -RUB], ROWS, [hole], 4);
  s.use(pen('#121314', 0.8, 0, KIND.doorIn, 0.6));
  s.sheet(at, [-RUB, -0.001], ROWS);
  s.rim(at, hole, [0, 0], 0, [0.03, 0.03], -0.012, 4);
}
function leafGlass(rake, look, face, s) {
  s.mark(1, 1).use(pen('#0c1416', 0.04, 0, KIND.doorGlass, 0.62));
  s.pane(wall(rake, face - 0.012), holeOf(look), [], [2.0, 2.3, 2.6], 0, 0.006, 0.006, 4);
}

/** heights at which the skin of the car bends, so that what lies on it lies close */
const SKIN = [DOOR_FOOT, 1.12, 1.9, 2.2, 2.5, 2.8, DOOR_HEAD];
/** dark frames either side of a doorway */
function posts(rake, look, x, s) {
  s.use(pen(look.door.post, 0.45, 0.1)).mark();
  for (const k of [-1, 1]) {
    const u = x + k * (DOOR_W / 2 + 0.03);
    s.sheet(
      (a, v) => {
        const q = wall(rake, 0.003)(a, v);
        return q;
      },
      [u - 0.035, u + 0.035],
      SKIN,
    );
  }
}
/** squares of colour in a frame beside and over a doorway, to its left as one looks at it from either side; the set changes from door to door */
function mosaic(rake, sets, x, out) {
  const i = Math.round((x + 100) / 5.36);
  const [main, foot, top, lid, spot] = sets[i % sets.length];
  const w = DOOR_W / 2;
  const at = wall(rake, 0.003);
  const tile = (side) => (u0, u1, v0, v1, c) => out.use(pen(c, 0.32, 0.05)).sheet(at, [side * x + u0, side * x + u1], [v0, ...SKIN.filter((v) => v > v0 && v < v1), v1]);
  for (const side of [1, -1])
    out.at(0, 0, 0, side, side, () => {
      const put = tile(side);
      put(-w - 0.32, -w - 0.01, 1.62, DOOR_HEAD, main);
      put(-w - 0.32, -w - 0.01, 0.98, 1.62, foot);
      put(-w - 0.32, -w - 0.12, 2.1, 2.5, spot);
      put(-w - 0.46, -w - 0.32, 2.2, DOOR_HEAD + 0.1, top);
      put(-w - 0.32, -w - 0.01, DOOR_HEAD, DOOR_HEAD + 0.15, top);
      put(-w - 0.01, 0.1, DOOR_HEAD + 0.02, DOOR_HEAD + 0.15, lid);
      put(-w - 0.2, -w - 0.01, 1.2, 1.4, main);
    });
}

/** a rubber lip behind the closed leaves, so no light comes round their edges; it has a face to either side */
function seal(rake, face, x, s) {
  const hole = doorHole(x);
  const at = wall(rake, face - THICK - 0.005);
  s.use(pen('#0e0f10', 0.85, 0, KIND.plain, 0.6)).mark();
  s.rim(at, hole, [-0.004, -0.004], 0, [0.03, 0.028], 0);
  s.rim(at, hole, [0.03, 0.028], -0.004, [-0.004, -0.004], -0.004);
}

/** lamp over the doorway, the rail of hung doors and the seal round flush ones */
function header(rake, look, x, s) {
  const z = halfWidth(rake, 3.12);
  if (look.door.type === 'hung') {
    s.use(pen(rake.paint.body, 0.42, 0.7)).mark();
    s.box(x - 1.42, DOOR_HEAD - 0.012, z - 0.05, x + 1.42, DOOR_HEAD + 0.115, z + 0.085, 0.02, '-z');
    s.use(pen('#5d6265', 0.5, 0.7));
    s.box(x - 1.42, DOOR_FOOT - 0.05, halfWidth(rake, 1.08) - 0.02, x + 1.42, DOOR_FOOT - 0.004, halfWidth(rake, 1.08) + 0.068, 0.006, '-z');
  }
  const proud = look.door.type === 'hung' ? 0.085 : 0;
  s.use(pen('#24272a', 0.5)).mark();
  s.box(x - 0.09, 3.085, z - 0.02 + proud, x + 0.09, 3.13, z + 0.016 + proud, 0.006, '-z');
  s.use(pen('#ff8a1c', 0.3, 0, KIND.doorLamp)).mark(0, 1);
  s.box(x - 0.075, 3.094, z + proud, x + 0.075, 3.121, z + 0.021 + proud, 0.004, '-z');
  s.mark();
}
