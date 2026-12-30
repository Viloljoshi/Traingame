// Postures. Every function fills in one array of numbers (see P in anatomy.js) and makes nothing new, so they can run for everybody in every frame.
import { ANKLE, HIP, LEG, P } from './anatomy.js';
import { BAG, FOLK, HABIT } from './wardrobe.js';

const LEN = (LEG[0] + LEG[1]) * 0.996;
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (x) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};
/** cheap repeatable number 0..1 from a person and a counter */
export const chance = (who, n) => {
  const x = Math.sin((who + 1) * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
function feet(p, xl, yl, zl, xr, yr, zr) {
  p[0] = xl;
  p[1] = yl;
  p[2] = zl;
  p[4] = xr;
  p[5] = yr;
  p[6] = zr;
}
function hand(p, side, x, y, z) {
  const o = side > 0 ? P.handL : P.handR;
  p[o] = x;
  p[o + 1] = y;
  p[o + 2] = z;
}
function trunk(p, lean, tilt, twist, drop) {
  p[P.lean] = lean;
  p[P.tilt] = tilt;
  p[P.twist] = twist;
  p[P.drop] = drop;
}
/** what the hands of somebody on their feet are busy with; `swing` moves free hands ahead and back */
function hands(p, who, swing, busy, t) {
  const habit = FOLK.habit[who];
  const bag = FOLK.bag[who];
  const breath = Math.sin(t * 1.4 + who) * 0.006;
  const free = 0.03 + swing;
  // the arm that is ahead is bent more
  hand(p, 1, free + 0.02, 0.245, 0.79 + Math.abs(swing) * 0.22);
  hand(p, -1, 0.05 - swing, -0.245, 0.79 + Math.abs(swing) * 0.22);
  if (bag === BAG.hand) hand(p, 1, 0.02 + swing * 0.25, 0.255, 0.785);
  if (bag === BAG.sling) hand(p, -1, 0.1, -0.2, 1.02);
  if (bag === BAG.front) {
    hand(p, 1, 0.3, 0.1, 1.04 + breath);
    if (habit !== HABIT.phone) hand(p, -1, 0.31, -0.08, 1.0 + breath);
  }
  if (!busy) return;
  if (habit === HABIT.phone) hand(p, -1, bag === BAG.front ? 0.36 : 0.27, -0.07, (bag === BAG.front ? 1.3 : 1.17) + breath);
  else if (habit === HABIT.folded && bag !== BAG.front && bag !== BAG.hand) {
    hand(p, 1, 0.19, -0.1, 1.13 + breath);
    hand(p, -1, 0.215, 0.09, 1.09 + breath);
  } else if (habit === HABIT.straps) {
    hand(p, 1, 0.155, 0.125, 1.24 + breath);
    hand(p, -1, 0.155, -0.125, 1.21 + breath);
  } else if (habit === HABIT.hips) hand(p, -1, 0.05, -0.19, 0.99);
}
/** standing and waiting: the weight goes from one leg to the other now and then, the head looks about or down at the phone */
export function stand(p, who, t) {
  const pace = 5 + chance(who, 1) * 7;
  const turn = t / pace + chance(who, 2) * 9;
  const n = Math.floor(turn);
  const k = smooth((turn - n) * pace * 0.9);
  const sway = mix(chance(who, n) - 0.5, chance(who, n + 1) - 0.5, k) * 2;
  const wide = 0.09 + chance(who, 4) * 0.05;
  const step = (chance(who, 5) - 0.5) * 0.14;
  feet(p, step, wide, ANKLE, -step, -wide, ANKLE);
  trunk(p, 0.02 + chance(who, 6) * 0.05, sway * 0.045, sway * 0.12, 0.012 + Math.abs(sway) * 0.012);
  hands(p, who, 0, true, t);
  const phone = FOLK.habit[who] === HABIT.phone;
  p[P.headYaw] = mix(chance(who, n + 20) - 0.5, chance(who, n + 21) - 0.5, k) * (phone ? 0.25 : 1.5);
  p[P.headPitch] = phone ? 0.5 : 0.04 + sway * 0.05;
  p[P.wind] = 0;
  return p;
}
/** metres covered by two steps at a speed */
export const strideAt = (v) => (v < 1.9 ? 0.5 + 0.43 * v : 1.317 + (v - 1.9) * 0.6);
/** share of a stride each foot spends on the ground */
export const contactAt = (v) => mix(0.62, 0.36, smooth((v - 1.5) / 1.1));

/** where a foot is, `f` 0..1 through its stride: on the ground it moves back exactly as fast as the body moves on */
function footAt(p, o, y, f, s, c, v) {
  const half = (s * c) / 2;
  if (f < c) {
    const x = half - f * s;
    // the heel comes up before the foot leaves
    p[o] = x;
    p[o + 2] = ANKLE + smooth((f / c - 0.62) / 0.38) * 0.075;
  } else {
    const k = (f - c) / (1 - c);
    p[o] = mix(-half, half, smooth(k) * 0.75 + k * 0.25);
    p[o + 2] = ANKLE + 0.075 * (1 - k) + Math.sin(k * Math.PI) * mix(0.05, 0.24, smooth((v - 1.3) / 1.6));
  }
  p[o + 1] = y;
}
/** how far the hips must come down for a leg to reach its foot */
const sink = (p, o) => HIP.z - p[o + 2] - Math.sqrt(Math.max(0.2, LEN * LEN - p[o] * p[o] - 0.0004));
/**
 * Walking and running. `phase` counts strides: add the distance covered divided by strideAt(v), and the feet do not slide.
 * @param {Float32Array} p, @param {number} who, @param {number} phase, @param {number} v speed in m/s, @param {number} t seconds
 */
export function walk(p, who, phase, v, t) {
  const s = strideAt(v);
  const c = contactAt(v);
  const f = phase - Math.floor(phase);
  const g = f + 0.5 - (f >= 0.5 ? 1 : 0);
  footAt(p, 0, 0.075, f, s, c, v);
  footAt(p, 4, -0.075, g, s, c, v);
  // the hips come down as far as the legs on the ground need to reach their feet
  let drop = 0.012;
  if (f < c) drop = Math.max(drop, sink(p, 0));
  if (g < c) drop = Math.max(drop, sink(p, 4));
  const run = smooth((v - 1.7) / 1);
  const a = Math.cos(f * Math.PI * 2);
  trunk(p, 0.03 + v * 0.02 + run * 0.1, 0, a * -0.13, drop);
  hands(p, who, a * -Math.min(0.3, 0.1 + v * 0.09), v < 1.35 && FOLK.habit[who] === HABIT.phone, t);
  if (run > 0) {
    const free = FOLK.bag[who] !== BAG.hand;
    if (free) hand(p, 1, mix(p[8], 0.16 - a * 0.2, run), mix(p[9], 0.2, run), mix(p[10], 1.06 - a * 0.08, run));
    hand(p, -1, mix(p[12], 0.16 + a * 0.2, run), mix(p[13], -0.2, run), mix(p[14], 1.06 + a * 0.08, run));
  }
  p[P.headYaw] = a * 0.05;
  p[P.headPitch] = v < 1.35 && FOLK.habit[who] === HABIT.phone ? 0.42 : 0.03;
  p[P.wind] = 0;
  return p;
}
/** sitting on a bench, hands on the lap or on a bag */
export function sit(p, who, t) {
  const w = 0.09 + chance(who, 3) * 0.05;
  feet(p, 0.4, w, ANKLE, 0.38, -w, ANKLE);
  trunk(p, -0.06 + chance(who, 6) * 0.12, (chance(who, 7) - 0.5) * 0.08, 0, 0.44);
  hand(p, 1, 0.26, 0.09, 0.6);
  hand(p, -1, 0.27, -0.07, 0.61);
  const phone = FOLK.habit[who] === HABIT.phone;
  if (phone) hand(p, -1, 0.27, -0.06, 0.76);
  p[P.headYaw] = phone ? 0 : (chance(who, 8) - 0.5) * 1.4 + Math.sin(t * 0.21 + who) * 0.2;
  p[P.headPitch] = phone ? 0.5 : chance(who, 9) * 0.3;
  p[P.wind] = 0;
  return p;
}
/** standing in a crowded coach: one hand up on a handle, or both kept in */
export function ride(p, who, t) {
  stand(p, who, 0);
  const s = chance(who, 11) < 0.5 ? 1 : -1;
  p[P.tilt] += Math.sin(t * 1.9 + who) * 0.012;
  if (chance(who, 12) < 0.62) {
    const bag = FOLK.bag[who];
    const side = bag === BAG.hand ? -1 : FOLK.habit[who] === HABIT.phone ? 1 : s;
    hand(p, side, 0.14, side * 0.2, 1.84);
  }
  return p;
}
/** mixes two postures into the first */
export function blend(p, q, k) {
  for (let i = 0; i < P.wind; i++) p[i] = mix(p[i], q[i], k);
  p[P.wind] = k > 0.5 ? q[P.wind] : p[P.wind];
  return p;
}
export { hand, feet, trunk };
