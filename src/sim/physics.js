// How a train gathers speed and stops. SI units, masses in tonnes.
import { PAX_KG } from './rakes.js';
import { dcTug } from './notches.js';

export const KMH = 3.6,
  G = 9.81;
const TURNING = 1.08; // wheels, gears and motors must be spun up too
/** m/s: above the second speed the motors do the braking, below the first the blocks do it alone */
export const BLEND = [1.9, 3.6];

export const trainMass = (r, cars, pax = 0) => r.tarePerCar * cars + (pax * PAX_KG) / 1000; // tonnes
// Davis-type running resistance, N per tonne
export const davis = (v) => {
  const k = v * KMH;
  return 15 + 0.08 * k + 0.0019 * k * k;
};
export function tractive(r, cars, v) {
  const F = r.accF * cars * 1000;
  return v <= r.baseV ? F : Math.min(F, (r.powerPerCar * cars * 1000) / v);
} // N

/** pull that wet, oily rail still takes, as a share of full pull: worst at a stand */
const wetPull = (v) => 0.7 + 0.2 * Math.min(1, v / 9);
/** light braking is untouched by rain; hard braking is held back by the wheel-slide valves */
const wetBrake = (b) => (b <= 0.5 ? b : 0.5 + (b - 0.5) * 0.7);

/**
 * What the brakes really give when a certain deceleration is asked for.
 * @param {object} r rake @param {number} want m/s² @param {number} load 0..1 @param {number} v m/s @param {boolean} wet
 */
export function brakeForce(r, want, load, v, wet) {
  if (want <= 0) return 0;
  // iron blocks: no load weighing, so the published rate holds for a half-full train, and they bite harder as the wheel slows. The later stock weighs its load and hardly notices.
  const iron = r.iron ? (1.07 - 0.14 * load) * (1 + 0.16 * Math.max(0, 1 - v / 5)) : 1 - 0.03 * load;
  const over = r.regen ? 1 - 0.05 * Math.max(0, 1 - Math.abs(v - (BLEND[0] + BLEND[1]) / 2) / 1.1) : 1; // a breath of slack while air takes over from the motors
  const b = Math.min(want, r.emerg) * iron * over;
  return wet ? wetBrake(b) : b;
}

/** Acceleration (m/s²) for a power demand 0..1 and brake demand in m/s² */
export function accel(r, cars, pax, v, power, brake, grade, curv, wet = false) {
  const m = trainMass(r, cars, pax),
    eff = m * TURNING * 1000;
  const full = Math.min(tractive(r, cars, v), r.aMax ? r.aMax * eff : Infinity); // the control weighs the load
  let F = power * full;
  if (r.whine === 'dc') F *= dcTug(v);
  const most = wet ? wetPull(v) * full : Infinity;
  const slip = F > most;
  if (slip) F = most;
  const rolling = v > 0.02 ? (davis(v) + 6867 * Math.abs(curv)) * m : 0;
  let a = (F - rolling) / eff - (G * grade) / TURNING;
  const b = brakeForce(r, brake, pax / (cars * (r.crush || 80)), v, wet);
  if (v > 0.001) a -= b;
  else if (b > 0) a = a > 0 ? Math.max(0, a - b) : Math.min(0, a + b); // brakes hold at rest
  return { a, slip };
}
export const brakeDist = (v, b) => (v * v) / (2 * b);
export const curveLimit = (R) => (R < 90 ? 25 : 4.35 * Math.sqrt(Math.max(1, R - 67))); // km/h, Indian BG transitioned-curve formula
