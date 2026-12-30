// People on foot: they keep to the pavement, go round stalls, wait at crossings and walk over while the traffic there is held.
import { green } from '../../sim/traffic.js';
import { FOLK, someone } from '../../kit/people/wardrobe.js';
import { crowding } from './numbers.js';
import { STEP } from './roadside.js';

const HIDDEN = 120; // metres from the camera beyond which people may appear and vanish
const REACH = 40; // metres of the longest crossing
const LIGHT = 26; // metres from a crossing to its junction
const PATIENCE = 45; // seconds before somebody at a crossing turns back
const TEND = 0.5; // seconds between two looks at the numbers
const SIDE = 0.7; // m/s across the pavement
const P = {};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** the roads between two places and the signal that holds each; null if one of them has none */
export function lightsOn(index, a, b) {
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  const lights = [];
  const n = Math.ceil(far);
  for (let k = 0; k <= n; k++) {
    const [x, y] = [a.x + ((b.x - a.x) * k) / (n || 1), a.y + ((b.y - a.y) * k) / (n || 1)];
    const road = index.at(x, y, -0.2);
    if (!road || lights.some((l) => l.road === road)) continue;
    const light = lightNear(road, x, y);
    if (!light) return null;
    lights.push(light);
  }
  return lights;
}
function lightNear(road, x, y) {
  let best = null;
  for (const [i, id, phase] of road.lights) {
    const d = Math.hypot(road.x[i] - x, road.y[i] - y);
    if (d < LIGHT && (!best || d < best.d)) best = { road, id, phase, d };
  }
  return best;
}
/** is the traffic held for `long` seconds from t on? */
export const mayCross = (lights, t, long) => {
  for (const l of lights) for (let s = 0; s <= long + 1; s++) if (green(l.id, l.phase, t + s)) return false;
  return true;
};

export class Walkers {
  pieces = new Set();
  ends = [];
  version = 0;
  count = 0;
  due = 0;
  /** @param {{index: import('./roadside.js').RoadIndex, most?: number, random?: () => number}} o most: people at once */
  constructor({ index, most = 700, random = Math.random }) {
    Object.assign(this, { index, most, random, day: 0, wet: false });
  }
  /** a piece of pavement comes near; `near` = metres to a station */
  open(piece, near) {
    piece.near = near;
    piece.fresh = true;
    piece.length = piece.strips.reduce((a, [f, t]) => a + (t - f) * STEP, 0);
    this.pieces.add(piece);
    for (const strip of piece.strips)
      for (const out of [-1, 1]) this.ends.push({ piece, strip, out, i: out < 0 ? strip[0] : strip[1], ...this.place(piece, out < 0 ? strip[0] : strip[1]) });
    this.version++;
  }
  place(piece, i) {
    const p = piece.at(i, (piece.lo[i] + piece.hi[i]) / 2, P);
    return { x: p.x, y: p.y };
  }
  close(piece) {
    if (!this.pieces.delete(piece)) return;
    this.count -= piece.folk.length;
    piece.folk.length = 0;
    this.ends = this.ends.filter((e) => e.piece !== piece);
    this.version++;
  }
  settle(day, t, wet, x, y) {
    Object.assign(this, { day, wet });
    this.tend(t, x, y);
  }
  /** brings the number of people on every piece to what the hour asks for */
  tend(t, x, y) {
    for (const piece of this.pieces) {
      const want = crowding(this.day, t, this.wet, piece.near) * piece.length;
      const n = Math.floor(want) + (want % 1 > ((piece.key * 37) % 100) / 100 ? 1 : 0);
      if (piece.fresh) while (piece.folk.length < n && this.count < this.most) this.add(piece);
      else if (piece.folk.length < n && this.count < this.most) this.add(piece, x, y);
      else if (piece.folk.length > n + 2) this.drop(piece, x, y);
      piece.fresh = false;
    }
  }
  /** somebody new; with x, y only where the camera does not see them come */
  add(piece, x, y) {
    if (!piece.strips.length) return;
    let u = this.random() * piece.length;
    const strip = piece.strips.find(([a, b]) => (u -= (b - a) * STEP) < 0) || piece.strips[0];
    const i = strip[0] + this.random() * (strip[1] - strip[0]);
    const who = someone(this.random());
    const w = {
      ...{ who, piece, strip, i, dir: this.random() < 0.5 ? 1 : -1, lane: this.random(), off: 0, v: 0, pace: FOLK.pace[who] * 0.95, phase: this.random() * 3 },
      ...{ x: 0, y: 0, z: 0, yaw: 0, cross: null, link: null, waits: 0, own: this.random() },
    };
    w.off = this.way(w, i);
    this.stand(w);
    w.yaw = w.aim;
    if (x !== undefined && Math.hypot(w.x - x, w.y - y) < HIDDEN) return;
    piece.folk.push(w);
    this.count++;
  }
  drop(piece, x, y) {
    const k = piece.folk.findIndex((w) => !w.cross && Math.hypot(w.x - x, w.y - y) > HIDDEN);
    if (k < 0) return;
    piece.folk.splice(k, 1);
    this.count--;
  }
  /** where across the pavement somebody would like to walk at sample i; they keep left of those who come towards them */
  way(w, i) {
    const { lo, hi, n, side } = w.piece;
    const j = Math.max(0, Math.min(n - 1, Math.round(i)));
    const left = w.dir === side ? 0.35 + w.lane * 0.65 : w.lane * 0.65;
    return lo[j] + (hi[j] - lo[j]) * left;
  }
  stand(w) {
    const p = w.piece.at(w.i, w.off, P);
    w.x = p.x;
    w.y = p.y;
    w.z = p.z;
    w.aim = w.dir === w.piece.side ? p.yaw : p.yaw + Math.PI;
  }
  each(f) {
    for (const piece of this.pieces) for (const w of piece.folk) f(w);
  }
  /** @param {number} dt seconds, @param {number} t time of day, @param {number} x, y the camera */
  step(dt, t, x, y) {
    this.due -= dt;
    if (this.due < 0) {
      this.due = TEND;
      this.tend(t, x, y);
    }
    for (const piece of this.pieces)
      for (let k = piece.folk.length - 1; k >= 0; k--) {
        const w = piece.folk[k];
        if (w.cross) this.over(w, dt, k);
        else if (w.link) this.wait(w, dt, t);
        else this.walk(w, dt);
        w.yaw += wrap(w.aim - w.yaw) * Math.min(1, dt * 5);
      }
  }
  walk(w, dt) {
    w.v += (w.pace * (this.wet ? 1.12 : 1) - w.v) * Math.min(1, dt * 2.5);
    w.i += (w.dir * w.v * dt) / STEP;
    const want = this.way(w, w.i + w.dir * 1.3);
    w.off += Math.max(-SIDE * dt, Math.min(SIDE * dt, want - w.off));
    const end = w.dir > 0 ? w.strip[1] : w.strip[0];
    if ((end - w.i) * w.dir > 0) return this.stand(w);
    w.i = end;
    this.stand(w);
    this.choose(w);
  }
  /** at the end of the pavement: on to the next one, over the road, or back */
  choose(w) {
    const end = this.ends.find((e) => e.piece === w.piece && e.strip === w.strip && e.out === w.dir);
    const links = this.links(end);
    const on = links.find((l) => l.far < 3);
    const r = this.random();
    const link = on || (r < 0.12 ? null : links[Math.floor(this.random() * links.length)]);
    if (!link) return void (w.dir = -w.dir);
    w.link = link;
    w.waits = 0;
  }
  links(end) {
    if (end.version === this.version) return end.links;
    end.version = this.version;
    end.links = [];
    for (const to of this.ends) {
      const far = Math.hypot(to.x - end.x, to.y - end.y);
      if (to === end || far > REACH || (to.strip === end.strip && to.piece === end.piece)) continue;
      const lights = lightsOn(this.index, end, to);
      if (lights) end.links.push({ to, far, lights });
    }
    return end.links;
  }
  wait(w, dt, t) {
    const { link } = w;
    const { to } = link;
    w.waits += dt;
    if (!this.pieces.has(to.piece) || w.waits > PATIENCE) {
      w.link = null;
      w.dir = -w.dir;
      return;
    }
    const speed = w.pace * (link.lights.length ? 1.2 : 1);
    if (link.lights.length) w.aim = Math.atan2(to.y - w.y, to.x - w.x);
    if (link.lights.length && !mayCross(link.lights, t, (link.far + 2) / speed)) {
      w.v = 0;
      return;
    }
    const { piece, i, out } = to;
    const off = piece.lo[i] + (piece.hi[i] - piece.lo[i]) * w.lane;
    const p = piece.at(i, off, P);
    w.cross = { lights: link.lights, to, off, x0: w.x, y0: w.y, z0: w.z, x1: p.x, y1: p.y, z1: p.z, u: 0, far: Math.hypot(p.x - w.x, p.y - w.y) || 0.01, dir: -out };
    w.v = speed;
    w.link = null;
  }
  over(w, dt, k) {
    const c = w.cross;
    c.u = Math.min(1, c.u + (w.v * dt) / c.far);
    w.x = c.x0 + (c.x1 - c.x0) * c.u;
    w.y = c.y0 + (c.y1 - c.y0) * c.u;
    // down from the kerb and up again
    w.z = c.z0 + (c.z1 - c.z0) * c.u - (c.lights.length && c.u > 0.06 && c.u < 0.94 ? 0.08 : 0);
    if (c.far > 0.5) w.aim = Math.atan2(c.y1 - c.y0, c.x1 - c.x0);
    if (c.u < 1) return;
    const { piece, strip, i } = c.to;
    w.cross = null;
    w.piece.folk.splice(k, 1);
    if (!this.pieces.has(piece)) return void this.count--;
    piece.folk.push(Object.assign(w, { piece, strip, i, off: c.off, dir: c.dir }));
    this.stand(w);
  }
}
