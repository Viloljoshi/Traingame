// What happens when interlocking is defeated: contact detection by geometry, then impact by momentum and energy.
import { trainMass } from './physics.js';

const HALF_GAUGE_CLEAR = 3.35; // centre-to-centre distance at which two 3.66 m bodies on converging tracks foul
const A = {},
  B = {};
/** point on a train d metres behind its head */
const point = (t, d, o) => t.path.at(Math.max(0, t.p - d), o);

/** closest foul between the player's train and any other; returns null or { other, kind, at, speed } */
export function findContact(player, trains) {
  const head = point(player, 0, {}),
    reach = player.len + 700;
  for (const o of trains) {
    if (o === player || o.gone) continue;
    const oh = point(o, 0, A);
    if (Math.abs(oh.x - head.x) > reach || Math.abs(oh.y - head.y) > reach) continue;
    const hit = strikes(player, o) || strikes(o, player);
    if (hit) return { ...hit, other: o };
  }
  return null;
}
/** does the front of a touch any part of b? */
function strikes(a, b) {
  const h = point(a, 0, {});
  for (let d = 0; d <= b.len; d += 6) {
    const q = point(b, d, B),
      r = Math.hypot(q.x - h.x, q.y - h.y);
    if (r > 40) {
      d += Math.max(0, Math.min(r - 30, b.len / 3));
      continue;
    }
    const dx = q.x - h.x,
      dy = q.y - h.y,
      along = dx * h.tx + dy * h.ty,
      side = Math.abs(dx * h.ty - dy * h.tx);
    if (Math.abs(q.z - h.z) > 3 || side > HALF_GAUGE_CLEAR || along > 4 || along < -4) continue;
    const cos = h.tx * q.tx + h.ty * q.ty; // same way, opposing, or converging
    const kind = cos < -0.5 ? 'head-on' : side > 1.2 ? 'side-on' : d < 12 ? 'front' : 'rear-end';
    return { kind, at: { x: h.x, y: h.y, z: h.z }, cos, part: d };
  }
  return null;
}

/** one-dimensional impact along the player's track. Mostly inelastic: buffers and crumple zones absorb the closing energy. */
export function impact(player, hit) {
  const o = hit.other,
    m1 = trainMass(player.rake, player.cars, player.pax) * 1000,
    m2 = trainMass(o.rake, o.cars, o.pax) * 1000;
  const v1 = player.v,
    v2 = o.v * hit.cos,
    e = 0.12,
    side = hit.kind === 'side-on' ? 0.55 : 1; // a glancing blow passes on less momentum
  const closing = Math.max(0, v1 - v2),
    J = (1 + e) * closing * ((m1 * m2) / (m1 + m2)) * side;
  const u1 = v1 - J / m1,
    u2 = v2 + J / m2;
  const energy = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2 - 0.5 * m1 * u1 * u1 - 0.5 * m2 * u2 * u2; // joules lost to deformation
  const force = 5e6,
    crush = Math.min(24, energy / force); // metres of structure folded at about 5 MN
  const g = closing / Math.max(0.08, (2 * crush) / Math.max(1, closing)) / 9.81;
  const k = closing * 3.6;
  const severity = k < 6 ? 'buffer contact' : k < 20 ? 'minor collision' : k < 45 ? 'serious collision' : 'major collision';
  return { v1: Math.max(0, u1), v2: u2 * Math.sign(hit.cos || 1), closing: k, energy: energy / 1e6, crush, g, severity, derail: k > 22 || hit.kind === 'side-on' };
}

/** overturning speed on a curve, from the lateral force a car can take before the inside wheels lift */
export function overturnSpeed(curv, roll) {
  const k = Math.abs(curv);
  if (k < 1 / 1800) return Infinity;
  const half = 0.85,
    cg = 1.75,
    lateral = 9.81 * (half / cg) * 0.8; // some margin for sway
  return Math.sqrt((lateral + 9.81 * Math.abs(roll)) / k);
}
