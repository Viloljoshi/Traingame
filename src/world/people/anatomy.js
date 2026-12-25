// The human frame everything about people is measured on: a person 1.70 m tall, x ahead, y to their left, z up from the soles.
// Real people are this one made larger or smaller.

export const STATURE = 1.7;
/** half the distance between the hip joints, and their height */
export const HIP = { y: 0.088, z: 0.9 };
/** half the distance between the shoulder joints, and their height */
export const SHOULDER = { y: 0.178, z: 1.395 };
/** the spine bends from here up */
export const WAIST = 0.92;
export const NECK = 1.44;
/** lengths from joint to joint; the forearm ends in the middle of the palm, the shin at the ankle */
export const ARM = [0.285, 0.33];
export const LEG = [0.42, 0.395];
/** height of the ankle over the ground */
export const ANKLE = 0.085;

/** order of the numbers that describe one posture */
export const P = {
  footL: 0,
  headYaw: 3,
  footR: 4,
  headPitch: 7,
  handL: 8,
  lean: 11, // forwards, radians
  handR: 12,
  tilt: 15, // to the left, radians
  drop: 16, // how far the hips are below standing height, metres
  twist: 17, // shoulders turned to the left against the hips, radians
  wind: 18, // see windCode
};
export const POSE = 20;
/** @returns {Float32Array} an empty posture */
export const newPose = () => new Float32Array(POSE);

/** strength (0..1) and direction (radians, in the person's own frame) of the wind in one number */
export function windCode(strength, angle) {
  const turn = angle / (Math.PI * 2);
  return Math.round(Math.max(0, Math.min(1, strength)) * 32) + Math.min(0.999, turn - Math.floor(turn));
}
/** where a point of the upper body goes when it leans, tilts and twists; writes to out and returns it */
export function lean(pose, x, y, z, out) {
  const f = pose[P.lean];
  const s = pose[P.tilt];
  const t = pose[P.twist];
  const x1 = x * Math.cos(t) - y * Math.sin(t);
  const y1 = x * Math.sin(t) + y * Math.cos(t);
  const h = z - WAIST;
  const x2 = x1 * Math.cos(f) + h * Math.sin(f);
  const z2 = h * Math.cos(f) - x1 * Math.sin(f);
  out[0] = x2;
  out[1] = y1 * Math.cos(s) + z2 * Math.sin(s);
  out[2] = z2 * Math.cos(s) - y1 * Math.sin(s) + WAIST - pose[P.drop];
  return out;
}
const S = [0, 0, 0];
/** distance from a shoulder (side 1 left, -1 right) to its palm, to check that a grip is within reach */
export function reach(pose, side) {
  lean(pose, 0, side * SHOULDER.y, SHOULDER.z, S);
  const o = side > 0 ? P.handL : P.handR;
  return Math.hypot(pose[o] - S[0], pose[o + 1] - S[1], pose[o + 2] - S[2]);
}
/** distance from a hip to its ankle */
export function stride(pose, side) {
  const o = side > 0 ? P.footL : P.footR;
  return Math.hypot(pose[o], pose[o + 1] - side * HIP.y, pose[o + 2] - HIP.z + pose[P.drop]);
}
