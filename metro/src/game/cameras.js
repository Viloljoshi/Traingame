// Where the camera is: in the cab, among the passengers, around the train, on platforms, beside and under the line, free.
import * as THREE from 'three';
import { FOV, GROUPS, INSIDE, ORBIT } from './views.js';
import { Motion } from './motion.js';
import { carAt } from './place.js';
import { SEATS, doorSpots } from '../world/rake/index.js';

const { PI, sin, cos, min, max } = Math;
const AHEAD = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -PI / 2); // a camera looks along -z, a car along +x
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const FLOOR = 1.13;
const TUBE = 1.05; // metres a camera may stand beside the middle of a track in a tunnel
const HOUSE = { out: 17, low: 2.6, high: 18, over: 5, side: 5.6, eye: 3.1 }; // the box a station fills over its rails, and where a camera may stand on its platform
const START = {
  front: [2.6, 0.13, 26],
  back: [0.55, 0.14, 26],
  chase: [0, 0.13, 30],
  side: [1.35, 0.05, 30],
  drone: [0.5, 0.62, 150],
  other: [2.6, 0.15, 34],
  stop: [0.6, 0.42, 46],
}; // yaw, pitch, metres

/** @typedef {{cars: THREE.Object3D[], line: object, s: number, dir: 1|-1, rake: object, v: number, a: number}} Ridden a train the camera can follow */
export class Cameras {
  /** @param {THREE.PerspectiveCamera} cam, @param {{ground: (x: number, y: number) => number}} o */
  constructor(cam, { ground }) {
    Object.assign(this, {
      cam,
      ground,
      motion: new Motion(),
      view: 'cab',
      key: '1',
      yaw: 0,
      pitch: 0,
      dist: 26,
      spot: null,
      high: 3,
      keys: new Set(),
      zoom: 1,
      ease: new THREE.Vector3(),
    });
    this.free = { x: 0, y: 0, z: 0 };
  }
  get name() {
    const g = GROUPS.find((q) => q.key === this.key);
    return `${g.name}: ${g.views.find((v) => v[0] === this.view)[1]}`;
  }
  /** 'cab', 'saloon' or 'out' */
  get inside() {
    return this.view in INSIDE ? (['cab', 'desk', 'rear'].includes(this.view) ? 'cab' : 'saloon') : 'out';
  }
  press(key) {
    const g = GROUPS.find((q) => q.key === key);
    if (!g) return;
    const i = key === this.key ? g.views.findIndex((v) => v[0] === this.view) : -1;
    this.set(g.views[(i + 1) % g.views.length][0], key);
  }
  step() {
    const all = GROUPS.flatMap((g) => g.views.map((v) => [v[0], g.key]));
    const i = all.findIndex(([v]) => v === this.view);
    this.set(...all[(i + 1) % all.length]);
  }
  set(view, key = GROUPS.find((g) => g.views.some((v) => v[0] === view)).key) {
    Object.assign(this, { view, key, spot: null, zoom: 1 });
    [this.yaw, this.pitch, this.dist] = START[view] || [0, 0, 26];
    if (view === 'free') {
      const p = this.cam.position;
      this.free = { x: p.x, y: p.y, z: p.z };
      E.setFromQuaternion(this.cam.quaternion, 'YXZ');
      [this.yaw, this.pitch] = [E.y, E.x];
    }
    this.cut = true;
  }
  drag(dx, dy) {
    const k = 0.0042 * this.zoom;
    if (ORBIT.has(this.view) || this.view === 'chase') {
      this.yaw -= dx * k;
      this.pitch = max(-0.12, min(1.45, this.pitch + dy * k));
    } else {
      this.yaw += dx * k * 0.8;
      this.pitch = max(-1.3, min(1.3, this.pitch + dy * k * 0.8));
    }
  }
  wheel(d) {
    if (ORBIT.has(this.view) || this.view === 'chase') this.dist = max(7, min(600, this.dist * 1.0012 ** d));
    else this.zoom = max(0.3, min(1.25, this.zoom * 1.0008 ** d));
  }
  /** @param {number} dt, @param {{me: Ridden, other: Ridden|null, stations: object, eye: THREE.Vector3, stop: object|null, dir: number}} o */
  update(dt, o) {
    const t = (this.view === 'other' || this.view === 'otherfly') && o.other ? o.other : o.me;
    this.t = t;
    const f = this[`_${this.view}`] || (this.view in INSIDE ? this.ride : this.orbit);
    f.call(this, dt, o, t);
    const fov = FOV[this.view] * this.zoom;
    if (Math.abs(this.cam.fov - fov) > 0.01) {
      this.cam.fov = fov;
      this.cam.updateProjectionMatrix();
    }
    this.cam.updateMatrixWorld();
    this.cut = false;
  }
  /** a place in a car, looking along it, across it or back */
  ride(dt, o, t) {
    const n = t.cars.length;
    const i = Math.round(INSIDE[this.view] * (n - 1));
    const car = t.cars[i];
    const { p, yaw, pitch } = this.seat(t.rake, o.eye);
    const at = t.line.at(carAt(t, i), t.dir, 0, (this.o ??= {}));
    const m = this.motion.update({ v: t.v, a: t.a, curve: at.curve }, t.s * t.dir, dt);
    this.cam.position.set(p.x, p.y + m.z, p.z - m.y).applyMatrix4(car.matrixWorld);
    E.set(pitch - this.pitch + m.nod, yaw - this.yaw, m.roll, 'YXZ');
    this.cam.quaternion.copy(car.getWorldQuaternion(Q)).multiply(AHEAD).multiply(new THREE.Quaternion().setFromEuler(E));
  }
  seat(rake, eye) {
    const half = rake.width / 2;
    const door = doorSpots(rake);
    switch (this.view) {
      case 'cab':
        return { p: V.copy(eye), yaw: 0, pitch: -0.06 };
      case 'desk':
        return { p: V.set(eye.x + 0.12, eye.y - 0.02, eye.z), yaw: 0, pitch: -0.6 };
      case 'rear':
        // the last car faces forward like the others, its cab is behind
        return { p: V.set(-eye.x, eye.y, -eye.z), yaw: PI, pitch: -0.06 };
      case 'seat': {
        const s = SEATS(rake, false).find((q) => q.z < 0 && q.x > 0);
        return { p: V.set(s.x, FLOOR + 1.18, s.z + 0.12), yaw: PI / 2 + PI + 0.5, pitch: -0.02 };
      }
      case 'door':
        return { p: V.set(door[1], FLOOR + 1.6, half - 0.85), yaw: -PI / 2 + 0.35, pitch: -0.05 };
      default:
        return { p: V.set(door[1] - 1.5, FLOOR + 1.62, 0.12), yaw: 0, pitch: -0.05 };
    }
  }
  /** what an orbiting view turns around */
  centre(o, t) {
    if (this.view === 'stop' && o.stop) {
      const p = t.line.at(o.stop.s, 1, 0, {});
      return V.set(p.x, p.z + 1, -p.y);
    }
    const n = t.cars.length;
    const car = t.cars[{ front: 0, other: 0, back: n - 1 }[this.view] ?? n >> 1];
    return V.copy(car.position).setY(car.position.y + 2);
  }
  orbit(dt, o, t) {
    const lead = t.cars[0].rotation.y;
    const c = this.centre(o, t);
    if (this.view !== 'stop' && this.tunnel(t)) return this.tube(t);
    if (this.view === 'stop' && o.stop && t.line.kindAt(o.stop.s) === 'bore') return this._platform(dt, o, t);
    if (this.view === 'stop' && o.stop) return this.mouth(o.stop, t);
    const [a, b, d] = [lead - this.yaw + PI / 2, this.pitch, this.dist];
    this.cam.position.set(c.x + sin(a) * cos(b) * d, c.y + sin(b) * d, c.z + cos(a) * cos(b) * d);
    this.lift();
    this.house(t);
    this.cam.lookAt(c);
  }
  /** not in the walls or the roof of a station: then from its platform */
  house(t) {
    const q = this.cam.position;
    for (const stop of t.line.stops) {
      const p = t.line.at(stop.s, 1, 0, (this.o ??= {}));
      const [dx, dy, h] = [q.x - p.x, -q.z - p.y, q.y - p.z];
      const [along, side] = [dx * p.tx + dy * p.ty, dy * p.tx - dx * p.ty];
      if (Math.abs(along) > t.line.platform + HOUSE.over || Math.abs(side) > HOUSE.out || h < HOUSE.low || h > HOUSE.high) continue;
      const o = max(-HOUSE.side, min(HOUSE.side, side));
      const at = t.line.at(stop.s + along, 1, 0, this.o);
      q.set(at.x - at.ty * o, at.z + HOUSE.eye, -(at.y + at.tx * o));
      return;
    }
  }
  /** looking into a station from beyond the end of its roof; a turn of more than a quarter goes to the other end */
  mouth(stop, t) {
    const turn = Math.cos(this.yaw) < 0 ? -1 : 1;
    const end = t.dir * turn;
    const p = t.line.at(stop.s + end * (t.line.platform + this.dist * 0.5), end, 0, {});
    const aside = sin(this.yaw) * 9;
    this.cam.position.set(p.x + p.ty * aside, p.z + 3 + max(0, sin(this.pitch)) * 9, -(p.y - p.tx * aside));
    const c = t.line.at(stop.s + end * t.line.platform * 0.4, end, 0, {});
    this.cam.lookAt(V.set(c.x, c.z + 2, -c.y));
  }
  /** never under the street */
  lift() {
    const p = this.cam.position;
    p.y = max(p.y, this.ground(p.x, -p.z) + 1.4);
  }
  tunnel(t) {
    const nose = t.s + t.dir * (t.cars.length / 2) * t.rake.carL;
    return t.line.kindAt(t.s) === 'bore' || t.line.kindAt(nose) === 'bore';
  }
  /** in a tunnel there is room only on the line itself, before the train or behind it */
  tube(t) {
    const half = (t.cars.length / 2) * t.rake.carL;
    const back = this.view === 'back' || this.view === 'chase';
    const way = back ? -1 : 1;
    const d = t.s + t.dir * way * (half + max(6, min(60, this.dist * 0.6)));
    this.stand(t, d, TUBE * sin(this.yaw * 2 + 1), 2.3);
    const nose = t.cars[back ? t.cars.length - 1 : 0].position;
    this.cam.lookAt(V.copy(nose).setY(nose.y + 1.9));
  }
  /** puts the camera beside the train's own track: metres to the left, metres over the rail */
  stand(t, s, left, up) {
    const p = t.line.at(s, t.dir, t.line.crossing(-t.dir, s), (this.o ??= {}));
    this.cam.position.set(p.x - p.ty * left, p.z + up, -(p.y + p.tx * left));
    return p;
  }
  _chase(dt, o, t) {
    if (this.tunnel(t)) return this.tube(t);
    const last = t.cars.at(-1);
    const a = last.rotation.y - this.yaw;
    const d = this.dist;
    this.cam.position.set(last.position.x - cos(a) * d, last.position.y + 4 + sin(this.pitch) * d, last.position.z + sin(a) * d);
    this.lift();
    this.cam.lookAt(V.copy(t.cars[t.cars.length >> 1].position).setY(last.position.y + 3));
  }
  /** a camera left beside the line until the train has gone by */
  _track(dt, o, t) {
    const half = (t.cars.length / 2) * t.rake.carL;
    const past = this.spot === null ? 1e9 : (t.s - this.spot) * t.dir;
    if (this.spot === null || past > half + 90 || past < -half - 420) {
      const reach = half + 60 + t.v * 5;
      this.spot = max(40, min(t.line.length - 40, t.s + t.dir * reach));
      this.high = 1.6 + ((this.spot * 0.37) % 1) * 4;
    }
    const bore = t.line.kindAt(this.spot) === 'bore';
    if (bore) this.stand(t, this.spot, 1.72, 2.95);
    else this.stand(t, this.spot, 6.5 + this.dist * 0.05, this.high);
    const near = max(-half, min(half, (this.spot - t.s) * t.dir));
    const i = max(0, min(t.cars.length - 1, Math.round((t.cars.length - 1) / 2 - near / t.rake.carL)));
    this.look(t.cars[i].position, 1.8);
  }
  _otherfly(dt, o, t) {
    this._track(dt, o, t);
  }
  look(p, up) {
    this.cam.lookAt(V.set(p.x, p.y + up, p.z));
    this.cam.rotateY(-this.yaw);
    this.cam.rotateX(-this.pitch);
  }
  /** from the road below the viaduct */
  _street(dt, o, t) {
    const half = (t.cars.length / 2) * t.rake.carL;
    if (this.spot === null || (t.s - this.spot) * t.dir > half + 60 || (t.s - this.spot) * t.dir < -half - 500)
      this.spot = max(40, min(t.line.length - 40, t.s + t.dir * (half + 50 + t.v * 5)));
    if (t.line.kindAt(this.spot) === 'bore') return this._platform(dt, o, t); // no street down there: the station instead
    if (t.line.kindAt(this.spot) !== 'via') return this._track(dt, o, t);
    this.stand(t, this.spot, 15, 0);
    const p = this.cam.position;
    p.y = this.ground(p.x, -p.z) + 3.6; // over the roofs of the cars, as from the steps of a footbridge
    const near = max(-half, min(half, (this.spot - t.s) * t.dir));
    this.look(t.cars[max(0, min(t.cars.length - 1, Math.round((t.cars.length - 1) / 2 - near / t.rake.carL)))].position, 1);
  }
  _platform(dt, o, t) {
    const stop = o.stop;
    if (!stop) return this._track(dt, o, t);
    const place = o.stations.platforms(stop, t.dir);
    const bore = t.line.kindAt(stop.s) === 'bore';
    const back = bore ? -2.6 : 2.6; // metres from the edge onto the platform
    const p = t.line.at(stop.s + t.dir * t.line.platform * 0.45, t.dir, 0, (this.o ??= {}));
    const left = place.edge + back;
    this.cam.position.set(p.x - p.ty * left, place.z + 1.62, -(p.y + p.tx * left));
    const ways = (stop.s - t.s) * t.dir;
    const aim = t.line.at(stop.s - t.dir * (ways > 220 || ways < -20 ? t.line.platform * 0.7 : min(ways * 0.8 + 6, t.line.platform)), t.dir, 1, {});
    this.look({ x: aim.x, y: aim.z, z: -aim.y }, 1.9);
  }
  _bogie(dt, o, t) {
    this.beside(t, 1, 0.335, -2.1, 0.55, [0.335, 0, 0.5]);
  }
  _coupler(dt, o, t) {
    this.beside(t, 0, -0.62, -2.6, 2.1, [-0.5, 0, 1.6]);
  }
  _panto(dt, o, t) {
    this.beside(t, 1, -0.62, 0.7, 5.0, [0.1, 0, 4.4]);
  }
  /** fixed to car i: shares of its length along it, metres right and up, and the point looked at in the same way */
  beside(t, i, along, right, up, [x, z, y]) {
    const car = t.cars[i];
    const L = t.rake.carL;
    this.cam.position.set(along * L, up, right).applyMatrix4(car.matrixWorld);
    this.look(
      V.set(x * L, y, z)
        .applyMatrix4(car.matrixWorld)
        .clone(),
      0,
    );
  }
  _top(dt, o, t) {
    if (this.tunnel(t)) return this.tube(t);
    const c = t.cars[t.cars.length >> 1];
    this.cam.position.set(c.position.x, c.position.y + this.dist * 5, c.position.z);
    this.cam.up.set(cos(c.rotation.y), 0, -sin(c.rotation.y));
    this.cam.lookAt(c.position);
    this.cam.up.set(0, 1, 0);
  }
  _free(dt) {
    const k = this.keys;
    const v = dt * (k.has('shift') ? 160 : 28);
    const [f, r] = [(k.has('arrowup') ? 1 : 0) - (k.has('arrowdown') ? 1 : 0), (k.has('arrowright') ? 1 : 0) - (k.has('arrowleft') ? 1 : 0)];
    E.set(this.pitch, this.yaw, 0, 'YXZ');
    this.cam.quaternion.setFromEuler(E);
    V.set(r * v, 0, -f * v).applyQuaternion(this.cam.quaternion);
    this.free.x += V.x;
    this.free.y += V.y + ((k.has('pageup') ? 1 : 0) - (k.has('pagedown') ? 1 : 0)) * v;
    this.free.z += V.z;
    this.cam.position.set(this.free.x, this.free.y, this.free.z);
  }
}
