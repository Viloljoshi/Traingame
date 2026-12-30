// The small movements a body feels aboard: a slow sway that never repeats, a lean in curves, a nod under brakes. A metro on slab track runs smoothly, so all of it is slight.
const STILL = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const SPRING = { y: [6.2, 0.6], z: [8.6, 0.65], roll: [4.4, 0.6], nod: [3.4, 0.65] }; // stiffness (rad/s) and damping
const WAVES = [
  [23.7, 0.5],
  [41.3, 1],
  [67.9, 0.8],
];
/** @typedef {{y: number, z: number, roll: number, nod: number}} Shake metres left and up, radians of roll and pitch */
export class Motion {
  constructor() {
    /** @type {Shake} */
    this.now = { y: 0, z: 0, roll: 0, nod: 0 };
    this.speed = { y: 0, z: 0, roll: 0, nod: 0 };
  }
  aim({ v, a, curve }, p) {
    const k = Math.min(1, v / 14) * 0.55;
    const wave = (n) => WAVES.reduce((sum, [w, g], i) => sum + g * Math.sin((p / w) * 2 * Math.PI + n * (i + 1.7)), 0);
    const c = Math.max(-1, Math.min(1, curve * v * v));
    return { y: wave(1) * 0.0042 * k - c * 0.014, z: wave(4) * 0.0014 * k, roll: wave(7) * 0.0011 * k + c * 0.005, nod: -a * 0.006 };
  }
  /** @param {{v: number, a: number, curve: number}} t, @param {number} p metres travelled at this car, @param {number} dt */
  update(t, p, dt) {
    if (STILL?.matches || !dt) return this.now;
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
