// The small movements a body feels aboard a moving train: sway that is liveliest at middling speed and settles at cruise, nudges from what the wheels cross, a lean in curves.
import { mapOf } from '../audio/railMap.js';

const BOGIES = [3.1, 17.9]; // metres behind the front of the coach
const STILL = matchMedia('(prefers-reduced-motion: reduce)');
/** stiffness (rad/s) and damping of the coach on its springs */
const SPRING = { y: [6.2, 0.55], z: [8.6, 0.6], roll: [4.4, 0.55], nod: [3.4, 0.6] };
/** wavelengths along the track in metres and strengths; none divides another, so the sway never repeats */
const WAVES = [
  [23.7, 0.5],
  [41.3, 1],
  [67.9, 0.8],
];
const FULL = 28; // m/s at which a wheel hits a joint with its full strength
const LIVELY = 13; // m/s (47 km/h) at which the coach moves about most
const CRUISE = 24; // m/s (86 km/h) from which on it runs steadily
const MOST = 0.6; // strength of the movement at its liveliest
const STEADY = 0.24; // and once it cruises

/** how much the coach moves about at speed v: more and more up to a middling speed, then it settles and cruises steadily */
export function liveliness(v) {
  if (v <= LIVELY) return MOST * (v / LIVELY) ** 1.4;
  const f = Math.min(1, (v - LIVELY) / (CRUISE - LIVELY));
  return MOST - (MOST - STEADY) * f * f * (3 - 2 * f);
}

/** @typedef {{y: number, z: number, roll: number, nod: number}} Shake metres left and up, radians of roll and pitch */
export class Motion {
  constructor() {
    /** @type {Shake} */
    this.now = { y: 0, z: 0, roll: 0, nod: 0 };
    this.speed = { y: 0, z: 0, roll: 0, nod: 0 };
    this.at = null;
  }
  /** nudges from every joint and set of points passed since the last picture */
  knocks(path, from, to, v) {
    const map = mapOf(path);
    const calm = v > LIVELY ? liveliness(v) / MOST : 1;
    for (const off of BOGIES) {
      let i = lowerBound(map.p, from - off);
      for (; i < map.p.length && map.p[i] < to - off; i++) {
        const hit = map.g[i] * Math.min(1, v / FULL) * calm;
        const side = map.n[i] > 0.5 ? 1 : -1;
        const points = map.k[i] === 1;
        this.speed.z += hit * 0.016;
        this.speed.y += side * hit * (points ? 0.034 : 0.007);
        this.speed.roll += side * hit * (points ? 0.0085 : 0.0018);
      }
    }
  }
  /** what the coach is being pushed towards: slow sway, lean in curves, nod under brakes */
  aim(t, p) {
    const k = liveliness(t.v);
    const wave = (n) => WAVES.reduce((a, [w, g], i) => a + g * Math.sin((p / w) * 2 * Math.PI + n * (i + 1.7)), 0);
    const curve = Math.max(-1, Math.min(1, t.path.curv(p) * t.v * t.v));
    return { y: wave(1) * 0.0048 * k - curve * 0.012, z: wave(4) * 0.0019 * k, roll: wave(7) * 0.0013 * k + curve * 0.004, nod: -(t.a || 0) * 0.0045 };
  }
  /** @param {object} t the train ridden on @param {number} behind metres from its front to the coach @param {number} dt */
  update(t, behind, dt) {
    if (STILL.matches || !dt) return this.now;
    const p = t.p - behind;
    if (this.at !== null && this.path === t.path && p > this.at && p - this.at < 30) this.knocks(t.path, this.at, p, t.v);
    Object.assign(this, { at: p, path: t.path });
    const aim = this.aim(t, p);
    const step = Math.min(dt, 0.05) / 2;
    for (const [axis, [w, damp]] of Object.entries(SPRING))
      for (let i = 0; i < 2; i++) {
        this.speed[axis] += (w * w * (aim[axis] - this.now[axis]) - 2 * damp * w * this.speed[axis]) * step;
        this.now[axis] += this.speed[axis] * step;
      }
    return this.now;
  }
}
function lowerBound(list, x) {
  let [a, b] = [0, list.length];
  while (a < b) {
    const m = (a + b) >> 1;
    if (list[m] < x) a = m + 1;
    else b = m;
  }
  return a;
}
