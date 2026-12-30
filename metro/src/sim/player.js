// The player's train: handle, brakes, the train protection above it, doors, and the automatic driver.
import { allowed, limits } from './profile.js';

const JERK = 1.1; // m/s3
const DAVIS = [0.012, 0.0004, 0.000028]; // running resistance as m/s2 at v m/s
const G = 9.81;
const MARGIN = 28; // metres kept free behind the train ahead
const WARN = 2 / 3.6; // m/s too fast to stop behind the train ahead, from which the protection warns
const TRIP = 5.5 / 3.6; // and from which it brakes by itself
export const FLAT_OUT = 1.5; // times its booked top speed at which a train's motors give nothing more
const ACT = 0.7; // seconds the emergency brake takes to bite
const ROOM = 1; // metres it keeps in hand besides
const MARK = 1.2; // metres off the mark up to which doors can be opened
const DOOR = 2.6; // seconds a door takes
const AHEAD = 0.45; // seconds the automatic driver looks ahead when braking
const JOG = 0.9; // m/s when setting back to the mark
export const MODES = ['ATO', 'ATP', 'OFF'];

export class Player {
  /**
   * @param {import('./line.js').Line} line, @param {import('./rakes.js').Rake} rake
   * @param {{s: number, dir: 1|-1, limit?: Float32Array}} at limit: the speeds the automatic driver keeps to; a person at the handle has none
   */
  constructor(line, rake, { s, dir, limit }) {
    Object.assign(this, { line, rake, s, dir, limit: limit || limits(line) });
    this.half = (rake.cars * rake.carL) / 2;
    this.v = 0;
    this.a = 0;
    this.notch = 0;
    this.mode = 'ATO';
    this.doors = { left: 0, right: 0 };
    this.want = { left: 0, right: 0 };
    this.go = false; // the automatic driver has been told to leave
    this.emergency = false;
    this.alarm = null;
    this.load = 0; // people on board against what the train is built for
    this.served = null; // the stop last worked
    this.jog = 0;
    this.odometer = 0;
    this.crashed = false;
  }
  get front() {
    return this.s + this.dir * this.half;
  }
  get closed() {
    return !this.doors.left && !this.doors.right;
  }
  /** track the middle of the train is on: it changes over behind the first station of a trip */
  get side() {
    return this.line.crossing(-this.dir, this.s);
  }
  /** the stop the train stands at, if it stands well enough to open the doors */
  get stopHere() {
    return this.v < 0.05 ? this.line.stops.find((q) => Math.abs(q.s - this.s) < MARK) || null : null;
  }
  /** the next stop to be worked, or null once the last one is behind; a stop overrun by a few metres still counts */
  get target() {
    const ahead = this.line.stops.filter((q) => q !== this.served && (q.s - this.s) * this.dir > -12);
    return (this.dir > 0 ? ahead[0] : ahead.at(-1)) || null;
  }
  /** where the middle of the train has to stop next: a station, or the end of the turnback */
  get goal() {
    const q = this.target;
    return q ? q.s : this.line.turnback(this.dir).stand - this.dir * this.half;
  }
  /** side of the train the platform is on, looking ahead */
  doorSide(stop) {
    return stop.k === 'u' ? 'right' : 'left';
  }
  /** @param {{dt: number, ahead: number|null}} o ahead: metres from the front to the tail of the train ahead */
  step({ dt, ahead = null }) {
    const n = Math.max(1, Math.ceil(dt / 0.05));
    for (let i = 0; i < n; i++) this.tick(dt / n, ahead);
  }
  tick(dt, ahead) {
    this.moveDoors(dt);
    const end = this.authority(ahead);
    this.ceiling = this.mode === 'OFF' ? Infinity : Math.sqrt(2 * this.rake.emergency * 0.72 * Math.max(0, (end - this.front) * this.dir - this.v * ACT - ROOM));
    let want = this.mode === 'ATO' ? this.automatic(end) : this.manual();
    want = this.protect(want);
    if (!this.closed && want > 0) want = 0;
    const slope = this.jog ? 0 : this.line.at(this.s, this.dir, 0, (this.o ??= {})).grade * G;
    const drag = DAVIS[0] + DAVIS[1] * this.v + DAVIS[2] * this.v * this.v;
    const step = (this.emergency ? 2.5 : JERK) * dt;
    this.effort = (this.effort ?? 0) + Math.max(-step, Math.min(step, want - (this.effort ?? 0)));
    // holding brakes keep a standing train where it is on any grade
    const standing = this.v < 0.03 && this.effort <= 0.02;
    this.a = standing ? 0 : this.effort - (this.mode === 'ATO' ? 0 : slope + drag);
    this.v = standing ? 0 : Math.max(0, this.v + this.a * dt);
    const move = this.v * dt * (this.jog || 1);
    this.s += this.dir * move;
    this.odometer += Math.abs(move);
    if (this.jog && Math.abs(this.line.stops.reduce((b, q) => (Math.abs(q.s - this.s) < Math.abs(b) ? q.s - this.s : b), 99)) < 0.12) this.halt();
    if (ahead !== null && ahead < 0 && this.v > 0) this.crashed = true;
  }
  /** how far the front may go: to the train ahead or to the buffers */
  authority(ahead) {
    const end = this.line.turnback(this.dir).stand;
    if (ahead === null) return end;
    const free = this.front + this.dir * (ahead - MARGIN);
    return this.dir > 0 ? Math.min(end, free) : Math.max(end, free);
  }
  /** pull a train can give: full force low down, then falling away as the motors reach their power */
  pull() {
    const top = this.rake.maxV / 3.6;
    const left = Math.max(0, Math.min(1, (top * FLAT_OUT - this.v) / (top * (FLAT_OUT - 1))));
    return this.rake.accel * Math.min(1, 11.5 / Math.max(this.v, 0.1)) * (1 - 0.08 * Math.min(1.2, this.load)) * left;
  }
  manual() {
    if (this.jog) return this.v < JOG ? 0.4 : -0.2;
    if (this.notch >= 0) return this.notch * this.pull();
    return this.notch * this.rake.brake;
  }
  automatic(end) {
    if (!this.go || !this.closed) return this.v > 0 ? -0.8 : -0.4;
    const mark = this.goal + this.dir * this.half;
    const stop = this.dir > 0 ? Math.min(mark, end) : Math.max(mark, end);
    const b = this.rake.brake * 0.78;
    const u = allowed(this.limit, this.front, this.dir, stop, b, this.half * 2);
    const room = (stop - this.front) * this.dir;
    if (room < 0.06 || (room < 0.4 && this.v < 0.12)) {
      if (this.v < 0.4) {
        this.v = 0;
        this.effort = 0;
        if (Math.abs(this.goal - this.s) < 0.6) this.go = false;
      }
      return -0.6;
    }
    const soon = allowed(this.limit, this.front + this.dir * this.v * AHEAD, this.dir, stop, b, this.half * 2);
    const bend = this.v > u - 1.8 ? Math.min(0, (soon - u) / AHEAD) : 0;
    this.aim = u;
    return Math.max(-this.rake.brake, Math.min(this.pull(), (u - 0.25 - this.v) * 1.4 + bend));
  }
  protect(want) {
    const over = this.v - this.ceiling;
    this.alarm = null;
    if (this.mode !== 'OFF') {
      if (over > TRIP || (this.ceiling <= 0 && this.v > 0.4)) this.emergency = this.tripped = true;
      else if (over > WARN) this.alarm = 'ahead';
    }
    if (this.tripped && (this.v < 0.05 || (over < -1 && want <= 0))) this.emergency = this.tripped = false; // not back to power by itself
    if (this.emergency) {
      this.alarm = 'emergency';
      return -this.rake.emergency;
    }
    return over > 0 ? Math.min(want, 0) : want;
  }
  moveDoors(dt) {
    for (const k of ['left', 'right']) {
      const d = this.want[k] - this.doors[k];
      this.doors[k] += Math.max(-dt / DOOR, Math.min(dt / DOOR, d));
    }
  }
  /** @returns {string|null} why the doors stay shut, or null when they open */
  openDoors(side) {
    if (this.v > 0.05) return 'moving';
    const stop = this.stopHere;
    if (!stop) return 'off the mark';
    if (this.mode !== 'OFF' && side !== this.doorSide(stop)) return 'wrong side';
    this.want[side] = 1;
    this.served = stop;
    return null;
  }
  closeDoors() {
    this.want.left = this.want.right = 0;
  }
  /** starts the automatic driver. @returns {boolean} */
  depart() {
    if (this.mode !== 'ATO' || !this.closed || this.want.left || this.want.right) return false;
    this.go = true;
    return true;
  }
  setMode(mode) {
    this.mode = mode;
    if (mode === 'ATO') this.go = this.v > 0.3;
    else this.notch = 0;
  }
  /** slowly to the mark after a stop short of it or past it */
  inch() {
    if (this.v > 0.05 || !this.closed) return false;
    const near = this.line.stops.find((q) => Math.abs(q.s - this.s) < 15);
    if (!near || Math.abs(near.s - this.s) < 0.15) return false;
    this.jog = Math.sign((near.s - this.s) * this.dir);
    if (this.mode === 'ATO') this.mode = 'ATP';
    return true;
  }
  halt() {
    this.jog = 0;
    this.v = this.a = this.effort = 0;
  }
  /** the driver walks through to the other cab: the train now runs the other way, over the crossover */
  changeEnds() {
    const { from } = this.line.turnback(this.dir);
    const tail = this.s - this.dir * this.half;
    if (this.v > 0.05 || !this.closed || (tail - from) * this.dir < 0) return false;
    this.dir = -this.dir;
    this.served = null;
    this.go = false;
    this.notch = 0;
    return true;
  }
}
