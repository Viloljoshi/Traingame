// The people in an open doorway: standing in it while the train is slow or half empty, hanging out of it in the rush.
// Everything is worked out for a door on the left of the train, x forwards, y outwards from the middle of the train, z from the floor;
// a door on the right is its mirror image.
import { ANKLE, ARM, LEG, P, SHOULDER, lean, newPose, reach, stride, windCode } from './anatomy.js';
import { chance, hand, stand, trunk } from './poses.js';
import { BAG, FOLK } from './wardrobe.js';
import { sizeOf } from '../people.js';

/** places in a doorway as the platform takes them over (see dock.js): half the distance between the two files, and metres from the track */
export const FILE = 0.31;
export const ROWS = [1.8, 1.34];
/** where they are when they hang out: [ahead of the middle of the door, from the middle of the track] */
export const OUT = [
  [0.45, 2.0],
  [-0.45, 1.98],
  [0.2, 1.5],
  [-0.36, 1.38],
];
const SILL = 1.76; // where a shoe stands on the edge of the floor
const RAIL = 0.09; // the grab rails are this far beyond the edges of the door
const RAIL_Y = 1.89;
const POLE_Y = 1.6;
const SPAN = (ARM[0] + ARM[1]) * 0.97; // an arm that is all but straight
const LEGS = (LEG[0] + LEG[1]) * 1.01;
const LINTEL = 1.9; // over the door, above the floor
const out = { x: 0, y: 0, yaw: 0, pose: newPose() };
const lazy = newPose();
const joint = [0, 0, 0];
const mix = (a, b, k) => a + (b - a) * k;

/** puts a hand (side 1 left, -1 right) on a point of the train, for somebody at (x, y) turned by yaw */
function grip(p, side, who, x, y, yaw, gx, gy, gz) {
  const k = 1 / sizeOf(who);
  const c = Math.cos(yaw) * k;
  const s = Math.sin(yaw) * k;
  hand(p, side, (gx - x) * c + (gy - y) * s, (gy - y) * c - (gx - x) * s, gz * k);
}
function foot(p, side, who, x, y, yaw, fx, fy, fz) {
  const k = 1 / sizeOf(who);
  const c = Math.cos(yaw) * k;
  const s = Math.sin(yaw) * k;
  const o = side > 0 ? P.footL : P.footR;
  p[o] = (fx - x) * c + (fy - y) * s;
  p[o + 1] = (fy - y) * c - (fx - x) * s;
  p[o + 2] = fz * k;
}
/** a foot off the floor, hanging a little behind */
function trail(p, side, u) {
  const o = side > 0 ? P.footL : P.footR;
  p[o] = -0.12 - u * 0.12;
  p[o + 1] = side * 0.13;
  p[o + 2] = 0.13 + u * 0.07;
}
/** the hand that has nothing to hold: at the side, blown back, on the bag, or up on the edge of the roof */
function loose(p, side, who) {
  const bag = FOLK.bag[who];
  const u = chance(who, 51);
  if (bag === BAG.front) hand(p, side, 0.3, side * 0.09, 1.04);
  else if (bag === BAG.hand && side > 0) hand(p, side, -0.02, side * 0.27, 0.79);
  else if (u < 0.5) hand(p, side, -0.1, side * 0.29, 0.82);
  else hand(p, side, 0.12, side * 0.22, 0.88);
}
/** on the edge of the floor, holding the rail beside the door, the body outside: end 1 at its front edge, -1 at its rear edge */
function atRail(p, who, end, half) {
  const [x0, y0] = [OUT[end > 0 ? 0 : 1][0] + (half - 0.61) * end, OUT[end > 0 ? 0 : 1][1]];
  let at = null;
  // as far out as the arm allows
  for (let k = 0; k <= 8; k++) {
    at = leanOut(p, who, end, half, mix(x0, (half + RAIL) * end, k * 0.06), mix(y0, RAIL_Y, k * 0.06));
    if (reach(p, at.near) <= SPAN) break;
  }
  return [at.x, at.y, at.yaw];
}
function leanOut(p, who, end, half, x, y) {
  const u = chance(who, 41);
  const v = chance(who, 42);
  // most look where the train is going, some out over the tracks or back along it
  const yaw = end > 0 ? 0.15 + u * 0.75 : u < 0.6 ? 0.35 + u * 1.1 : 1.9 + v * 0.5;
  const near = yaw < 1.57 ? -1 : 1; // the arm next to the train
  trunk(p, 0.02 + v * 0.06, 0, 0, 0.02 + u * 0.05);
  const away = 0.12 + v * 0.17;
  p[P.tilt] = away * Math.cos(yaw);
  p[P.lean] += away * Math.sin(yaw);
  foot(p, near, who, x, y, yaw, x - end * 0.02, SILL, ANKLE);
  // the other foot finds room beside it, or swings free
  if (v < 0.55) foot(p, -near, who, x, y, yaw, x - end * 0.24, SILL + 0.02, ANKLE);
  else trail(p, -near, u);
  // the knees give until both feet are down
  for (let k = 0; k < 8 && Math.max(stride(p, 1), stride(p, -1)) > LEGS; k++) p[P.drop] += 0.02;
  grip(p, near, who, x, y, yaw, (half + RAIL) * end, RAIL_Y, 1.0 + u * 0.28);
  if (chance(who, 43) < 0.4 && FOLK.bag[who] !== BAG.hand) grip(p, -near, who, x, y, yaw, x - end * 0.12, 1.84, LINTEL);
  if (chance(who, 43) >= 0.4 || FOLK.bag[who] === BAG.hand || reach(p, -near) > SPAN) loose(p, -near, who);
  p[P.headYaw] = (chance(who, 44) - 0.6) * 0.9 - (yaw > 1.5 ? 0.3 : 0);
  p[P.headPitch] = -0.04;
  return { x, y, yaw, near };
}
/** in the middle of the doorway, one arm round the pole; the front one leans out past it */
function atPole(p, who, first) {
  const [x, y] = OUT[first ? 2 : 3];
  const u = chance(who, 45);
  const yaw = first ? 1.0 + u * 0.7 : 0.8 + u * 1.5;
  stand(p, who, 0);
  p[P.lean] = first ? 0.1 + u * 0.1 : 0.03;
  p[P.tilt] = 0;
  const side = first ? 1 : -1;
  grip(p, side, who, x, y, yaw, 0, POLE_Y + 0.01, first ? 1.2 + u * 0.3 : 1.35 + u * 0.2);
  p[P.headYaw] = (0.6 - yaw) * 0.7 + (chance(who, 46) - 0.5) * 0.6;
  p[P.headPitch] = 0;
  return [x, y, yaw];
}
/** on the way from one posture to the other a hand lets go rather than stretch the arm */
function shorten(p, side) {
  const r = reach(p, side);
  if (r <= SPAN) return;
  const o = side > 0 ? P.handL : P.handR;
  lean(p, 0, side * SHOULDER.y, SHOULDER.z, joint);
  for (let i = 0; i < 3; i++) p[o + i] = joint[i] + ((p[o + i] - joint[i]) * SPAN) / r;
}
const cache = new Map();
/** posture of a person in place k when hanging, worked out once for each */
function hung(k, who, half) {
  const key = who * 4 + k + (half > 0.63 ? 8192 : 0);
  let q = cache.get(key);
  if (!q) {
    const pose = newPose();
    const [x, y, yaw] = k < 2 ? atRail(pose, who, k ? -1 : 1, half) : atPole(pose, who, k === 2);
    cache.set(key, (q = { x, y, yaw, pose }));
  }
  return q;
}
/** standing in the doorway in place k, looking out */
function idle(k, who, way, t, inset) {
  stand(lazy, who, t);
  const x = (k % 2 ? 1 : -1) * FILE * way;
  const y = ROWS[k >> 1] - inset;
  if (k < 2) grip(lazy, x > 0 ? 1 : -1, who, x, y, Math.PI / 2, 0, POLE_Y + 0.02, 1.35);
  return x;
}
/** left and right changed over */
function mirror(p) {
  for (let i = 0; i < 3; i++) {
    const s = i === 1 ? -1 : 1;
    [p[P.footL + i], p[P.footR + i]] = [p[P.footR + i] * s, p[P.footL + i] * s];
    [p[P.handL + i], p[P.handR + i]] = [p[P.handR + i] * s, p[P.handL + i] * s];
  }
  p[P.headYaw] *= -1;
  p[P.tilt] *= -1;
  p[P.twist] *= -1;
}
/**
 * Somebody in a doorway.
 * @param {number} k place 0..3, @param {number} who, @param {number} side 1 left, -1 right, @param {number} way direction of the train along the platform
 * @param {number} hang 0 standing in the doorway .. 1 out of it, @param {number} half half the width of the door, @param {number} v m/s, @param {number} t seconds
 * @param {number} [inset] metres further in than usual, where another train is close
 * @returns {{x: number, y: number, yaw: number, pose: Float32Array}} metres ahead of the middle of the door and to the left of the middle of the train; used again by the next call
 */
export function inDoorway(k, who, side, way, hang, half, v, t, inset = 0) {
  const x0 = idle(k, who, way, t, inset);
  const p = out.pose;
  let [x, y, yaw] = [x0, ROWS[k >> 1] - inset, Math.PI / 2];
  p.set(lazy);
  if (hang > 0) {
    // each goes to the place that is nearer to his file
    const q = hung((k > 1 ? 2 : 0) + (x0 > 0 ? 0 : 1), who, half);
    x = mix(x, q.x, hang);
    y = mix(y, q.y, hang);
    yaw = mix(yaw, q.yaw, hang);
    for (let i = 0; i < P.wind; i++) p[i] = mix(p[i], q.pose[i], hang);
    const sway = Math.sin(t * 2.3 + who) * 0.5 + Math.sin(t * 3.7 + who * 2) * 0.5;
    p[P.tilt] += sway * 0.02 * Math.min(1, v / 12);
  }
  shorten(p, 1);
  shorten(p, -1);
  if (side < 0) mirror(p);
  out.x = x;
  out.y = y * side;
  out.yaw = yaw * side;
  p[P.wind] = v > 1.5 ? windCode(Math.min(1, v / 20) * (k < 3 ? 1 : 0.5), Math.PI - out.yaw) : 0;
  return out;
}
