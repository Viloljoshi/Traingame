// The people on the platforms: waiting, going to the doors, getting on and off, coming and leaving by the stairs.
import { P, newPose } from './people/anatomy.js';
import { Dock } from './people/dock.js';
import { Ground } from './people/ground.js';
import { blend, chance, hand, sit, stand, strideAt, walk } from './people/poses.js';
import { M, Near, enlist, release, returnFromAside, stepTo, turn } from './people/walkers.js';
import { someone } from './people/wardrobe.js';
import { sizeOf } from './people.js';

const FINE = 0.05; // longest step of time, s
const MOST = 230; // people waiting at one edge
const HERE = 480; // and at the edges one is standing or driving past
const SHOWN = 0.8; // share of those who wait that one sees
const BESIDE = 13; // metres to the side of the camera at which a platform counts as such
const AHEAD = 260; // and metres along the track
const UNSEEN = 90; // metres from which nobody notices that people were not there a moment ago
const CLIMB = 0.72; // m/s along the ground on the stairs
const pose = newPose();
const other = newPose();
const at = {};

/** which file on the stairs: down on one side, up on the other */
const file = (f, up, who) => f.half * (f.half < 1 ? (up ? 0.5 : -0.5) : up ? (who & 1 ? 0.7 : 0.12) : -0.55);

export class Crowd {
  /** @param {(line: object) => object} [simOf] the traffic on a line, where more than one railway stops at a station */
  constructor(people, sim, simOf = () => sim) {
    this.people = people;
    this.sim = sim;
    this.simOf = simOf;
    this.last = null;
  }
  /** move and draw everybody on one station's platforms */
  update(st, dt) {
    const now = this.sim.t;
    // the platform keeps the time of the trains, also when that runs faster
    const real = dt ? Math.max(0, Math.min(0.4, now - (st.crowdAt ?? now - dt))) : 0;
    st.crowdAt = now;
    this.now = now;
    const lands = (st.lands ||= st.islands.map((isl) => this.land(st, isl)));
    for (const g of lands) {
      if (real) this.live(st, g, real);
      for (const f of g.faces) for (const a of f.people) this.draw(a, f, g);
    }
  }
  /** everything about one platform that stays the same */
  land(st, isl) {
    const ground = new Ground(isl, st.code);
    const near = new Near(isl.from, isl.to);
    const faces = st.sides.filter((sd) => sd.isl === isl);
    faces.forEach((sd) => {
      sd.people = [];
      sd.t = 0;
      sd.spots = ground.spots[sd.far ? 1 : 0] || ground.spots[0];
      sd.dock = new Dock(sd, ground, near, st.code, this.simOf(sd.line));
    });
    return { ground, near, faces, new: true };
  }
  /** the direction people here are waiting for: on a track used both ways, that of the next train */
  heading(sd) {
    if (sd.roads.length < 2) return sd.line.dir;
    for (const { line } of sd.roads) if (line.tr?.length) return (sd.dir = line.tr[0].t.dir);
    return sd.dir ?? -1;
  }
  live(st, g, dt) {
    const { near } = g;
    near.clear();
    for (const f of g.faces) for (const a of f.people) near.add(a);
    for (const f of g.faces) this.fill(st, g, f, dt);
    g.new = false;
    const n = Math.ceil(dt / FINE);
    for (const f of g.faces) f.docked = f.dock.watch(dt);
    for (let k = 1; k <= n; k++) {
      for (const f of g.faces)
        if (f.docked) {
          f.dock.move(k / n);
          f.dock.carry();
          f.dock.serve();
        }
      for (const f of g.faces) for (const a of f.people) if (!a.gone) this.step(a, f, g, dt / n);
    }
    for (const f of g.faces) this.sweep(f);
  }
  /** takes those who have left off the list */
  sweep(f) {
    const L = f.people;
    for (let i = L.length - 1; i >= 0; i--)
      if (L[i].gone) {
        release(L[i]);
        L[i] = L[L.length - 1];
        L.pop();
      }
  }
  /** how many people there is room for at an edge: most of them where the camera is, so that a big station does not slow the game down */
  room(f) {
    const { cx, cy } = this.people;
    let best = null;
    let d2 = Infinity;
    for (const r of f.rows) {
      const q = (r.x - cx) ** 2 + (r.y - cy) ** 2;
      if (q < d2) [best, d2] = [r, q];
    }
    f.away = Math.sqrt(d2);
    const side = Math.abs((cx - best.x) * best.ty - (cy - best.y) * best.tx);
    return side < BESIDE && f.away < AHEAD ? HERE : MOST;
  }
  /** people keep arriving until as many wait as the hour, the place and the direction bring */
  fill(st, g, f, dt) {
    f.t -= dt;
    if (f.t < 0) {
      f.t = 0.7;
      const w = this.simOf(f.line).demand.waiting(f.line.sys, st.code, this.heading(f), this.sim.t / 60);
      const served = f.line.pf.has(st.code) ? 1 : 0.15;
      f.want = Math.round(Math.min(this.room(f), 5 + w * SHOWN * served) * Math.min(1, f.w / 5 + 0.25));
      f.want = Math.min(f.want, Math.floor(f.spots.length * 0.6));
      f.waiting = 0;
      for (const a of f.people) if (a.m <= M.stage || a.m === M.descend) f.waiting++;
    }
    if (g.new || f.away > UNSEEN)
      for (let i = f.waiting; i < f.want; i++) {
        const a = enlist(f, someone(Math.random()), 0, 0, M.wait);
        if (!this.settle(a, f)) {
          release(a);
          break;
        }
        a.d = a.td;
        a.o = a.to;
        a.hd = this.facing(a, f);
        f.people.push(a);
        g.near.add(a);
        f.waiting++;
      }
    else if (f.waiting < f.want && Math.random() < dt * (1.5 + (f.want - f.waiting) * 0.1)) this.arrive(g, f);
  }
  /** somebody comes down the stairs, or in from the end of the platform */
  arrive(g, f) {
    const way = g.ground.ways[Math.floor(Math.random() * g.ground.ways.length)];
    const who = someone(Math.random());
    const s = way.flight;
    const d = s ? s.top : way.d;
    const o = way.o + (s ? file(s, false, who) : (Math.random() - 0.5) * g.ground.width(d) * 0.5);
    if (g.near.hit(null, d, o, 0.6)) return;
    const a = enlist(f, who, d, o, s ? M.descend : M.come);
    a.way = way;
    a.hd = s ? (s.down > 0 ? 0 : Math.PI) : d < 0 ? 0 : Math.PI;
    if (!this.settle(a, f)) return release(a);
    f.people.push(a);
    g.near.add(a);
    f.waiting++;
  }
  /** finds a a place to wait, most likely one of the good ones */
  settle(a, f) {
    const L = f.spots;
    for (let k = 0; k < 14; k++) {
      const s = L[Math.floor(Math.random() ** 1.7 * L.length)];
      if (!s || s.taken) continue;
      s.taken = true;
      a.spot = s;
      a.td = s.d;
      a.to = s.o;
      return true;
    }
    return false;
  }
  /** towards the track, everybody a little differently */
  facing(a, f) {
    if (a.spot?.sit) return a.spot.sit * (Math.PI / 2);
    return (f.far ? 1 : -1) * (Math.PI / 2) + (chance(a.who, 31) - 0.5) * 1.5;
  }
  step(a, f, g, dt) {
    const { ground, near } = g;
    const d0 = a.d;
    const o0 = a.o;
    if (a.door >= 0 && f.docked && f.dock.step(a, dt)) {
      a.phase += (a.held ? a.v * dt : Math.hypot(a.d - d0, a.o - o0)) / (strideAt(Math.max(0.6, a.v)) * sizeOf(a.who));
      return;
    }
    switch (a.m) {
      case M.wait:
        a.v = 0;
        turn(a, this.facing(a, f), dt, 2.5);
        return;
      case M.come:
        if (!a.spot && !this.settle(a, f)) this.leave(a, g);
        else if (stepTo(near, ground, a, a.pace, dt)) a.m = M.wait;
        else if (a.stuck > 4) this.elsewhere(a, f);
        break;
      case M.stage:
        a.time -= dt;
        if (a.time < 0 && stepTo(near, ground, a, a.pace * 1.05, dt)) turn(a, (f.far ? 1 : -1) * (Math.PI / 2), dt, 3);
        break;
      case M.aside:
        returnFromAside(near, ground, a, dt);
        break;
      case M.run:
        this.runOut(a, f, g, dt);
        break;
      case M.leave:
        this.goOut(a, g, dt);
        break;
      default:
        this.stairs(a, f, g, dt);
    }
    a.phase += Math.hypot(a.d - d0, a.o - o0) / (strideAt(Math.max(0.6, a.v)) * sizeOf(a.who));
  }
  elsewhere(a, f) {
    a.stuck = 0;
    if (a.spot) a.spot.taken = false;
    a.spot = null;
    this.settle(a, f);
  }
  /** the first steps after getting down; then to the stairs, or back in for those who only made way */
  runOut(a, f, g, dt) {
    a.time -= dt;
    a.limit = Math.max(a.pace, a.limit - 1.7 * dt);
    const there = stepTo(g.near, g.ground, a, a.limit, dt);
    if (!there && a.time > 0) return;
    if (a.back && f.docked && !f.dock.parting && f.dock.join(a, a.door)) {
      a.back = false;
      a.time = 0;
    } else this.leave(a, g);
  }
  leave(a, g) {
    let best = null;
    for (const w of g.ground.ways) if (!best || Math.abs(w.d - a.d) < Math.abs(best.d - a.d)) best = w;
    a.m = M.leave;
    a.door = -1;
    a.way = best;
    a.td = best.d;
    a.to = best.flight ? best.o + file(best.flight, true, a.who) : best.o + (chance(a.who, 40) - 0.5) * g.ground.width(best.d) * 0.6;
    if (a.spot) a.spot.taken = false;
    a.spot = null;
    a.stuck = 0;
  }
  goOut(a, g, dt) {
    const w = a.way;
    stepTo(g.near, g.ground, a, a.pace * 1.1, dt);
    const l = Math.abs(a.td - a.d);
    if (!w.flight) {
      if (l < 0.8) a.gone = true;
      return;
    }
    if (l < 0.35 && Math.abs(a.to - a.o) < 0.35) {
      a.m = M.climb;
      a.td = w.flight.top;
    } else if (a.stuck > 9 && l < 2.5) a.stuck = 0;
  }
  /** up or down a flight in single file, each keeping a step behind the one ahead */
  stairs(a, f, g, dt) {
    const s = a.way.flight;
    const up = a.m === M.climb;
    const lane = a.way.o + file(s, up, a.who);
    const dir = up ? -s.down : s.down;
    const end = up ? s.top : s.foot + s.down * 0.6;
    const d = a.d + dir * CLIMB * dt;
    const o = a.o + Math.max(-0.6 * dt, Math.min(0.6 * dt, lane - a.o));
    turn(a, dir > 0 ? 0 : Math.PI, dt);
    if (g.near.hit(a, d + dir * 0.12, o, 0.46) || g.near.hit(a, d, o, 0.45)) {
      a.v = 0;
      return;
    }
    a.d = d;
    a.o = o;
    a.v = CLIMB;
    if ((end - d) * dir > 0) return;
    if (up) a.gone = true;
    else a.m = M.come;
  }
  draw(a, f, g) {
    g.ground.place(a.d, a.o, at);
    const level = this.people.sees(at.x, at.y);
    if (level < 0 || a.gone) return;
    let z = at.z;
    if (a.m === M.climb || a.m === M.descend) z += g.ground.rise(a.way.flight, a.d);
    else if (a.held) z += f.dock.sill(a);
    if (a.spot?.sit && a.m === M.wait) sit(pose, a.who, this.now);
    else if (a.v < 0.32) {
      stand(pose, a.who, this.now);
      if (a.v > 0.03) blend(pose, walk(other, a.who, a.phase, 0.6, this.now), a.v / 0.32);
      if (level < 2 && f.docked) this.lookOut(a, f);
    } else walk(pose, a.who, a.phase, Math.max(0.6, a.v), this.now);
    if (level < 2 && f.docked && a.door >= 0 && (a.held || a.m === M.enter)) this.grab(a, f);
    const c = Math.cos(a.hd);
    const s = Math.sin(a.hd);
    this.people.put(level, at.x, at.y, z, Math.atan2(at.ty * c + at.ry * s, at.tx * c + at.rx * s), a.who, pose);
  }
  /** the train that comes in turns heads */
  lookOut(a, f) {
    const { dock } = f;
    if (dock.halted) return;
    let x = Math.atan2(dock.o(a.d, -1.5) - a.o, dock.front - a.d) - a.hd;
    x -= Math.round(x / (Math.PI * 2)) * Math.PI * 2;
    if (Math.abs(x) > 2.3 || chance(a.who, 33) < 0.25) return;
    pose[P.headYaw] = Math.max(-1.2, Math.min(1.2, x));
    pose[P.headPitch] = 0;
    pose[P.twist] += Math.max(-0.35, Math.min(0.35, x * 0.3));
  }
  /** a hand on the pole in the middle of the door while stepping up or down */
  grab(a, f) {
    const { dock } = f;
    const d = dock.door[a.door] - a.d;
    const o = dock.o(a.d, -0.24) - a.o;
    if (d * d + o * o > 0.42) return;
    const c = Math.cos(a.hd);
    const s = Math.sin(a.hd);
    const k = 1 / sizeOf(a.who);
    const y = o * c - d * s;
    hand(pose, y > 0 ? 1 : -1, (d * c + o * s) * k, y * k, (1.45 - dock.sill(a)) * k);
  }
}
