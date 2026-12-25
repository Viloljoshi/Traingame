// Trains left standing in the yards. They never move, so their places are worked out once; the running trains' models draw them.
import * as THREE from 'three';
import { formation } from '../trains.js';
import { steady, unitOf } from '../rolling/service.js';
import { standing } from './layout.js';

const VIEW = 1000;
const MOVE = 10; // metres the camera goes before the list of what is near is made afresh
const DARK = [0, 0, 0, 0.62]; // lamps off, pantograph down, some wear: see `state` in trains.js

export class Stabled {
  /** @param {object[]} list tracks @param {import('../trains.js').Trains} trains @param {[string, object][]} kinds the rakes in use on this line: [id, rake] */
  constructor(list, trains, kinds) {
    this.trains = trains;
    this.all = [];
    const emus = kinds.filter(([id, r]) => r.kind !== 'loco' && id !== 'vande');
    const coaches = kinds.filter(([, r]) => r.kind === 'loco');
    for (const t of list) {
      const pick = t.stand && { emu: emus, coaches }[t.holds];
      if (pick?.length) this.rake(t, pick[steady(t.id) % pick.length]);
    }
  }
  rake(t, [id, r]) {
    const cars = standing(t, r.carLen);
    const form = formation(id, r, cars.length);
    const unit = unitOf({ rakeId: id, id: t.id });
    cars.forEach((c, i) => this.all.push({ id, r, part: form[i], m: matrix(c, i < cars.length / 2), state: DARK, unit }));
  }
  /** hands the vehicles near the camera to the trains, which draw them */
  update(x, y) {
    if (this.at && Math.hypot(this.at[0] - x, this.at[1] - y) < MOVE) return;
    this.at = [x, y];
    this.trains.still = this.all.filter(({ m }) => Math.hypot(m.elements[12] - x, -m.elements[14] - y) < VIEW);
  }
}
function matrix(c, back) {
  const f = back ? -1 : 1; // the front half of a rake faces one way, the back half the other
  const X = new THREE.Vector3(c.dx * f, c.dz * f, -c.dy * f).normalize();
  const Z = new THREE.Vector3().crossVectors(X, new THREE.Vector3(0, 1, 0)).normalize();
  const Y = new THREE.Vector3().crossVectors(Z, X);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(c.x, c.z, -c.y);
}
