// Draws the people of the street, on foot and standing, with umbrellas when it rains.
import * as THREE from 'three';
import { free } from '../../kit/mesher.js';
import { People, sizeOf } from '../../kit/people.js';
import { newPose } from '../../kit/people/anatomy.js';
import { hand, sit, stand, strideAt, walk } from '../../kit/people/poses.js';
import { Walkers } from './walkers.js';
import { HOURS, custom } from './numbers.js';
import { stayersOf } from './stayers.js';

const NIGHT = 0.35;
const CARRY = 0.66; // share of the people who have an umbrella with them
const GRIP = [0.2, -0.13, 1.2];
const CANOPY = ['#1b1c20', '#1b1c20', '#1b1c20', '#24304f', '#6d1f2a', '#7a7f86', '#2f6b4f', '#b03a5a', '#c79a2e'];
const pose = newPose();
const [M, Q, V, S, UP, C] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Color()];

function umbrella(room) {
  const [r, h, n] = [0.52, 0.2, 8];
  const [p, i] = [[0, 0.78, 0], []];
  for (const [k, z] of [[0.55, 0.72], [1, 0.58]]) for (let a = 0; a < n; a++) p.push(Math.cos((a / n) * 6.2832) * r * k, z, Math.sin((a / n) * 6.2832) * r * k); // prettier-ignore
  for (let a = 0; a < n; a++) {
    const b = (a + 1) % n;
    i.push(0, 1 + b, 1 + a, 1 + a, 1 + b, 1 + n + b, 1 + a, 1 + n + b, 1 + n + a);
  }
  // the stick
  const o = p.length / 3;
  for (const y of [-0.12, 0.76]) for (const [x, z] of [[0.012, 0], [-0.006, 0.01], [-0.006, -0.01]]) p.push(x, y, z); // prettier-ignore
  for (let a = 0; a < 3; a++) i.push(o + a, o + 3 + a, o + ((a + 1) % 3), o + ((a + 1) % 3), o + 3 + a, o + 3 + ((a + 1) % 3));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(i);
  g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), room);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, C.set('#fff'));
  return mesh;
}
export class Folk {
  /** @param {THREE.Object3D} parent, @param {{index: object, day: number, wet: boolean, most: number, share: number}} o share: of the numbers kit/people.js can draw */
  constructor(parent, { index, day, wet, most, share }) {
    Object.assign(this, { day, wet, standing: new Map(), busy: {} });
    this.walkers = new Walkers({ index, most });
    this.people = new People(parent, share);
    if (wet) parent.add((this.umbrellas = umbrella(Math.round(most * 0.8))));
    this.due = 0;
  }
  open(piece, near) {
    this.standing.set(piece, stayersOf(piece));
    this.walkers.open(piece, near);
  }
  close(piece) {
    this.standing.delete(piece);
    this.walkers.close(piece);
  }
  /** @param {number} dt, @param {number} t time of day, @param {number} x, y the camera, @param {{z: number, look: THREE.Vector3, night: number}} o */
  update(dt, t, x, y, { z, look, night }) {
    this.due -= dt;
    if (this.due < 0) {
      this.due = 2;
      for (const k in HOURS) this.busy[k] = custom(k, this.day, t, this.wet);
      this.walkers.settle(this.day, t, this.wet, x, y);
    }
    this.walkers.step(dt, t, x, y);
    this.held = 0;
    this.people.begin(x, y, z, look);
    for (const piece of this.walkers.pieces) for (const w of piece.folk) this.walker(w, dt, t);
    for (const list of this.standing.values()) for (const p of list) if (p.own < this.busy[p.trade]) this.stayer(p, t, night);
    this.people.end();
    this.finish();
  }
  walker(w, dt, t) {
    const level = this.people.sees(w.x, w.y);
    if (level < 0) return;
    if (w.v > 0.15) {
      w.phase += (w.v * dt) / (strideAt(Math.max(0.6, w.v)) * sizeOf(w.who));
      walk(pose, w.who, w.phase, w.v, t);
    } else stand(pose, w.who, t);
    if (this.wet && w.own < CARRY) this.shelter(w);
    this.people.put(level, w.x, w.y, w.z, w.yaw, w.who, pose);
  }
  stayer(p, t, night) {
    const level = this.people.sees(p.x, p.y);
    if (level < 0) return;
    if (p.sits) sit(pose, p.who, t);
    else stand(pose, p.who, t);
    if (this.wet && !p.dry) this.shelter(p);
    this.people.put(level, p.x, p.y, p.z, p.yaw, p.who, pose, night > NIGHT && p.trade !== 'chat' ? 1 : 0);
  }
  /** an umbrella in the right hand of whoever is posed now */
  shelter(w) {
    const { umbrellas } = this;
    if (this.held >= umbrellas.instanceMatrix.count) return;
    hand(pose, -1, ...GRIP);
    const s = sizeOf(w.who);
    const [c, n] = [Math.cos(w.yaw), Math.sin(w.yaw)];
    const [u, v] = [GRIP[0] * s, GRIP[1] * s];
    M.compose(V.set(w.x + u * c - v * n, w.z + GRIP[2] * s, -(w.y + u * n + v * c)), Q.setFromAxisAngle(UP, w.yaw), S.set(1, 1, 1));
    umbrellas.setMatrixAt(this.held, M);
    umbrellas.setColorAt(this.held++, C.set(CANOPY[w.who % CANOPY.length]));
  }
  finish() {
    const m = this.umbrellas;
    if (!m) return;
    m.count = this.held;
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  dispose() {
    this.people.dispose();
    this.umbrellas?.removeFromParent();
    free(this.umbrellas);
  }
}
