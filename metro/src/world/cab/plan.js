// The room itself as one curved skin: s runs along the wall from the middle of the windscreen to the right (positive) or left, y is the height above the rail.
import { lookOf as designOf } from '../rake/looks.js';
import { Nose } from '../rake/nose.js';
import { add, clamp, cross, lerp, scale, smooth, sub, unit } from './build.js';

const STEP = 0.02; // along the wall, m
const LONG = 6;
const WALL = 0.13; // thickness of the car's side with our lining, just inside that of the saloon
export const EYE = 2.4;
/** bend of the front (radians), length of the corner, how far the screen pillar is round it: by nose */
const NOSES = {
  round: { bow: 0.3, corner: 0.95, post: 0.3 },
  visor: { bow: 0.2, corner: 0.72, post: 0.24 },
  wedge: { bow: 0.24, corner: 0.78, post: 0.28 },
  blade: { bow: 0.32, corner: 0.9, post: 0.32 },
  bullet: { bow: 0.38, corner: 1.0, post: 0.34 },
};
/** x and z along the wall at even steps, for a front that starts at s = 0 heading right */
function trace(nose, s1) {
  const pts = [[0, 0]];
  for (let i = 1; i <= LONG / STEP; i++) {
    const s = (i - 0.5) * STEP;
    const turn = s < s1 ? (nose.bow * s) / s1 : lerp(nose.bow, Math.PI / 2, smooth(s1, s1 + nose.corner, s));
    const [x, z] = pts[i - 1];
    pts.push([x - Math.sin(turn) * STEP, z + Math.cos(turn) * STEP]);
  }
  return pts;
}
/** the length of the front that makes the car as wide as it should be */
function fitted(nose, half) {
  let [a, b] = [0.1, 2];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (trace(nose, m).at(-1)[1] < half) a = m;
    else b = m;
  }
  return a;
}
/**
 * the shape of a cab: its skin, windows and the places everything else is measured from
 * @param {import('../../sim/rakes.js').Rake} rake
 * @param {import('./looks.js').Look} look
 */
export function planOf(rake, look) {
  const nose = NOSES[rake.nose.shape] ?? NOSES.round;
  const half = rake.width / 2 - WALL;
  const s1 = fitted(nose, half);
  const line = trace(nose, s1);
  const [floor, ceiling] = [rake.floor, rake.height - 0.47];
  const sill = look.driver ? 1.75 : 1.62;
  const head = ceiling - 0.16;
  const foot = rake.carL / 2 - 0.72; // the glass at its lowest, in the middle
  const rakeBack = rake.nose.slope * 0.85;
  const lean = (y) => (y <= sill ? 0 : rakeBack * ((y - sill) / (head - sill)) ** 1.25);
  const cove = (y) => 0.15 * clamp((y - (ceiling - 0.3)) / 0.3) ** 2 + 0.03 * clamp((1.9 - y) / 0.8) ** 2;
  const at = (s, y, off = 0) => {
    const k = Math.min(Math.abs(s) / STEP, line.length - 1.001);
    const i = Math.floor(k);
    const z = lerp(line[i][1], line[i + 1][1], k - i) * (1 - cove(y) / half);
    const p = [foot + lerp(line[i][0], line[i + 1][0], k - i) - lean(y), y, s < 0 ? -z : z];
    return off ? add(p, inward(s, y), off) : p;
  };
  const inward = (s, y) => {
    const e = 0.02;
    const [a, b] = [Math.max(floor, y - e), Math.min(ceiling, y + e)];
    return unit(cross(sub(at(s + e, y), at(s - e, y)), sub(at(s, b), at(s, a))));
  };
  const s2 = s1 + nose.corner;
  /** where the straight wall is at x */
  const alongTo = (x) => (y) => {
    const s = s2 + (at(s2, y)[0] - x);
    if (s >= s2) return s;
    let [a, b] = [s1, s2]; // still in the corner of a long nose
    for (let i = 0; i < 24; i++) {
      const m = (a + b) / 2;
      if (at(m, y)[0] > x) a = m;
      else b = m;
    }
    return a;
  };
  const eye = [foot - 1.8, EYE, -look.off];
  // a driver's room is closed behind the seat; an open front ends where the saloon of world/rake begins
  const back = look.driver ? eye[0] - 1.12 : new Nose(rake, designOf(rake)).x0 - 0.02;
  const plan = { rake, look, floor, ceiling, sill, head, foot, half, eye, back, s2, at, inward, alongTo, lean };
  return Object.assign(plan, openings(plan, s1 + nose.post, at(s2, ceiling)[0]));
}
const flip = (w) => ({ ...w, a: (y) => -w.a(y), b: (y) => -w.b(y), name: w.name.replace('R', 'L') });

/** windows and the solid parts between them, all as spans of the skin; corner is where the straight wall begins at the ceiling */
function openings(plan, post, corner) {
  const { eye, look, sill, head, alongTo } = plan;
  const thin = 0.075;
  if (!look.driver) return openFront(plan, post, thin);
  const xq = Math.min(eye[0] + 0.25, corner - 0.03);
  const [d0, d1] = [xq - 0.1, eye[0] - 0.5];
  const front = { name: 'front', a: () => -post, b: () => post, y0: () => sill, y1: () => head, r: 0.05, cuts: 40, look: 'screen' };
  const rear = 1.99;
  const quarter = {
    name: 'cornerR',
    a: () => post + thin,
    b: alongTo(xq),
    y0: (t) => lerp(sill + 0.04, rear, smooth(0, 1, t)),
    y1: (t) => lerp(head, head - 0.12, t),
    r: 0.06,
    cuts: 14,
  };
  const side = { name: 'sideR', a: alongTo(d0), b: alongTo(d1), y0: () => rear, y1: () => head - 0.12, r: 0.05, cuts: 6 };
  const windows = [front, quarter, side, flip(quarter), flip(side)];
  return { windows, post, thin, xq, door: [d0, d1], solids: solids(plan, { post, thin, xq, d0, d1 }) };
}
/** a driverless front: the panorama and one large pane round each corner, up to the saloon */
function openFront(plan, post, thin) {
  const { sill, head, alongTo, back } = plan;
  const front = { name: 'front', a: () => -post, b: () => post, y0: () => sill, y1: () => head, r: 0.05, cuts: 40, look: 'screen' };
  const end = back + 0.15;
  const y0 = (t) => lerp(sill + 0.04, 1.84, smooth(0, 1, t));
  const corner = { name: 'cornerR', a: () => post + thin, b: alongTo(end), y0, y1: (t) => lerp(head, head - 0.12, t), r: 0.05, cuts: 16 };
  const solid = [
    { name: 'pillar', a: () => post, b: () => post + thin },
    { name: 'rear', a: alongTo(end), b: alongTo(back) },
  ];
  return { windows: [front, corner, flip(corner)], post, thin, solids: solid };
}
/** upright solid spans of the right wall, floor to ceiling */
function solids({ alongTo, back }, { post, thin, xq, d0, d1 }) {
  return [
    { name: 'pillar', a: () => post, b: () => post + thin },
    { name: 'doorpost', a: alongTo(xq), b: alongTo(d0) },
    { name: 'rear', a: alongTo(d1), b: alongTo(back) },
  ];
}
/** the point of a window at shares a (across) and b (up) */
export function onWindow(plan, w, a, b, off = 0) {
  const y = lerp(w.y0(a), w.y1(a), b);
  return plan.at(lerp(w.a(y), w.b(y), a), y, off);
}
/** windows as flat slanted pieces for working out light: middle c and the two half sides a, b */
export function lightQuads(plan) {
  const piece = (w, a0, a1) => {
    const q = (a, b) => onWindow(plan, w, a, b);
    const [A, B, C, D] = [q(a0, 0.02), q(a1, 0.02), q(a1, 0.98), q(a0, 0.98)];
    const c = scale(add(add(A, B), add(C, D)), 0.25);
    return { c, a: scale(add(sub(B, A), sub(C, D)), 0.25), b: scale(add(sub(D, A), sub(C, B)), 0.25) };
  };
  return plan.windows.flatMap((w) => (w.look === 'screen' ? [piece(w, 0.02, 0.52), piece(w, 0.48, 0.98)] : [piece(w, 0.02, 0.98)]));
}
/** the skin at one height as points on the plan from the left rear to the right rear */
export function outline(plan, y, n = 90) {
  const end = plan.alongTo(plan.back)(y);
  return Array.from({ length: n + 1 }, (_, i) => plan.at(lerp(-end, end, i / n), y));
}
