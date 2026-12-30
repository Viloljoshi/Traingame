// The room: walls, pillars, window rubbers, ceiling and floor, the wall behind a driver or the open end towards the saloon. All drawn on the one skin of plan.js.
import { add, clamp, cross, frame, lerp, rounded, sub, unit } from './build.js';
import { onWindow, outline } from './plan.js';

const COVER = 0.022; // the rubbers overlap the edge of a window opening by this much
const mirror = (s) => ({ a: (y) => -s.a(y), b: (y) => -s.b(y), name: s.name });

/** a piece of the skin between two lines (s as functions of the height) and two heights (as functions of the share across) */
export function patch(kit, plan, piece, s) {
  const { a, b, y0, y1, na = 1, nb = 1, off = 0 } = piece;
  kit.body.grid(
    (t, k) => {
      const y = lerp(y0(t), y1(t), k);
      const along = lerp(a(y), b(y), t);
      return { p: plan.at(along, y, off), n: plan.inward(along, y) };
    },
    na,
    nb,
    s,
  );
}
/** the whole room */
export function buildShell(kit, plan) {
  walls(kit, plan);
  for (const w of plan.windows) rubber(kit, plan, w);
  pillars(kit, plan);
  lid(kit, plan, plan.ceiling, kit.mat.ceiling, -1);
  lid(kit, plan, plan.floor, kit.mat.floor, 1);
  trims(kit, plan);
  if (plan.look.driver) {
    backWall(kit, plan);
    sideDoor(kit, plan);
  } else openEnd(kit, plan);
}
/** the solid parts: under and over each window, and between them */
function walls(kit, plan) {
  const { wall, low } = kit.mat;
  const { floor, ceiling, windows } = plan;
  const split = plan.look.driver ? 1.62 : 1.5;
  const flat = (y) => () => y;
  for (const w of windows) {
    const na = w.cuts;
    patch(kit, plan, { ...w, y0: flat(floor), y1: flat(split), na, nb: 2 }, low);
    patch(kit, plan, { ...w, y0: flat(split), y1: w.y0, na, nb: 2 }, wall);
    patch(kit, plan, { ...w, y0: w.y1, y1: flat(ceiling), na, nb: 6 }, wall);
  }
  for (const s of [...plan.solids, ...plan.solids.map(mirror)]) {
    const na = s.name === 'rear' ? 4 : 2;
    const more = s.a(2) < s.b(2) ? 0.012 : -0.012; // reaches a little behind its neighbours, so no light shows at the joint
    const span = { a: (y) => s.a(y) - more, b: (y) => s.b(y) + more, na, off: -0.002 };
    patch(kit, plan, { ...span, y0: flat(floor), y1: flat(split), nb: 2 }, low);
    patch(kit, plan, { ...span, y0: flat(split), y1: flat(ceiling), nb: 18 }, wall);
  }
}
/** an outline round a window, moved out (negative: in) by d; same number of points for every d */
function loop(plan, w, d, off, r) {
  const wide = Math.abs(w.b(plan.eye[1]) - w.a(plan.eye[1]));
  const high = w.y1(0.5) - w.y0(0.5);
  const cut = 5;
  const pts = rounded(-d, wide + d, -d, high + d, Math.max(0.01, r + d), 6);
  const fine = pts.flatMap((q, i) => {
    const b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - q[0], b[1] - q[1]) / (0.6 / cut)));
    return Array.from({ length: n }, (_, k) => [lerp(q[0], b[0], k / n), lerp(q[1], b[1], k / n)]);
  });
  return { wide, high, fine, off };
}
/** the black rubber that holds a pane, from the wall lining over the edge down to the glass */
function rubber(kit, plan, w) {
  const steps = [
    [COVER, 0.0012],
    [COVER - 0.004, 0.012],
    [0.004, 0.014],
    [-0.006, 0.006],
    [-0.009, -0.03],
  ];
  const base = loop(plan, w, 0, 0, w.r);
  const lines = steps.map(([d, off]) =>
    base.fine.map((q) => {
      const [u, v] = grown(q, base, w.r, d);
      return onWindow(plan, w, u / base.wide, v / base.high, off);
    }),
  );
  const way = w.name.endsWith('L') ? -1 : 1; // left windows run the other way along the wall
  kit.body.loft(lines, kit.mat.rubber, { closed: true, side: way });
}
/** a point on a rounded rectangle moved outwards by d */
function grown([u, v], { wide, high }, r, d) {
  const c = [clamp(u, r, wide - r), clamp(v, r, high - r)];
  const n = unit([u - c[0], v - c[1], 0]);
  return [u + n[0] * d, v + n[1] * d];
}
/** slim mouldings over the screen pillars */
function pillars(kit, plan) {
  const { post, thin, sill, ceiling } = plan;
  const section = [
    [COVER - 0.004, 0.0],
    [COVER, 0.018],
    [COVER + 0.008, 0.026],
    [thin - COVER - 0.008, 0.026],
    [thin - COVER, 0.018],
    [thin - COVER + 0.004, 0.0],
  ];
  for (const way of [1, -1]) {
    const rows = section.map(([d, off]) => Array.from({ length: 21 }, (_, i) => plan.at(way * (post + d), lerp(sill - 0.1, ceiling, i / 20), off)));
    kit.body.loft(rows, kit.mat.pillar, { side: way });
  }
}
/** ceiling (side -1, seen from below) or floor (side 1) */
function lid(kit, plan, y, s, side) {
  const half = outline(plan, y, 120).slice(60);
  const n = [0, side, 0];
  const across = 8;
  const rows = half.map(([x, , z]) =>
    Array.from({ length: across + 1 }, (_, i) => {
      const p = [x, y, lerp(-z, z, i / across)];
      return { p, n, k: kit.body.vert(p, n, s) };
    }),
  );
  kit.body.weave(rows);
}
/** skirting, a line in the paint of the train and the ledge under the side windows */
function trims(kit, plan) {
  const { mat, body } = kit;
  const run = (way, y, from, to, n = 24) => {
    const [a, b] = [from, to].map((x) => plan.alongTo(x)(y));
    return Array.from({ length: n + 1 }, (_, i) => way * lerp(a, b, i / n));
  };
  const strip = (way, x0, x1, y0, y1, off, s) => {
    const along = run(way, (y0 + y1) / 2, x0, x1);
    const at = (y, o) => along.map((q) => plan.at(q, y, o));
    body.loft([at(y0, 0), at(y0, off), at(y1, off), at(y1, 0)], s, { side: -way });
  };
  const ledge = plan.look.driver ? 1.62 : 1.5;
  const front = plan.eye[0] + (plan.look.driver ? 0.55 : 0.75);
  for (const way of [1, -1]) {
    strip(way, front, plan.back, plan.floor, plan.floor + 0.1, 0.012, mat.rubber);
    strip(way, front, plan.back, ledge - 0.011, ledge + 0.011, 0.008, mat.accent);
  }
}
/** half of the opening towards the saloon, from the floor up and over: inside the lining, the slanting panel and the ceiling of world/rake */
const gate = (plan) => [
  [plan.floor, plan.half - 0.035],
  [2.0, plan.half - 0.035],
  [2.98, plan.half - 0.11],
  [3.22, 0.98],
  [3.27, 0.5],
];
/** the open end of a driverless train: a slim portal that closes the difference between this room and the saloon */
function openEnd(kit, plan) {
  const { floor, ceiling, back } = plan;
  const inner = gate(plan);
  const outer = [floor, lerp(floor, ceiling, 0.5), ceiling - 0.24, ceiling - 0.08, ceiling].map((y, i) => [y, i < 4 ? plan.at(plan.alongTo(back)(y), y)[2] : 0.5]);
  const ring = (pts, x, grow = 0) => [...pts.map(([y, z]) => [x, y, -z - grow]), ...pts.map(([y, z]) => [x, y, z + grow]).reverse()];
  const [front, rear] = [back + 0.03, back - 0.065]; // over the end of the saloon's own lining, 0.04 behind
  kit.body.loft([ring(outer, front, 0.02), ring(inner, front), ring(inner, rear), ring(outer, rear, 0.02)], kit.mat.pillar, { side: 1 });
  kit.body.box([back - 0.018, floor + 0.001, 0], [0.1, 0.006, plan.half * 2], kit.mat.dull, { r: 0.002, seg: 1 }); // threshold
}
/** the wall behind the driver with the way through to the saloon */
function backWall(kit, plan) {
  const { mat, body } = kit;
  const x = plan.back;
  const edge = (y) => plan.at(plan.alongTo(x)(y), y)[2];
  const row = (y) => Array.from({ length: 9 }, (_, i) => [x, y, lerp(-edge(y), edge(y), i / 8)]);
  const heights = Array.from({ length: 13 }, (_, i) => lerp(plan.floor, plan.ceiling, i / 12));
  body.loft(heights.map(row), mat.wall, { side: -1 });
  const f = frame([x, plan.floor, 0.22], [0, 0, -1], [0, 1, 0]); // u to the train's left, n ahead
  kit.at(f, () => {
    body.box([0, 1.0, 0.012], [0.74, 1.98, 0.024], mat.pillar, { r: 0.006 });
    body.box([0, 0.99, 0.026], [0.66, 1.9, 0.022], mat.low, { r: 0.01, seg: 2 });
    body.plate(rounded(-0.2, 0.2, 1.05, 1.72, 0.05), 0.036, 0.041, mat.rubber);
    body.plate(rounded(-0.18, 0.18, 1.07, 1.7, 0.04), 0.04, 0.043, mat.gloss);
    handle(kit, 0.27, 0.95, 0.037);
    kit.text('प्रवासी कक्ष  PASSENGER SALOON', 0, 1.8, 0.018, '#23292c', { z: 0.037 });
  });
  cabinet(kit, frame([x, plan.floor, -0.72], [0, 0, -1], [0, 1, 0]), plan);
}
/** lever and plate of a door */
function handle(kit, x, y, z) {
  const { body, mat } = kit;
  body.plate(rounded(x - 0.022, x + 0.022, y - 0.08, y + 0.08, 0.02), z, z + 0.004, mat.steel);
  body.tube(
    [
      [x, y + 0.03, z],
      [x, y + 0.03, z + 0.045],
      [x - 0.02, y + 0.03, z + 0.055],
      [x - 0.12, y + 0.03, z + 0.055],
    ],
    0.009,
    mat.steel,
  );
}
/** the cupboard with the breakers, beside it the extinguisher */
function cabinet(kit, f, plan) {
  const { body, mat } = kit;
  const high = plan.ceiling - plan.floor - 0.16;
  kit.at(f, () => {
    body.box([0.05, high / 2 + 0.02, 0.09], [0.86, high, 0.18], mat.wall, { r: 0.012, seg: 2 });
    for (const [y0, y1] of [
      [0.08, 0.86],
      [0.9, high - 0.06],
    ]) {
      body.box([0.05, (y0 + y1) / 2, 0.184], [0.78, y1 - y0, 0.016], mat.low, { r: 0.006 });
      body.box([0.37, (y0 + y1) / 2, 0.196], [0.022, 0.09, 0.012], mat.black, { r: 0.004 });
    }
    for (let i = 0; i < 9; i++) body.box([0.05, 0.2 + i * 0.03, 0.193], [0.5, 0.009, 0.006], mat.seam, { r: 0.002 });
    kit.text('⚡ 110 V  415 V', -0.1, high - 0.14, 0.022, '#16181a', { z: 0.192, back: '#eebf14' });
    kit.text('उपकरण कपाट\nEQUIPMENT CUPBOARD', 0.02, high - 0.24, 0.018, '#23292c', { z: 0.192 });
  });
  kit.boxes.push([plan.back, plan.floor, f.o[2] - 0.46, plan.back + 0.17, plan.floor + high, f.o[2] + 0.36]);
}
/** the driver's own door in each side wall: joint, handle and rails */
function sideDoor(kit, plan) {
  const { mat, body } = kit;
  const [d0, d1] = plan.door;
  const [x0, x1] = [d0 + 0.055, d1 - 0.075];
  const [y0, y1] = [plan.floor + 0.12, plan.ceiling - 0.13];
  for (const way of [1, -1]) {
    const line = (pts) => body.tube(pts, 0.005, mat.rubber, 5);
    const on = (x, y, off = 0.001) => plan.at(way * plan.alongTo(x)(y), y, off);
    const up = (x) => Array.from({ length: 9 }, (_, i) => on(x, lerp(y0, y1, i / 8)));
    line([...up(x0), ...up(x1).reverse(), up(x0)[0]]);
    const f = frame(on(x0 - 0.1, 1.72, 0), [way, 0, 0], [0, 1, 0]);
    kit.at(f, () => handle(kit, way * -0.02, 0, 0.001));
    const n = plan.inward(way * plan.alongTo(x1)(1.8), 1.8);
    rail(kit, on(x1 - 0.06, 1.4), on(x1 - 0.06, 2.4), n);
    rail(kit, on(x0 + 0.022, 2.12), on(x0 + 0.022, 2.62), n); // short: the end of the desk is below
  }
}
/** a grab rail between two points of a wall, standing off along n */
export function rail(kit, a, b, n, r = 0.014, s = kit.mat.steel) {
  const out = 0.055;
  const dir = unit(sub(b, a));
  const at = (p, k, o) => add(add(p, dir, k), n, o);
  kit.body.tube(
    [at(a, 0, 0), at(a, 0, out - 0.02), at(a, 0.012, out - 0.005), at(a, 0.03, out), at(b, -0.03, out), at(b, -0.012, out - 0.005), at(b, 0, out - 0.02), at(b, 0, 0)],
    r,
    s,
    10,
  );
  for (const p of [a, b]) {
    const f = frame(add(p, n, 0.0005), dir, cross(n, dir));
    kit.body.in(f, (k) => k.turn(0, 0, [[0.026, 0], [0.026, 0.004], [0.022, 0.007], [0, 0.007]], s, 14)); // prettier-ignore
  }
}
