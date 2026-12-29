// Every train on the railway near the camera, drawn with instancing at three levels of detail.
import * as THREE from 'three';
import { Boards } from './boards.js';
import { buildLoco, halfW } from './cargeo.js';
import { U } from './env.js';
import { STYLE } from './livery.js';
import { vehicles } from './people/beside.js';
import { Riders } from './riders.js';
import { Kind, ORIGIN } from './rolling/kind.js';
import { Glows } from './rolling/glows.js';
import { headLevel, unitOf, wireAt } from './rolling/service.js';
import { PAN_BASE } from './rolling/materials.js';

const FAR = 1700;
const BOARDS2 = 180 ** 2; // how far the destination boards and the riders are drawn, squared
const RIDERS2 = 220 ** 2;
const LOCO = 21; // length over the buffers

/** formation: which body each position in the rake uses */
export function formation(id, r, n) {
  if (r.kind === 'loco') return Array(n).fill('trailer');
  const half = r.ac && id !== 'vande';
  return Array.from({ length: n }, (_, i) =>
    i === 0 || i === n - 1
      ? 'cab'
      : half
        ? [1, 4, 7, 10].includes(i)
          ? 'motor'
          : 'trailer'
        : i % 3 === 1
          ? 'motor'
          : i % 6 === 2
            ? 'first'
            : i % 6 === 3
              ? 'ladies'
              : 'trailer',
  );
}
const A = {},
  B = {},
  C = {},
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3();
/** matrix of car k (0 = leading) and its map-space frame */
export function carFrame(t, off, len, flip, out = {}) {
  const b = len / 2 - 3.1,
    f = t.path.at(Math.max(0, t.p - off + b), A),
    fx = f.x,
    fy = f.y,
    fz = f.z,
    fr = f.roll || 0,
    r = t.path.at(Math.max(0, t.p - off - b), B);
  let dx = fx - r.x,
    dy = fy - r.y,
    dz = fz - r.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  dx /= l;
  dy /= l;
  dz /= l;
  out.x = (fx + r.x) / 2;
  out.y = (fy + r.y) / 2;
  out.z = (fz + r.z) / 2;
  out.dx = dx;
  out.dy = dy;
  out.dz = dz;
  let roll = (fr + (r.roll || 0)) / 2;
  const sw = t.sway || 0;
  roll += sw * Math.sin(off * 0.7 + (t.p || 0) * 0.11);
  const w = t.wreck;
  if (w) {
    const k = w.f(off);
    out.x += -dy * k.side;
    out.y += dx * k.side;
    roll += k.roll;
    const c = Math.cos(k.yaw),
      s = Math.sin(k.yaw);
    [out.dx, out.dy] = [dx * c - dy * s, dx * s + dy * c];
    out.x += dx * k.push;
    out.y += dy * k.push;
    out.z += k.lift;
  }
  X.set(out.dx, out.dz, -out.dy).normalize();
  Y.set(0, 1, 0);
  Z.crossVectors(X, Y).normalize();
  Y.crossVectors(Z, X);
  const c = Math.cos(roll),
    s = Math.sin(roll),
    yx = Y.x * c - Z.x * s,
    yy = Y.y * c - Z.y * s,
    yz = Y.z * c - Z.z * s,
    zx = Z.x * c + Y.x * s,
    zy = Z.y * c + Y.y * s,
    zz = Z.z * c + Y.z * s,
    f2 = flip ? -1 : 1;
  out.m = (out.m || new THREE.Matrix4()).set(X.x * f2, yx, zx * f2, out.x, X.y * f2, yy, zy * f2, out.z, X.z * f2, yz, zz * f2, -out.y, 0, 0, 0, 1);
  return out;
}
/** what a car is doing, for the shader: headlight (or pantograph), marker (+) or tail (-) lamps, flasher, wear */
const state = [0, 0, 0, 0];

/** Central and Harbour rakes are painted alike, Western ones have a paint of their own */
const paint = (sys) => (sys === 'WR' ? 'WR' : 'CR');

export class Trains {
  constructor(scene, sys, people, stations) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.kinds = new Map();
    this.locos = new Map();
    this.sys = sys;
    this.riders = new Riders(people);
    this.boards = new Boards(this.group, stations);
    this.glows = new Glows(scene);
    this.still = []; // vehicles standing in the yards near the camera, see yards/stabled.js
  }
  kind(id, r, part, sys = this.sys) {
    const k = `${id}|${part}|${paint(sys)}`;
    let q = this.kinds.get(k);
    if (!q) this.kinds.set(k, (q = new Kind(this.group, r, id, part, sys)));
    return q;
  }
  /** build every rake that will be met, [id, rake, railway], before the run starts rather than when it first comes into view */
  async warm(list) {
    for (const [id, r, sys] of list) {
      if (r.kind === 'loco') this.loco(r, id);
      for (const part of new Set(formation(id, r, 12))) {
        this.kind(id, r, part, sys);
        await new Promise((done) => setTimeout(done, 0));
      }
    }
  }
  loco(r, id) {
    let q = this.locos.get(id);
    if (!q) this.locos.set(id, (q = new Kind(this.group, r, id, 'loco', this.sys, (fine) => buildLoco(r, id, { fine }))));
    return q;
  }
  update(trains, cam, look, player, view, H) {
    this.group.position.copy(ORIGIN.set(Math.round(cam.x), Math.round(cam.y), Math.round(cam.z))); // places are told from near the camera, or they shake far out on the line
    for (const k of this.kinds.values()) k.begin();
    for (const k of this.locos.values()) k.begin();
    this.boards.begin();
    this.glows.begin(cam, U.uNight.value, H);
    this.cx = cam.x;
    this.cy = -cam.z;
    this.look = look;
    this.riders.others = vehicles(trains, this.still, this.cx, this.cy);
    for (const t of trains) this.train(t, t === player ? view : -1);
    for (const c of this.still) this.parked(c);
    this.boards.end();
    this.glows.end();
    for (const k of this.kinds.values()) k.end();
    for (const k of this.locos.values()) k.end();
  }
  /** squared distance of a car, or -1 if it cannot be seen */
  seen(f) {
    const dx = f.x - this.cx;
    const dy = f.y - this.cy;
    const d2 = dx * dx + dy * dy;
    if (d2 > FAR * FAR || (d2 > 14400 && dx * this.look.x - dy * this.look.z < -40)) return -1;
    return d2;
  }
  /** a vehicle standing in a yard */
  parked(c) {
    const d2 = this.seen({ x: c.m.elements[12], y: -c.m.elements[14] });
    if (d2 >= 0) this.kind(c.id, c.r, c.part).put(c.m, d2, c.state, c.unit);
  }
  /** draws one train; `skip` is the car the camera replaces with the motorman's cab */
  train(t, skip) {
    const r = t.rake;
    const L = r.carLen;
    const head = t.path.at(t.p, C);
    if (Math.abs(head.x - this.cx) > FAR + t.len || Math.abs(head.y - this.cy) > FAR + t.len) return;
    const lead = r.kind === 'loco' ? LOCO : 0;
    t.form ||= formation(t.rakeId, r, t.cars);
    t.unit ||= unitOf(t);
    const st = STYLE[t.rakeId];
    const lights = headLevel(t);
    const flash = t.flasher ? (U.uTime.value * 1.4) % 1 < 0.5 : false;
    if (lead) this.engine(t, r, lights, flash);
    const frames = (t.frames ||= Array.from({ length: t.cars }, () => ({})));
    for (let i = 0; i < t.cars; i++) {
      const f = carFrame(t, lead + (i + 0.5) * L, L, i > (t.cars - 1) / 2, frames[i]);
      const d2 = (f.d2 = this.seen(f));
      const front = i === 0 && !lead;
      const rear = i === t.cars - 1;
      const part = t.form[i];
      if ((front || rear) && f.d2 >= 0) this.glows.train(f, front, st.face, L / 2, lights, flash && front);
      if (d2 < 0 || i === skip) continue;
      state[0] = front ? lights : 0;
      if (part === 'motor') state[0] = d2 < 160000 ? wireAt(t.path, t.p - lead - (i + 0.5) * L) - PAN_BASE : 5.6 - PAN_BASE;
      state[1] = front ? 1 : rear ? -1 : 0;
      state[2] = front && flash ? 1 : 0;
      state[3] = (st.wear ?? 0.5) * (0.88 + 0.24 * (((t.unit * 7 + i * 13) % 17) / 17));
      const K = this.kind(t.rakeId, r, part, t.sys);
      K.put(f.m, d2, state, r.kind === 'loco' && t.unit !== undefined ? t.unit + i : t.unit);
      if (r.kind !== 'emu' || t.rakeId === 'vande') continue;
      if (part === 'cab' && d2 < BOARDS2) this.boards.put(f.m, t.rakeId, K.H, r.width, halfW, t.trip);
      if (d2 < RIDERS2) this.riders.draw(t, i, f, d2, K.layout);
    }
  }
  engine(t, r, lights, flash) {
    const f = carFrame(t, LOCO / 2, LOCO, false, (t.lf ||= {}));
    const d2 = this.seen(f);
    if (d2 < 0) return;
    state[0] = lights;
    state[1] = 1;
    state[2] = flash ? 1 : 0;
    state[3] = 0.6;
    this.loco(r, t.rakeId).put(f.m, d2, state, t.unit);
    this.glows.train(f, true, 'wap', 10, lights, flash);
  }
}
export { STYLE };
