// The room itself: front wall, side walls, ceiling, floor and back wall, with real window openings. The front follows the outside skin.
import { halfW, layoutFor } from '../cargeo.js';
import { STYLE } from '../livery.js';
import { WINDOWS, halfAt, mirrored, outline, surface } from '../frontShape.js';
import { add, cross, dot, frame, mix, stuff, sub, unit } from './build.js';

/** height of the cab floor above the rail, metres */
export const FLOOR = 1.16;
/** height of the ceiling above the rail, metres */
export const CEILING = 3.4;
/** thickness of the wall between the outer skin and the lining, metres */
export const WALL = 0.09;
const GLASS = 0.022; // the panes sit this far behind the outer skin
const DEPTH = 2.35; // from the nose to the back wall
const CELL = 0.15;
const MARGIN = 0.075; // wall kept in one piece round each window
const HIDDEN = new Set(['upper', 'blind']); // closed from inside: display boxes and the blind gear stand in front of them

/**
 * the inside of one front, measured from the outside skin
 * @param {object} rake an entry of RAKES @param {string} id its name
 */
export function frontOf(rake, id) {
  const kind = STYLE[id].face;
  const W = rake.width;
  const nose = (rake.carLen - 0.24) / 2;
  const skin = surface(kind, nose, W, halfW);
  const half = (z) => halfAt(z, W, halfW);
  const round = (u, z) => {
    const y = half(z) * Math.sin((u * Math.PI) / 2);
    return [skin(y, z), y];
  };
  /** point d metres inside the skin at u (-1 the right wall, 1 the left wall) and height z */
  const inner = (u, z, d = WALL) => {
    const a = round(Math.max(-1, u - 0.004), z);
    const b = round(Math.min(1, u + 0.004), z);
    const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [x, y] = round(u, z);
    return [x - ((b[1] - a[1]) / m) * d, y + ((b[0] - a[0]) / m) * d, z];
  };
  const uOf = (y, z) => (Math.asin(Math.max(-1, Math.min(1, y / half(z)))) * 2) / Math.PI;
  const at = (y, z, d = WALL) => inner(uOf(y, z), z, d);
  return { kind, id, nose, back: nose - DEPTH, half, inner, uOf, at, side: (z, d = WALL) => halfW(z, W) - d, door: sideWindow(rake, id), panes: panesOf(kind) };
}
/** the window beside the motorman, where the outside has it */
function sideWindow(rake, id) {
  const c = layoutFor(rake, rake.carLen, true, id).find((q) => q.t === 'c');
  return { a: c.a, b: c.b, z0: c.z0 ?? 2.05, z1: c.z1 ?? 2.9 };
}
/** the windscreens that can be looked through, left one first */
function panesOf(kind) {
  const all = WINDOWS[kind === 'vande' ? 'ac' : kind];
  return Object.entries(all)
    .filter(([name]) => !HIDDEN.has(name))
    .flatMap(([, w]) => (w[0] < 0 && w[1] > 0 ? [w] : [mirrored(w, 1), mirrored(w, -1)]))
    .map((w) => ({ loop: finer(outline(...w)), y0: w[0], y1: w[1], z0: w[2], z1: w[3], r: w[4], splay: w[5] || 0 }));
}
/** long sides cut into pieces, so they can follow a curved wall */
function finer(pts) {
  return pts.flatMap((q, i) => {
    const b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - q[0], b[1] - q[1]) / CELL));
    return Array.from({ length: n }, (_, k) => [q[0] + ((b[0] - q[0]) * k) / n, q[1] + ((b[1] - q[1]) * k) / n]);
  });
}
/** numbers from a to b that include every stop given and leave no gap wider than a cell */
function ruler(a, b, stops, cell = CELL) {
  const marks = [...new Set([a, b, ...stops.filter((q) => q > a + 1e-4 && q < b - 1e-4)])].sort((p, q) => p - q);
  return marks.flatMap((m, i) => {
    if (i + 1 === marks.length) return [m];
    const n = Math.max(1, Math.ceil((marks[i + 1] - m) / cell));
    return Array.from({ length: n }, (_, k) => m + ((marks[i + 1] - m) * k) / n);
  });
}
/** normal of the surface P at (s, t), towards the inside of the room */
function normalOf(P, s, t, into) {
  const e = 0.003;
  const n = unit(cross(sub(P(s + e, t), P(s - e, t)), sub(P(s, t + e), P(s, t - e))));
  return dot(n, into) < 0 ? n.map((v) => -v) : n;
}

/** a wall through P(s, t) on a net of lines, with holes; the wall is joined to each hole's outline without a crack */
function wall(b, P, into, S, T, holes, paint) {
  const known = new Map(); // each point is worked out once and shared by the cells round it
  const point = (s, t, c) => {
    const key = `${s},${t},${c.c}`;
    if (known.has(key)) return known.get(key);
    const p = P(s, t);
    const n = normalOf(P, s, t, into);
    const q = { p, n, k: b.vert(p, n, c) };
    known.set(key, q);
    return q;
  };
  const inHole = (s, t) => holes.some((h) => s > h.s0 && s < h.s1 && t > h.t0 && t < h.t1);
  for (let j = 0; j + 1 < T.length; j++)
    for (let i = 0; i + 1 < S.length; i++) {
      const mid = [(S[i] + S[i + 1]) / 2, (T[j] + T[j + 1]) / 2];
      if (inHole(...mid)) continue;
      const c = paint(...mid);
      b.patch(point(S[i], T[j], c), point(S[i + 1], T[j], c), point(S[i + 1], T[j + 1], c), point(S[i], T[j + 1], c));
    }
  for (const h of holes) {
    const c = paint((h.s0 + h.s1) / 2, h.t1);
    const edge = [
      ...S.filter((s) => s > h.s0 - 1e-6 && s < h.s1 - 1e-6).map((s) => [s, h.t0]),
      ...T.filter((t) => t > h.t0 - 1e-6 && t < h.t1 - 1e-6).map((t) => [h.s1, t]),
      ...S.filter((s) => s > h.s0 + 1e-6 && s < h.s1 + 1e-6)
        .reverse()
        .map((s) => [s, h.t1]),
      ...T.filter((t) => t > h.t0 + 1e-6 && t < h.t1 + 1e-6)
        .reverse()
        .map((t) => [h.s0, t]),
    ];
    stitch(b, h, edge, h.loop, (q) => point(q[0], q[1], c));
  }
}
/** fills the ring between two closed outlines round the same middle */
function stitch(b, h, outer, inner, point) {
  const cs = (h.s0 + h.s1) / 2;
  const ct = (h.t0 + h.t1) / 2;
  const [hs, ht] = [(h.s1 - h.s0) / 2, (h.t1 - h.t0) / 2];
  const sorted = (pts) => pts.map((q) => ({ q, a: Math.atan2((q[1] - ct) / ht, (q[0] - cs) / hs) })).sort((p, q) => p.a - q.a);
  const [A, B] = [sorted(outer), sorted(inner)].map((l) => l.map((e) => ({ ...point(e.q), a: e.a })));
  const wrap = (l, i) => ({ ...l[i % l.length], a: l[i % l.length].a + (i >= l.length ? 2 * Math.PI : 0) });
  let [i, j] = [0, 0];
  while (i < A.length || j < B.length) {
    const [a, a2, c, c2] = [wrap(A, i), wrap(A, i + 1), wrap(B, j), wrap(B, j + 1)];
    if (j >= B.length || (i < A.length && a2.a <= c2.a)) {
      b.facet(a, a2, c);
      i++;
    } else {
      b.facet(a, c2, c);
      j++;
    }
  }
}
/** a sash round a closed line of wall points: profile [[away from the opening, into the room], ...] */
function sash(b, pts, normals, prof, s) {
  const n = pts.length;
  const rows = pts.map((p, i) => {
    const along = unit(sub(pts[(i + 1) % n], pts[(i + n - 1) % n]));
    const nn = normals[i];
    const out = unit(cross(nn, along)); // away from the opening
    const q = prof.map(([a, c]) => add(add(p, out, a), nn, c));
    const face = prof.map((_, k) => {
      const [p0, p1] = [prof[Math.max(0, k - 1)], prof[Math.min(prof.length - 1, k + 1)]];
      const [da, dc] = [p1[0] - p0[0], p1[1] - p0[1]];
      return unit(
        add(
          out.map((v) => v * dc),
          nn,
          -da,
        ),
      );
    });
    return q.map((p1, k) => ({ p: p1, n: face[k], k: b.vert(p1, face[k], s) }));
  });
  for (let i = 0; i < n; i++) for (let k = 0; k + 1 < prof.length; k++) b.patch(rows[i][k], rows[(i + 1) % n][k], rows[(i + 1) % n][k + 1], rows[i][k + 1]);
}
/** rubber that holds the pane, lapping over the lining */
const RUBBER = [
  [0.016, 0.004],
  [0.014, 0.014],
  [0.006, 0.019],
  [-0.001, 0.018],
  [-0.005, 0.012],
  [-0.006, 0.002],
  [-0.004, -0.012],
  [0.004, -0.02],
];
/** clamping ring screwed down round the rubber */
const RING = [
  [0.044, -0.002],
  [0.044, 0.004],
  [0.041, 0.0075],
  [0.017, 0.0085],
  [0.014, 0.006],
  [0.014, 0],
];
const RING_SCREWS = 0.17;

/** rubber, clamping ring and its screws round one opening; deep limits how far the rubber reaches into the wall */
function surround(b, pts, normals, look, deep = 1) {
  sash(
    b,
    pts,
    normals,
    RUBBER.map(([a, c]) => [a, Math.max(c, -deep)]),
    look.sash,
  );
  sash(b, pts, normals, RING, look.ring);
  let gone = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const step = Math.hypot(...sub(q, p));
    gone += step;
    if (gone < RING_SCREWS || step < 1e-4) return;
    gone = 0;
    const along = unit(sub(q, p));
    const n = normals[i];
    const at = add(add(add(p, along, step / 2), unit(cross(n, along)), 0.03), n, 0.0075);
    b.in(frame(at, along, cross(n, along)), (k) => k.turn(0, 0, SCREW, STEEL, { n: 7 }));
  });
}
const STEEL = stuff('#a4a7a8', 0.34, 0.85);
const SCREW = [
  [0.0045, 0],
  [0.004, 0.0016],
  [0, 0.0022],
];

/** the front wall with its windscreens; returns the panes' outlines in car space */
function frontWall(b, f, look) {
  const reach = Math.min(Math.max(...f.panes.flatMap((p) => p.loop.map((q) => Math.abs(q[0])))) + MARGIN, f.half(3) - 0.06);
  const P = (s, z) => {
    const k = Math.abs(s) - reach;
    if (k <= 0) return f.at(s, z);
    const u0 = f.uOf(reach, z);
    return f.inner(Math.sign(s) * Math.min(1, u0 + (1 - u0) * k), z);
  };
  const holes = f.panes.map((p) => {
    const [ys, zs] = [p.loop.map((q) => q[0]), p.loop.map((q) => q[1])];
    const cap = (v) => Math.max(-reach, Math.min(reach, v));
    return { s0: cap(Math.min(...ys) - MARGIN), s1: cap(Math.max(...ys) + MARGIN), t0: Math.min(...zs) - MARGIN, t1: Math.max(...zs) + MARGIN, loop: p.loop };
  });
  const S = ruler(-reach - 1, reach + 1, [-reach, reach, ...holes.flatMap((h) => [h.s0, h.s1])]);
  const T = ruler(FLOOR - 0.02, CEILING + 0.03, holes.flatMap((h) => [h.t0, h.t1]).concat(look.dado ? [look.dado] : []));
  const paint = (_, z) => (look.dado && z < look.dado ? look.low : look.wall);
  wall(b, P, [-1, 0, 0], S, T, holes, paint);
  return f.panes.map((p) => {
    const ring = (d) => p.loop.map(([y, z]) => f.at(y, z, d));
    const [near, far] = [ring(WALL), ring(GLASS)];
    const normals = p.loop.map(([y, z]) => normalOf((s, t) => f.at(s, t), y, z, [-1, 0, 0]));
    reveal(b, near, far, look.reveal || look.wall);
    surround(b, near, normals, look);
    return { ...p, ring: far, at: (y, z) => f.at(y, z, GLASS) };
  });
}
/** the thickness of the wall seen inside an opening */
function reveal(b, near, far, s) {
  const mid = near.reduce((a, q) => add(a, q, 1 / near.length), [0, 0, 0]);
  const n = near.length;
  const at = (p) => {
    const nn = unit(sub(mid, p));
    return { p, n: nn, k: b.vert(p, nn, s) };
  };
  const [A, B] = [near.map(at), far.map(at)];
  for (let i = 0; i < n; i++) b.patch(A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]);
}
/** both side walls with the window of the cab door */
function sideWalls(b, f, look) {
  const d = f.door;
  const loop = finer(outline(d.a, d.b, d.z0, d.z1, 0.04));
  return [1, -1].map((side) => {
    const turn = f.nose - 0.62;
    const P = (s, z) => {
      const end = f.inner(1, z)[0];
      return [s <= turn ? s : turn + (end + 0.004 - turn) * (s - turn), side * f.side(z), z];
    };
    const hole = { s0: d.a - MARGIN, s1: d.b + MARGIN, t0: d.z0 - MARGIN, t1: d.z1 + MARGIN, loop };
    const S = ruler(f.back - 0.03, turn, [hole.s0, hole.s1]).concat([0.25, 0.5, 0.75, 1].map((k) => turn + k));
    const T = ruler(FLOOR - 0.02, CEILING + 0.03, [hole.t0, hole.t1].concat(look.dado ? [look.dado] : []));
    wall(b, P, [0, -side, 0], S, T, [hole], (_, z) => (look.dado && z < look.dado ? look.low : look.wall));
    const near = loop.map(([x, z]) => P(x, z));
    const far = loop.map(([x, z]) => [x, side * f.side(z, 0.03), z]);
    reveal(b, near, far, look.reveal || look.wall);
    const round = side > 0 ? near : [...near].reverse();
    surround(
      b,
      round,
      near.map(() => [0, -side, 0]),
      look,
      0.052,
    );
    return { side, ring: far, y0: d.a, y1: d.b, z0: d.z0, z1: d.z1, r: 0.04, at: (x, z) => [x, side * f.side(z, 0.03), z] };
  });
}
/** ceiling, floor and back wall reach a little into the walls, so their corners are closed whatever the front's shape */
function lids(b, f, look) {
  const over = 0.03;
  for (const [z, up, s] of [
    [CEILING, -1, look.ceiling],
    [FLOOR, 1, look.floor],
  ])
    b.grid(
      (a, c) => {
        const u = a * 2 - 1;
        const front = f.inner(u, z, WALL - over);
        const y = Math.sign(u) * Math.min(Math.abs(front[1]), f.side(z) + over);
        return { p: [f.back - over + (front[0] - f.back + over) * c, y, z], n: [0, 0, up] };
      },
      28,
      18,
      s,
    );
  const w = f.side(2) + 0.05;
  b.grid((a, c) => ({ p: [f.back, w * (1 - 2 * a), FLOOR - 0.02 + (CEILING - FLOOR + 0.05) * c], n: [1, 0, 0] }), 28, 18, look.back || look.wall);
}
/** soft corners between walls and ceiling */
function coves(b, f, s) {
  const R = 0.09;
  const bend = (c) => [R * (1 - Math.cos((c * Math.PI) / 2)), R * (1 - Math.sin((c * Math.PI) / 2))]; // out from the wall, down from the ceiling
  for (const side of [1, -1])
    b.grid(
      (a, c) => {
        const [o, dn] = bend(c);
        const z = CEILING - dn;
        const th = (c * Math.PI) / 2;
        const xEnd = f.inner(1, CEILING - R)[0];
        return { p: [f.back + (xEnd - f.back) * a, side * (f.side(CEILING - R) - o), z - 0.0005], n: [0, -side * Math.cos(th), -Math.sin(th)] };
      },
      18,
      5,
      s,
    );
  b.grid(
    (a, c) => {
      const [o, dn] = bend(c);
      const u = 1 - 2 * a;
      const q = f.inner(u, CEILING - R);
      const e = f.inner(u, CEILING - R, WALL + 0.05);
      const nn = unit(sub(e, q));
      const th = (c * Math.PI) / 2;
      return { p: [...add(q, nn, o).slice(0, 2), CEILING - dn - 0.0005], n: unit([nn[0] * Math.cos(th), nn[1] * Math.cos(th), -Math.sin(th)]) };
    },
    40,
    5,
    s,
  );
}

/**
 * builds the closed room into b
 * @param {import('./build.js').Build} b @param {object} f from frontOf
 * @param {object} look surfaces: wall, low (below dado), ceiling, floor, back, sash, ring, reveal; dado is a height
 * @returns {{front: object[], sides: object[]}} the panes: outline `ring` in car space and `at(across, height)`
 */
export function buildShell(b, f, look) {
  const front = frontWall(b, f, look);
  const sides = sideWalls(b, f, look);
  lids(b, f, look);
  coves(b, f, look.ceiling);
  return { front, sides };
}
/** a pane as a surface: rings shrinking to its middle; across is the first plane coordinate, height the second */
export function paneMesh(pane, loop = pane.loop ?? sideLoop(pane)) {
  const mid = [(pane.y0 + pane.y1) / 2, (pane.z0 + pane.z1) / 2];
  const scales = [1, 0.8, 0.55, 0.3, 0];
  const pts = scales.flatMap((k, j) => loop.map((q, i) => (j === 0 ? pane.ring[i] : pane.at(...mix(mid, q, k)))));
  const flat = scales.flatMap((k) => loop.map((q) => mix(mid, q, k)));
  const n = loop.length;
  const idx = [];
  for (let j = 0; j + 1 < scales.length; j++)
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [j * n + i, j * n + ((i + 1) % n), (j + 1) * n + ((i + 1) % n), (j + 1) * n + i];
      idx.push(a, b, c, a, c, d);
    }
  return { pts, flat, idx };
}
const sideLoop = (p) => finer(outline(p.y0, p.y1, p.z0, p.z1, p.r));
