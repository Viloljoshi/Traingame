// The trains of the metro. See metro/DESIGN.md for the frame of a car and what the train is told every frame.
import * as THREE from 'three';
import { WHEEL_R, doorSpots, SEATS, STAND } from './layout.js';
import { kitOf, kits } from './cars.js';
import { Signs } from './signs.js';
import { marksMaterial } from './materials.js';
import { PAN_RISE, panBase } from './roof.js';

export { doorSpots, SEATS, STAND };

/** contact wire above the rail where the caller does not say */
const WIRE = 4.95;
const SPREAD = 2e-3; // smallest change of a door, lamp or light worth sending to the graphics card
const clamp = (x) => Math.min(1, Math.max(0, x || 0));

/** the same corners as `g`, with the numbers of one car beside them: this way all cars of a rake share both corners and materials */
function shellOf(g, run) {
  const s = new THREE.InstancedBufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) s.setAttribute(k, a);
  s.setIndex(g.index);
  s.setAttribute('runA', run.a);
  s.setAttribute('runB', run.b);
  s.instanceCount = 1;
  s.boundingSphere = g.boundingSphere;
  return s;
}
/** only the outside throws a shadow: seats and handles would cost much and show nothing */
function castFrom(mesh, g, depth) {
  mesh.castShadow = true;
  mesh.customDepthMaterial = depth;
  mesh.onBeforeShadow = () => mesh.geometry.setDrawRange(0, g.userData.outside);
  mesh.onAfterShadow = () => mesh.geometry.setDrawRange(0, Infinity);
}
const ORDER = { body: 0, nose: 0, marks: 1, glass: 2, noseGlass: 3, glow: 5 };
const PART = { body: 'body', nose: 'nose', marks: 'marks', glass: 'glass', noseGlass: 'nose', glow: 'lamps' };

class Car {
  /** @param {'cab'|'mid'|'pan'} kind @param {boolean} turned a cab car at the back, its cab to the rear */
  constructor(kit, kind, turned, far, marks) {
    Object.assign(this, { kind, turned });
    this.run = {
      a: new THREE.InstancedBufferAttribute(new Float32Array(4), 4),
      b: new THREE.InstancedBufferAttribute(new Float32Array([0, 0, kind === 'cab' ? 1 : 0, 1]), 4),
    };
    for (const q of Object.values(this.run)) q.setUsage(THREE.DynamicDrawUsage);
    this.object = new THREE.Group();
    this.object.userData.part = 'car';
    const inner = new THREE.Group();
    if (turned) inner.rotation.y = Math.PI;
    inner.updateMatrix();
    inner.matrixAutoUpdate = false;
    this.object.add(inner);
    this.meshes = {};
    const m = kit.materials;
    const material = { body: m.body, nose: m.body, glass: m.glass, noseGlass: m.glass, marks, glow: m.glow };
    for (const [k, g] of Object.entries(kit.car(kind, far))) {
      const mesh = new THREE.Mesh(shellOf(g, this.run), material[k]);
      mesh.renderOrder = ORDER[k];
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = k !== 'glow';
      mesh.userData = { part: PART[k], shared: true };
      if (k === 'body' || k === 'nose') castFrom(mesh, g, m.depth);
      inner.add(mesh);
      this.meshes[k] = mesh;
    }
  }
  /** writes the numbers and marks them for sending only when one has really changed */
  write(attribute, ...values) {
    const now = attribute.array;
    if (!values.some((v, i) => v !== undefined && Math.abs(v - now[i]) > SPREAD)) return;
    values.forEach((v, i) => v !== undefined && (now[i] = v));
    attribute.needsUpdate = true;
  }
  update({ left, right, light, night, front, roll, pan }) {
    const lead = this.turned ? !front : front;
    const lamps = this.kind === 'cab' ? (lead ? 1 : -1) : 0;
    this.write(this.run.a, ...(this.turned ? [right, left] : [left, right]), lamps, light);
    this.write(this.run.b, this.turned ? -roll : roll, night, undefined, pan);
  }
}

/** trains put away, by rake and detail, ready for the next one that is needed: making one costs far more than keeping it */
const parked = new Map();

class Train {
  constructor(rake, detail) {
    Object.assign(this, { rake, key: `${rake.id}|${detail}`, roll: 0 });
    const kit = kitOf(rake);
    const far = detail === 'far';
    this.signs = far ? null : new Signs(rake.line, rake.paint.band);
    this.marks = far ? null : marksMaterial(kit.materials, this.signs.texture);
    const n = rake.cars;
    this.list = Array.from({ length: n }, (_, i) => {
      const kind = i === 0 || i === n - 1 ? 'cab' : i === 1 || i === n - 2 ? 'pan' : 'mid';
      return new Car(kit, kind, i > (n - 1) / 2, far, this.marks);
    });
    this.base = panBase(rake);
  }
  update({ dt = 0, v = 0, doors, night = 0, front = true, dest, next, lit = true, wire = WIRE }) {
    this.roll = (this.roll + (v * dt) / WHEEL_R) % (Math.PI * 2);
    const state = {
      left: clamp(doors?.left),
      right: clamp(doors?.right),
      light: lit === true ? 1 : clamp(lit),
      night: clamp(night),
      front,
      roll: this.roll,
      pan: (wire - this.base) / PAN_RISE,
    };
    for (const c of this.list) c.update(state);
    if (this.signs && (dest || next)) this.signs.set(dest, next);
  }
  /** hides or shows the nose of the leading car, for the driver's view */
  cab(hidden) {
    for (const k of ['nose', 'noseGlass', 'glow']) if (this.list[0].meshes[k]) this.list[0].meshes[k].visible = !hidden;
  }
}

/**
 * A train ready to be placed on the track, car by car.
 * @param {import('../../sim/rakes.js').Rake} rake
 * @param {{detail?: 'full'|'far'}} [o] 'far' has no inside, no signs and doors that stay shut
 * @returns {{cars: THREE.Object3D[], length: number, update: (state: object) => void, cab: (hidden: boolean) => void, dispose: () => void}}
 * `cars[0]` leads when `front` is true; `cab(true)` takes away the nose of `cars[0]` so a camera can sit in it.
 */
export function buildRake(rake, { detail = 'full' } = {}) {
  const waiting = parked.get(`${rake.id}|${detail}`);
  const train = waiting?.pop() ?? new Train(rake, detail);
  train.cab(false);
  train.update({});
  let gone = false;
  return {
    cars: train.list.map((c) => c.object),
    length: rake.cars * rake.carL,
    update: (state) => train.update(state),
    cab: (hidden) => train.cab(hidden),
    dispose() {
      if (gone) return;
      gone = true;
      for (const c of train.list) c.object.removeFromParent();
      if (!parked.has(train.key)) parked.set(train.key, []);
      parked.get(train.key).push(train);
    },
  };
}

/** frees everything the trains hold on the graphics card; no train may be on screen */
export function clearRakes() {
  for (const list of parked.values())
    for (const t of list) {
      t.signs?.dispose();
      t.marks?.dispose();
      for (const c of t.list) for (const m of Object.values(c.meshes)) m.geometry.dispose();
    }
  parked.clear();
  for (const k of [...kits.values()]) k.dispose();
}

/** what a rake costs: draw calls and triangles of each kind of car, for the preview page */
export function costOf(rake) {
  return Object.fromEntries(
    [false, true].map((far) => [
      far ? 'far' : 'full',
      Object.fromEntries(
        ['cab', 'mid', 'pan'].map((kind) => {
          const parts = Object.values(kitOf(rake).car(kind, far));
          return [kind, { draws: parts.length, triangles: parts.reduce((s, g) => s + g.index.count / 3, 0) }];
        }),
      ),
    ]),
  );
}
