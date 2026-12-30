// The driver's desk: one section (knee panel, padded edge, work top, raised face with the screens, shroud down to the glass) drawn along a curve that ends at the walls.
import { add, clamp, cross, frame, lerp, smooth, sub, unit } from './build.js';
import { outline } from './plan.js';

/** the edge of the desk is this far ahead of the driver's eyes */
export const REACH = 0.62;
const BEND = 4; // steps round each rounding
const ALONG = 0.03; // m between sections

/** the line of the desk's edge on the plan: place, direction to the right and direction away from the driver at l metres to the right of the middle */
export function pathOf(plan) {
  const { flat, r, turn } = plan.look.path;
  const [x0, , z0] = plan.eye;
  return (l) => {
    const way = l < 0 ? -1 : 1;
    const run = Math.max(0, Math.abs(l) - flat);
    const a = Math.min(turn, run / r);
    const rest = run - a * r;
    const x = x0 + REACH - r * (1 - Math.cos(a)) - rest * Math.sin(a);
    const z = Math.min(Math.abs(l), flat) + r * Math.sin(a) + rest * Math.cos(a);
    return { x, z: z0 + way * z, right: [-way * Math.sin(a), 0, Math.cos(a)], away: [Math.cos(a), 0, way * Math.sin(a)] };
  };
}
/** how far it is from a point to the skin of the cab in direction d, on the plan */
function clearance(line, x, z, d) {
  let best = 9;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = [line[i][0] - x, line[i][2] - z];
    const [bx, bz] = [line[i + 1][0] - line[i][0], line[i + 1][2] - line[i][2]];
    const det = bx * d[2] - bz * d[0];
    if (Math.abs(det) < 1e-9) continue;
    const t = (bx * az - bz * ax) / det;
    const k = (d[0] * az - d[2] * ax) / det;
    if (t > -0.02 && k >= 0 && k <= 1) best = Math.min(best, t);
  }
  return best === 9 ? 0 : Math.max(0, best);
}
/** the corners of a section as [distance from the edge, height, rounding]; the last one is at the glass */
function corners(c, plan, far) {
  const { edge, depth, rise, run, top, knee, out } = c;
  const slope = (top - edge - rise) / run;
  const list = [
    [knee + 0.03, plan.floor, 0],
    [knee, plan.floor + 0.09, 0.01],
    [knee, edge - 0.115, 0.02],
    [0, edge - 0.058, 0.015],
    [0, edge, 0.017],
    [0.05, edge + 0.003, 0],
    [depth, edge + rise, 0.012],
    [depth + 0.012, edge + rise + 0.012 * slope, 0],
    [depth + run, top, 0.01],
    [depth + run + 0.045, top - 0.003, 0.02],
  ];
  const end = far + 0.012;
  return [...list.map(([d, y, r]) => [Math.min(end, d + out), y, r]), [end, plan.sill + 0.004, 0]];
}
/** a line with its corners rounded; returns points with the number of the corner they belong to */
function softened(pts) {
  return pts.flatMap((q, k) => {
    const [a, b] = [pts[k - 1], pts[k + 1]];
    if (!a || !b || !q[2]) return [{ d: q[0], y: q[1], k }];
    const [la, lb] = [a, b].map((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) || 1e-6);
    const r = Math.min(q[2], la * 0.45, lb * 0.45);
    const from = [0, 1].map((i) => q[i] + ((a[i] - q[i]) * r) / la);
    const to = [0, 1].map((i) => q[i] + ((b[i] - q[i]) * r) / lb);
    return Array.from({ length: BEND + 1 }, (_, i) => {
      const t = i / BEND;
      const [d, y] = [0, 1].map((j) => (1 - t) ** 2 * from[j] + 2 * t * (1 - t) * q[j] + t * t * to[j]);
      return { d, y, k };
    });
  });
}
const KEYS = ['edge', 'depth', 'rise', 'run', 'top', 'knee', 'out'];

/** measures of the desk: sections, and frames for putting things on it */
export function deskOf(plan) {
  const { look } = plan;
  const path = pathOf(plan);
  const line = outline(plan, plan.sill);
  const raised = (l) => 1 - smooth(look.hood.half, look.hood.half + look.hood.soft, Math.abs(l));
  const section = (l) => Object.fromEntries(KEYS.map((k) => [k, lerp(look.end[k], look.mid[k], raised(l))]));
  const far = (l) => {
    const q = path(l);
    return clearance(line, q.x, q.z, q.away);
  };
  const reach = (way) => {
    let l = 0.4;
    // the desk ends where its edge meets the wall; further on it would only fold back along the wall
    while (l < 3 && Math.abs(path(l * way).z) < plan.half + 0.01 && far((l + 0.005) * way) > section(l * way).out) l += 0.005;
    return l * way;
  };
  const spot = (l, d, y) => {
    const q = path(l);
    return [q.x + q.away[0] * d, y, q.z + q.away[2] * d];
  };
  /** a frame on the work top, d metres from the edge: u right, v away, n up */
  const work = (l, d) => {
    const s = section(l);
    const q = path(l);
    const k = s.rise / (s.depth - 0.05);
    return frame(spot(l, d + s.out, s.edge + 0.003 + k * (d - 0.05)), q.right, [q.away[0], k, q.away[2]]);
  };
  /** a frame on the raised face at share t of its height: u right, v up the slope, n to the driver */
  const face = (l, t) => {
    const s = section(l);
    const q = path(l);
    const low = s.edge + s.rise;
    const slope = (s.top - low) / s.run;
    return frame(spot(l, s.out + s.depth + s.run * t, lerp(low, s.top, t)), q.right, [q.away[0], slope, q.away[2]]);
  };
  /** a frame on the knee panel at height y */
  const knee = (l, y) => {
    const s = section(l);
    return frame(spot(l, s.out + s.knee, y), path(l).right, [0, 1, 0]);
  };
  const faceLength = (l) => {
    const s = section(l);
    return Math.hypot(s.run, s.top - s.edge - s.rise);
  };
  return { plan, path, section, raised, far, left: reach(-1), right: reach(1), spot, work, face, knee, faceLength };
}
/** builds the desk's skin */
export function buildDesk(kit, desk) {
  const { left, right, plan } = desk;
  const n = Math.ceil((right - left) / ALONG);
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const l = lerp(left, right, i / n);
    return softened(corners(desk.section(l), plan, desk.far(l))).map((q) => ({ p: desk.spot(l, q.d, q.y), k: q.k }));
  });
  const m = kit.mat;
  const zones = [m.rubber, m.desk, m.accent, m.pad, m.pad, m.top, m.glow, m.face, m.shroud, m.shroud];
  const ends = rows[0].map((q, i) => (rows[0][i + 1]?.k !== q.k ? i : -1)).filter((i) => i >= 0);
  zones.forEach((s, z) => skin(kit.body, rows, ends[z], ends[z + 1], s));
  shadows(kit, desk);
}
/** the part of the desk between two lines of its section, in one colour */
function skin(b, rows, k0, k1, s) {
  const near = (list, i) => list[clamp(i, 0, list.length - 1)];
  const normal = (i, k) => {
    const along = sub(near(rows, i + 1)[k].p, near(rows, i - 1)[k].p);
    const p = rows[i][k].p;
    const up = add(k < rows[i].length - 1 ? unit(sub(rows[i][k + 1].p, p)) : [0, 0, 0], k ? unit(sub(p, rows[i][k - 1].p)) : [0, 0, 0]);
    const v = cross(along, up);
    return Math.hypot(...v) < 1e-7 ? [0, 1, 0] : unit(v);
  };
  const made = rows.map((row, i) =>
    row.slice(k0, k1 + 1).map((q, j) => {
      const nn = normal(i, k0 + j);
      return { p: q.p, n: nn, k: b.vert(q.p, nn, s) };
    }),
  );
  b.weave(made);
}
/** boxes that keep daylight off the floor and the driver's knees */
function shadows(kit, desk) {
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const l = lerp(desk.left, desk.right, (i + 0.5) / steps);
    const s = desk.section(l);
    const wide = (desk.right - desk.left) / steps / 2;
    const [a, b, c, d] = [
      desk.spot(l - wide, s.out + 0.03, 0),
      desk.spot(l + wide, s.out + 0.03, 0),
      desk.spot(l - wide, desk.far(l), 0),
      desk.spot(l + wide, desk.far(l), 0),
    ];
    const span = (k) => [Math.min(a[k], b[k], c[k], d[k]), Math.max(a[k], b[k], c[k], d[k])];
    const [x, z] = [span(0), span(2)];
    kit.slabs.push([x[0] + 0.03, s.edge - 0.05, z[0], x[1], s.edge - 0.015, z[1]]);
  }
}
/** the desk's edge as seen from above, for its shadow: [x, y] at n even steps of z between `from` and `to` */
export function edgeLine(desk, n) {
  const pts = Array.from({ length: 200 }, (_, i) => {
    const l = lerp(desk.left, desk.right, i / 199);
    const s = desk.section(l);
    return desk.spot(l, s.out, s.edge - 0.03);
  });
  const [from, to] = [pts[0][2], pts.at(-1)[2]];
  const at = Array.from({ length: n }, (_, i) => {
    const z = lerp(from, to, i / (n - 1));
    return pts.reduce((a, b) => (Math.abs(b[2] - z) < Math.abs(a[2] - z) ? b : a)).slice(0, 2);
  });
  return { from, to, at };
}
