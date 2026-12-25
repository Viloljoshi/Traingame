// The motorman's handle: how notches are taken, how power and brakes follow it, and how the autopilot works it.
import { NOTCHES, brakeDemand, brakePosition, powerDemand } from '../sim/notches.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** "quick" is livelier than the real thing (published figure for these rakes: about 0.54 m/s² away, 0.76 to 0.8 full service); "real" uses the published and estimated figures */
const FEEL = { quick: { pull: 1.6, power: 2.1, stop: 1.25 }, real: { pull: 1, power: 1, stop: 1 } };
/** a rake with the feel the player chose */
export const tuned = (r, feel) => {
  const k = FEEL[feel] || FEEL.quick;
  return { ...r, accF: r.accF * k.pull, powerPerCar: r.powerPerCar * k.power, aMax: r.aMax * k.pull, brake: r.brake * k.stop, emerg: r.emerg * k.stop };
};

/** a value that follows another one the way current and air do: it starts moving gently, never faster than allowed, and settles without a step */
export class Follow {
  constructor() {
    this.value = this.speed = 0;
  }
  /** @param {number} to where it should go @param {number} up most per second rising @param {number} down most per second falling @param {number} ease how quickly the rate itself may change, per second squared */
  step(to, up, down, ease, dt) {
    const gap = to - this.value;
    const want = clamp(gap * 7, -down, up);
    this.speed += clamp(want - this.speed, -ease * dt, ease * dt);
    const move = this.speed * dt;
    const done = Math.abs(gap) < 5e-3 || (gap > 0 ? move > gap : move < gap);
    this.value = done ? to : this.value + move;
    if (done) this.speed = 0;
    return this.value;
  }
}

const POWER_UP = 0.7; // of full pull per second: about a second and three quarters to all of it
const POWER_OFF = 2.6;
const BRAKE_ON = 1.05; // of full service per second, along the whole train: the brake wire reaches every coach at once
const BRAKE_OFF = 1.3;
const EMERGENCY = 2.2;

/** power and brakes as the train feels them */
export class Drive {
  constructor() {
    this.pull = new Follow();
    this.press = new Follow();
  }
  /**
   * @param {object} rake tuned @param {number} lever -1..1 @param {number} v m/s @param {{blocked: boolean, emergency: boolean}} state doors open or not, emergency brake or not
   * @returns {{power: number, brake: number}} share of the pull available, and m/s² of braking
   */
  step(rake, lever, v, { blocked, emergency }, dt) {
    const wantP = lever > 0 && !blocked && !emergency ? powerDemand(rake, lever, v) : 0;
    const wantB = emergency ? rake.emerg : lever < 0 ? brakeDemand(rake, -lever) : 0;
    const b = rake.brake;
    return {
      power: this.pull.step(wantP, POWER_UP, POWER_OFF, wantP ? 2.4 : 16, dt),
      brake: emergency ? this.press.step(wantB, EMERGENCY * b, b, 9 * b, dt) : this.press.step(wantB, BRAKE_ON * b, BRAKE_OFF * b, 5 * b, dt),
    };
  }
}

const FIRST = 0.3; // seconds a key is held before the handle runs on
const NEXT = { 1: 0.13, '-1': 0.09 }; // seconds from notch to notch after that: brakes go on faster than power
const REST = 0.35; // seconds the handle waits at neutral on its way through
/** tap for one notch, hold to run through them. The handle rests at neutral for a moment, then goes on. */
export class Notching {
  constructor() {
    this.dir = 0;
    this.wait = 0;
  }
  /** @param {number} dir 1 power, -1 brake, 0 no key @param {number} notch where the handle stands @returns {number} where it goes */
  step(dir, notch, dt) {
    if (dir !== this.dir) {
      this.dir = dir;
      this.wait = FIRST;
      return dir ? this.move(dir, notch) : notch;
    }
    if (!dir) return notch;
    this.wait -= dt;
    if (this.wait > 0) return notch;
    this.wait = NEXT[dir];
    return this.move(dir, notch);
  }
  move(dir, notch) {
    const to = dir < 0 && notch > 0 ? 0 : clamp(notch + dir, -NOTCHES, NOTCHES); // S with power on shuts off at once
    if (to === 0 && notch !== 0) this.wait = REST;
    return to;
  }
}

const PLAN = 0.5; // m/s² the autopilot brakes at
const SOFT = 0.2; // m/s² over the very last metres
const LAST = 2.4; // metres of them
/** fastest speed at which a train this far from its mark still stops there, easing the brake off at the end */
export function stopCurve(d) {
  if (d <= 0) return 0;
  return d < LAST ? Math.sqrt(2 * SOFT * d) : Math.sqrt(2 * SOFT * LAST + 2 * PLAN * (d - LAST));
}
/** Works the handle like a motorman: runs up with the handle well open, shuts off and lets the train roll, then one steady brake to the mark. */
export class Pilot {
  constructor() {
    this.running = false;
    this.falls = 0;
    this.notch = 1;
  }
  /** @param {object} rake @param {number} v m/s @param {number} allowed m/s @param {number} lever where the handle is @returns {number} where the handle should be */
  step(rake, v, allowed, lever, dt) {
    const drop = this.last === undefined ? 0 : (this.last - allowed) / dt;
    this.last = allowed;
    this.falls += (clamp(drop, 0, 0.7) - this.falls) * Math.min(1, dt * 5);
    const spare = allowed - v;
    const wake = Math.min(1.7, 0.25 + allowed * 0.12); // how far the speed may sink before power goes on again
    const was = this.running;
    this.running = was ? spare > 0.35 + this.falls * 4 : spare > wake + this.falls * 14; // no use pulling when the next slow-down is nearly there
    if (this.running && !was) this.notch = 1;
    if (this.running && spare < 2) this.notch = Math.min(this.notch, allowed > 8 ? 0.75 : 0.5); // eased back once per run, never to and fro
    let want = this.running ? this.notch : 0;
    if (!this.running && spare < 0.06 && (this.falls > 0.1 || spare < -0.25)) want = -brakePosition(rake, Math.max(0, this.falls - 0.03 - spare * 1.6));
    const rate = want < lever ? 2.4 : 1.8;
    return lever < want ? Math.min(want, lever + rate * dt) : Math.max(want, lever - rate * dt);
  }
}
