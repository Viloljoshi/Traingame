// Passengers: queues at the platform doors, people getting off and on while the doors are open, those on their way to the stairs, and those inside the trains.
import { People, sizeOf } from '../kit/people.js';
import { newPose } from '../kit/people/anatomy.js';
import { ride, sit, stand, strideAt, walk } from '../kit/people/poses.js';
import { someone } from '../kit/people/wardrobe.js';
import { SEATS, STAND, doorSpots } from './rake/index.js';

const NEAR = 330; // metres within which platforms have people
const TRAIN = 130; // and trains
const PACE = 1.25; // m/s
const HURRY = 1.9;
const INSIDE = 1.5; // metres behind the platform edge line at which somebody has got on
const SHOWN = 0.42; // people who get on that stand on the platform at once, against all of a train
const DOOR_STEP = 0.62; // seconds between two people through one half of a door
const pose = newPose();
const hash = (a, b) => {
  const h = Math.imul((a + 1) * 374761393, 1) ^ Math.imul((b + 7) * 668265263, 1);
  return ((Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) % 65536) / 65536;
};
const far = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** the people on the platform of one direction at one stop */
class Queue {
  constructor(stop, dir, place) {
    Object.assign(this, { stop, dir, place, folk: [], fill: 0, due: 0, open: null });
    this.spots = place.spots.map((s, i) => ({ ...s, i, taken: null }));
    // those close to the stairs fill up first, the front rank before the others
    this.order = [...this.spots].sort((a, b) => a.rank - b.rank || this.exitOf(a).d - this.exitOf(b).d);
    this.doors = Math.max(...this.spots.map((s) => s.door)) + 1;
    this.next = new Float32Array(this.doors * 2);
  }
  exitOf(p) {
    let best = null;
    for (const e of this.place.exits) {
      const d = far(e, p);
      if (!best || d < best.d) best = { e, d };
    }
    return best || { e: null, d: 0 };
  }
  free() {
    const n = this.order.length;
    // mostly the best places left, now and then another one
    for (let k = 0; k < 12; k++) {
      const s = this.order[Math.floor(Math.random() ** 2.1 * n)];
      if (!s.taken) return s;
    }
    return this.order.find((s) => !s.taken) || null;
  }
  /** @param {boolean} now already standing there, not coming down the stairs */
  add(now) {
    const s = this.free();
    if (!s) return;
    const who = someone(Math.random());
    const p = {
      who,
      spot: s,
      m: 'wait',
      x: s.x,
      y: s.y,
      z: s.z,
      yaw: s.yaw + (Math.random() - 0.5) * 0.7,
      face: 0,
      phase: Math.random() * 3,
      v: 0,
      pace: PACE * (0.85 + Math.random() * 0.35),
    };
    p.face = p.yaw;
    s.taken = p;
    this.folk.push(p);
    const { e } = this.exitOf(s);
    if (now || !e) return;
    Object.assign(p, { m: 'come', x: e.x + (Math.random() - 0.5) * 1.6, y: e.y + (Math.random() - 0.5) * 1.6 });
    p.way = [{ ...s }];
  }
  get waiting() {
    return this.folk.reduce((n, p) => n + (p.m === 'wait' || p.m === 'come'), 0);
  }
  /** middle of a door on the platform edge, and a point inside the car behind it */
  door(k) {
    const pair = this.spots.filter((s) => s.door === k && s.rank === 0);
    const mid = { x: (pair[0].x + pair[1].x) / 2, y: (pair[0].y + pair[1].y) / 2, z: pair[0].z };
    const a = pair[0].yaw;
    const at = (d) => ({ x: mid.x + Math.cos(a) * d, y: mid.y + Math.sin(a) * d, z: mid.z });
    return { out: at(-1.6), edge: at(0.7), in: at(0.95 + INSIDE), yaw: a };
  }
  /** a train opens its doors here. @param {number} off people who get out */
  arrive(train, off) {
    this.open = { train, off: Math.min(off, this.doors * 9), t: 0 };
    this.next.fill(0);
  }
  leave() {
    this.open = null;
    // whoever has not yet stepped in goes back to a place in the queue
    for (const p of this.folk) if (p.m === 'board' && p.way.length > 1) this.back(p);
  }
  back(p) {
    const s = this.free();
    if (!s) return this.away(p);
    s.taken = p;
    Object.assign(p, { m: 'come', spot: s, way: [{ ...s }] });
  }
  away(p) {
    const { e } = this.exitOf(p);
    if (p.spot) p.spot.taken = null;
    p.spot = null;
    p.m = 'go';
    p.way = e ? [{ x: e.x + (Math.random() - 0.5) * 1.8, y: e.y + (Math.random() - 0.5) * 1.8, z: e.z }, e.to] : [];
  }
  /** people cross the threshold: first those who get off, then those who get on */
  serve(dt) {
    const o = this.open;
    o.t += dt;
    if (o.t < 1.4) return;
    for (let i = 0; i < this.next.length; i++) {
      this.next[i] -= dt;
      if (this.next[i] > 0) continue;
      this.next[i] = DOOR_STEP * (0.8 + Math.random() * 0.6);
      const k = i >> 1;
      if (o.off > 0) {
        o.off--;
        this.alight(k, i & 1 ? 0.25 : -0.25);
      } else this.board(k);
    }
  }
  alight(k, e) {
    const d = this.door(k);
    const [c, s] = [Math.cos(d.yaw), Math.sin(d.yaw)];
    const at = (p) => ({ x: p.x - s * e, y: p.y + c * e, z: p.z });
    const p = {
      who: someone(Math.random()),
      ...at(d.in),
      yaw: d.yaw + Math.PI,
      face: 0,
      phase: Math.random() * 3,
      v: 1,
      pace: PACE * (0.95 + Math.random() * 0.4),
      spot: null,
    };
    this.away(p);
    p.way.unshift(at(d.edge), at(d.out));
    this.folk.push(p);
  }
  board(k) {
    let best = null;
    for (const s of this.spots) if (s.door === k && s.taken?.m === 'wait' && (!best || s.rank < best.rank)) best = s;
    if (!best) return;
    const p = best.taken;
    best.taken = null;
    const d = this.door(k);
    Object.assign(p, { m: 'board', spot: null, way: [d.edge, d.in] });
  }
  step(dt, want, seen) {
    if (this.open) this.serve(dt);
    else {
      this.due -= dt;
      const lack = want - this.waiting;
      if (!seen) for (let i = 0; i < lack; i++) this.add(true);
      else if (lack > 0 && this.due < 0) {
        this.add(false);
        this.due = 0.5 + Math.random() * 1.3;
      }
    }
    for (const p of this.folk) this.move(p, dt);
    if (this.folk.some((p) => p.gone)) this.folk = this.folk.filter((p) => !p.gone);
  }
  move(p, dt) {
    if (p.m === 'wait') {
      p.v = 0;
      p.yaw = swing(p.yaw, p.face, dt * 2);
      return;
    }
    const to = p.way[0];
    if (!to) {
      p.gone = p.m !== 'come';
      if (p.m === 'come') Object.assign(p, { m: 'wait', face: p.spot.yaw + (hash(p.who, 3) - 0.5) * 0.7, z: p.spot.z });
      return;
    }
    const pace = p.m === 'board' && this.open?.t > 14 ? HURRY : p.pace;
    const d = far(p, to);
    const climb = Math.abs(to.z - p.z) > 1;
    p.v = climb ? 0.75 : pace;
    const k = Math.min(1, (p.v * dt) / Math.max(d, 0.01));
    if (d > 0.05) p.yaw = swing(p.yaw, Math.atan2(to.y - p.y, to.x - p.x), dt * 7);
    p.x += (to.x - p.x) * k;
    p.y += (to.y - p.y) * k;
    p.z += (to.z - p.z) * k;
    p.phase += (p.v * dt) / (strideAt(Math.max(0.6, p.v)) * sizeOf(p.who));
    if (k >= 1) p.way.shift();
  }
}
const swing = (a, b, most) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + Math.max(-most, Math.min(most, d));
};
/** places of a car in the order in which they fill: seats, doors, aisle; the order differs from car to car */
const memo = new Map();
function placesOf(rake, cab, car) {
  const key = `${rake.id}${cab}${car % 5}`;
  if (!memo.has(key)) {
    const seats = SEATS(rake, cab).map((p, i) => ({ ...p, sit: true, k: hash(i, car % 5) * 0.55 }));
    const half = doorSpots(rake).at(-1);
    const stood = STAND(rake).filter((p) => !cab || p.x < half + 0.6); // prettier-ignore
    const on = stood.map((p, i) => ({ ...p, yaw: hash(i, car + 40) * 6.28, k: 0.28 + hash(i, car + 90) * 0.72 }));
    memo.set(key, [...seats, ...on].sort((a, b) => a.k - b.k)); // prettier-ignore
  }
  return memo.get(key);
}
export class Crowd {
  /** @param {THREE.Scene} scene, @param {number} share of the full number for slower computers */
  constructor(scene, share = 1) {
    this.people = new People(scene, share);
    this.share = share;
    this.queues = new Map();
    this.t = 0;
  }
  dispose() {
    this.people.dispose();
  }
  /** the queue of a direction at a stop, made when it is first needed */
  queue(stop, dir, stations) {
    const key = `${stop.id}:${dir}`;
    if (!this.queues.has(key)) {
      const place = stations.platforms(stop, dir);
      if (!place?.spots.length) return null;
      this.queues.set(key, new Queue(stop, dir, place));
    }
    return this.queues.get(key);
  }
  /**
   * @param {number} dt, @param {{x: number, y: number, z: number, look: object, inside: boolean,
   *   sets: {line: object, stations: object, waiting: (stop: object, dir: number) => number, calls: Map<string, {open: number, off: number, train: object}>}[],
   *   trains: {view: object, rake: object, load: number, id: number}[]}} o
   *   sets: the lines near the camera; waiting: people who will get on the next train; calls: trains standing at `stopId:dir`;
   *   trains: those drawn near the camera, view.cars being their car objects
   */
  update(dt, { x, y, z, look, sets, trains }) {
    this.t += dt;
    this.eye = { x, y };
    this.people.begin(x, y, z, look);
    for (const set of sets) for (const stop of set.line.stops) this.platform(dt, set, stop, x, y);
    for (const t of trains) this.riders(t, x, y);
    this.people.end();
  }
  platform(dt, { line, stations, waiting, calls }, stop, x, y) {
    const p = line.at(stop.s, 1, 0, (this.o ??= {}));
    const d = Math.hypot(p.x - x, p.y - y) - line.platform;
    for (const dir of [1, -1]) {
      const key = `${stop.id}:${dir}`;
      if (d > NEAR) {
        this.queues.delete(key);
        continue;
      }
      const q = this.queue(stop, dir, stations);
      if (!q) continue;
      const call = calls.get(key);
      if (call?.open > 0.3 && !q.open && !call.shut) q.arrive(call.train, Math.round(call.off * this.share));
      if (q.open && (!call || call.shut)) q.leave();
      const want = Math.round(Math.min(q.spots.length * 0.92, waiting(stop, dir) * SHOWN) * this.share);
      const seen = q.known && d < 170;
      q.known = true;
      q.step(Math.min(dt, 0.1), want, seen);
      for (const f of q.folk) this.draw(f);
    }
  }
  /** nobody stands where the camera is */
  close(x, y) {
    return (x - this.eye.x) ** 2 + (y - this.eye.y) ** 2 < 0.42;
  }
  draw(p) {
    const level = this.people.sees(p.x, p.y);
    if (level < 0 || this.close(p.x, p.y)) return;
    if (p.m === 'wait') stand(pose, p.who, this.t);
    else walk(pose, p.who, p.phase, Math.max(0.6, p.v), this.t);
    this.people.put(level, p.x, p.y, p.z, p.yaw, p.who, pose);
  }
  riders({ view, rake, load, id }, x, y) {
    view.cars.forEach((c, i) => {
      const [cx, cy] = [c.position.x, -c.position.z];
      if (Math.hypot(cx - x, cy - y) > TRAIN) return;
      const cab = i === 0 || i === view.cars.length - 1;
      const places = placesOf(rake, cab, i);
      const back = i > (view.cars.length - 1) / 2 && cab; // the list has its cab in front
      // the cars in the middle, close to the stairs, are the fullest
      const full = Math.min(1, load * (0.86 + 0.28 * hash(i, id % 7)));
      const n = Math.min(places.length, Math.round(places.length * Math.min(1, full * 1.12 + (load > 0.02 ? 0.03 : 0))));
      const e = c.matrixWorld.elements;
      const turn = Math.atan2(-e[2], e[0]);
      for (let k = 0; k < n; k++) {
        const s = places[k];
        const [px, pz] = back ? [-s.x, -s.z] : [s.x, s.z];
        const wx = e[0] * px + e[8] * pz + e[12];
        const wy = -(e[2] * px + e[10] * pz + e[14]);
        const level = this.people.sees(wx, wy);
        if (level < 0 || this.close(wx, wy)) continue;
        const who = someone(hash(k + i * 131, id));
        if (s.sit) sit(pose, who, this.t);
        else ride(pose, who, this.t);
        this.people.put(level, wx, wy, e[13] + rake.floor, turn + s.yaw + (back ? Math.PI : 0), who, pose, 1);
      }
    });
  }
}
