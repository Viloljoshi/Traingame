// The other railways of the city, run by their own timetables beside the one the player drives on: Central trains next to the Harbour line at Kurla, Western ones at Dadar, and so on.
// Each is a simulation of its own. Only where two railways share rails, at Goregaon, do their points take account of each other (see shared.js).
import { joinRailways } from './shared.js';
import { Sim } from './traffic.js';

const NEAR = 2300; // metres from the camera within which their trains are drawn and heard
const LOOK = 0.5; // seconds between two looks at which trains are near
const COARSE = 0.5; // seconds of one step while nobody can see them
const FINE = 0.1; // and at most in plain view
const at = {};

export class Neighbours {
  /**
   * @param {object} net @param {object[]} trips
   * @param {object} o what the player's own simulation is started with; that one has to be made after this, with `joined` set
   */
  constructor(net, trips, o) {
    joinRailways(net, trips);
    const others = new Set(Object.values(net.lines).map((l) => l.sys));
    others.delete(o.sys);
    /** @type {Map<string, Sim>} by railway */
    this.sims = new Map([...others].map((sys) => [sys, new Sim(net, trips, { ...o, sys, skip: '', joined: true })]));
    this.lines = Object.values(net.lines).filter((l) => l.sys !== o.sys);
    /** their trains near the camera, while their tracks are in view */
    this.trains = [];
    /** seconds each railway is behind the player's clock */
    this.owed = new Map([...this.sims.keys()].map((sys) => [sys, 0]));
    /** the railways with trains near enough to be seen moving */
    this.near = new Set();
    this.look = 0;
  }
  /** the simulation a line belongs to, or undefined for the player's own */
  of(line) {
    return this.sims.get(line.sys);
  }
  /** takes away their trains from the platform track a train starts at, and those on their way in */
  makeRoom(train) {
    const tracks = train.span([]).flatMap(({ line }) => line.same || []);
    if (!tracks.length) return;
    const there = (t) => t.path.jn.some(({ j }) => j.owner === t && tracks.includes(j.B)) || t.span([]).some((s) => tracks.includes(s.line));
    for (const sim of this.sims.values()) {
      const gone = sim.trains.filter(there);
      gone.forEach((t) => sim.points.forget(t));
      sim.trains = sim.trains.filter((t) => !gone.includes(t));
      sim.mark();
    }
  }
  /** no train disappears where the player would see it */
  keepWhile(seen) {
    for (const sim of this.sims.values()) sim.keep = seen;
  }
  /** moves them on by dt seconds: smoothly in view, now and then in one longer step when they are not */
  step(dt, inView) {
    for (const [sys, sim] of this.sims) {
      const fine = inView && this.near.has(sys);
      const owed = this.owed.get(sys) + dt;
      this.owed.set(sys, fine || owed >= COARSE ? 0 : owed);
      if (!fine && owed < COARSE) continue;
      const n = Math.ceil(owed / (fine ? FINE : COARSE) - 1e-6);
      for (let i = 0; i < n; i++) sim.step(owed / n);
    }
  }
  /** looks again which trains are near x, y */
  gather(x, y, dt, inView) {
    this.look -= dt;
    if (!inView) {
      if (this.trains.length) this.trains = [];
      this.near.clear();
      this.look = 0;
      return;
    }
    if (this.look > 0) return;
    this.look = LOOK;
    const close = (t) => {
      t.path.at(t.p, at);
      return !t.gone && Math.hypot(at.x - x, at.y - y) < NEAR;
    };
    this.trains = [...this.sims.values()].flatMap((sim) => sim.trains.filter(close));
    this.near = new Set(this.trains.map((t) => t.sys));
  }
  /** every sort of rake they will bring past, as [id, rake, railway] */
  kinds(hours) {
    return [...this.sims].flatMap(([sys, sim]) => sim.kinds(hours).map(([id, rake]) => [id, rake, sys]));
  }
}
