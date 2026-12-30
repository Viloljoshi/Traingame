// The player's working of a train: what happens at each stop, the announcements, the change of direction behind the terminus and the next trip back.
import { seatsOf } from './fleet.js';

const SHORT = 18; // seconds the doors stay open at least
const LONG = 38; // and at most, when the train is early
const TERMINUS = 55;
const NEAR = 420; // metres before a stop at which it is announced
const WALK = 9; // seconds the driver takes to the other cab
const CHIME = 1.6; // seconds from the chime until the doors move
const CLEAR = 60; // metres after a departure at which the next stop is announced

/** @typedef {'dwell'|'closing'|'run'|'turn'|'walk'} Phase */
export class Run {
  /**
   * @param {{service: object, player: object, demand: object, booking: {k: number, call: object, train: object}, day: number, t: number, watch: boolean,
   *   tell: (event: string, data?: object) => void}} o  tell: news for the sound, the display and the crowd
   */
  constructor({ service, player, demand, booking, day, t, watch, tell }) {
    Object.assign(this, { service, player, demand, day, watch, tell });
    /** @type {Phase} */
    this.phase = 'dwell';
    this.trip(player.dir, booking.k);
    this.stops = 0;
    this.late = 0;
    this.stop = booking.call.stop;
    this.begun = false;
    this.said = null;
    this.shift = 0;
    this.behind = 0; // seconds late at the last departure
    player.served = this.stop;
    const { load, on, off } = demand.flows(day, t, player.dir);
    player.load = Math.max(0, load[this.stop.i] - on[this.stop.i] + off[this.stop.i]);
    this.open(t);
  }
  trip(dir, k) {
    const { service } = this;
    service.give(dir, k);
    this.k = k;
    this.dep = service.deps[dir][k];
    this.calls = service.trips[dir].calls;
    this.number = k * 2 + (dir > 0 ? 1 : 2);
  }
  get dest() {
    return this.calls.at(-1).stop;
  }
  /** the stop to be worked next; at the last one and behind it, null */
  get next() {
    const p = this.player;
    if (this.phase === 'dwell' || this.phase === 'closing') return this.after(this.stop);
    return p.target;
  }
  after(stop) {
    const i = this.calls.findIndex((c) => c.stop === stop);
    return this.calls[i + 1]?.stop || null;
  }
  callOf(stop) {
    return this.calls.find((c) => c.stop === stop);
  }
  /** @returns {number} seconds since midnight at which the train is booked to leave a stop */
  due(stop) {
    return this.dep + this.callOf(stop).out + this.shift;
  }
  open(t) {
    const p = this.player;
    const { stop } = this;
    const side = p.doorSide(stop);
    if (!p.want[side]) p.openDoors(side);
    this.phase = 'dwell';
    this.since = t;
    const last = stop === this.dest;
    const { on, off } = this.demand.flows(this.day, t, p.dir);
    this.from = p.load;
    this.off = last ? p.load : Math.min(p.load, off[stop.i]);
    this.on = last ? 0 : on[stop.i];
    const first = stop === this.calls[0].stop;
    const stay = Math.max(SHORT, Math.min(first || last ? TERMINUS : LONG, this.due(stop) - t));
    this.leave = t + stay;
    // a train that has to leave before its time keeps to a timetable moved forward
    if (this.due(stop) - t > stay + 5) this.shift -= this.due(stop) - this.leave;
    this.late = this.leave - this.due(stop);
    this.stops++;
    this.tell('doors', { open: true, side });
    this.tell(last ? 'terminus' : first ? 'welcome' : 'stop', { stop, side, dest: this.dest, next: this.after(stop) });
  }
  /** people getting out, that the platform should show */
  get leaving() {
    return this.off * seatsOf(this.player.rake);
  }
  /** the doors are about to close or are closing */
  get shut() {
    return this.phase === 'closing';
  }
  close(t) {
    if (this.phase !== 'dwell') return;
    this.phase = 'closing';
    this.shutAt = t + CHIME;
    this.tell('chime', { stop: this.stop });
  }
  update(dt, t) {
    this[this.phase](dt, t);
  }
  dwell(dt, t) {
    const p = this.player;
    const q = Math.min(1, Math.max(0, t - this.since - 2) / 14);
    p.load = this.from - this.off * Math.min(1, q * 1.7) + this.on * Math.max(0, Math.min(1, q * 1.7 - 0.5));
    if (t < this.leave) return;
    if (p.mode === 'ATO') this.close(t);
    else if (this.said !== `go${this.stop.id}`) {
      this.said = `go${this.stop.id}`;
      this.tell('ready', { stop: this.stop });
    }
  }
  closing(dt, t) {
    const p = this.player;
    if (this.shutAt && t >= this.shutAt) {
      p.closeDoors();
      this.shutAt = 0;
      this.tell('doors', { open: false });
    }
    if (this.shutAt || !p.closed) return;
    p.load = this.from - this.off + this.on;
    this.behind = t - this.due(this.stop);
    this.phase = this.after(this.stop) ? 'run' : 'turn';
    this.left = p.odometer;
    this.said = null;
    if (this.phase === 'turn') this.tell('turn', { stop: this.stop });
    else this.tell('closed', { stop: this.stop });
    if (p.mode === 'ATO') p.depart();
  }
  run(dt, t) {
    const p = this.player;
    const next = p.target;
    const ways = (next?.s - p.s) * p.dir;
    if (!next) {
      // the last stop was missed
      this.phase = 'turn';
      this.tell('missed', { stop: this.dest });
      return;
    }
    if (this.goal && next !== this.goal && this.goal !== p.served) this.tell('missed', { stop: this.goal });
    this.goal = next;
    this.announce(next, ways);
    if (p.v > 0.05 || !p.closed || p.want.left || p.want.right) {
      this.still = 0;
      if (p.want.left || p.want.right) this.arrive(t);
      return;
    }
    this.still = (this.still || 0) + dt;
    if (p.stopHere === next && p.mode === 'ATO' && this.still > 0.7) {
      p.openDoors(p.doorSide(next));
      this.arrive(t);
    } else if (p.mode === 'ATO' && this.still > 1 && !p.go) p.depart();
  }
  arrive(t) {
    this.stop = this.player.served;
    this.goal = null;
    this.open(t);
  }
  announce(next, ways) {
    const p = this.player;
    const side = p.doorSide(next);
    const data = { stop: next, side, dest: this.dest, last: next === this.dest };
    if (this.said === null && p.odometer - this.left > CLEAR) {
      this.said = `next${next.id}`;
      this.tell('next', data);
    }
    // where stations are close together the first announcement is still running
    if (ways < NEAR && p.odometer - this.left > 380 && this.said !== `near${next.id}`) {
      this.said = `near${next.id}`;
      this.tell('arriving', data);
    }
  }
  /** empty to the end of the turnback */
  turn(dt) {
    const p = this.player;
    p.load = 0;
    const { from } = p.line.turnback(p.dir);
    const inside = (p.s - p.dir * p.half - from) * p.dir > 0;
    if (p.v > 0.05 || !inside) {
      this.still = 0;
      if (p.mode === 'ATO' && !p.go && p.v < 0.05) p.depart();
      return;
    }
    this.still = (this.still || 0) + dt;
    if (p.mode === 'ATO' ? p.go : this.still < 1.5) return;
    this.phase = 'walk';
    this.walked = 0;
    this.tell('walk', {});
  }
  walk(dt, t) {
    this.walked += dt;
    if (this.walked < WALK) return;
    const p = this.player;
    if (!p.changeEnds()) return;
    this.trip(p.dir, this.nextTrip(p.dir, t));
    const first = this.calls[0];
    this.shift = Math.min(0, t + 80 - (this.dep + first.in));
    this.phase = 'run';
    this.goal = null;
    this.said = 'back';
    this.left = p.odometer;
    this.tell('reversed', { dest: this.dest, stop: first.stop });
    if (p.mode === 'ATO') p.depart();
  }
  nextTrip(dir, t) {
    const next = this.service.nextTrip(dir, t);
    return next ? next.k : this.service.deps[dir].length - 1;
  }
}
