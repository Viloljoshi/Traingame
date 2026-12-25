// The hands of all gauges in one draw call.
import * as THREE from 'three';
import { Build, stuff } from './build.js';
import { LAMP } from './kit.js';
import { geometryOf, inCab, three } from './material.js';

const RAD = Math.PI / 180;
const [M, X, Y, N, P] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** a tapered hand of length 1 along x with its boss and tail; thickness is in metres, so it is stretched only lengthwise */
export function needleShape() {
  const b = new Build();
  const s = stuff('#ffffff', 0.5, 0, 0, LAMP.dial);
  b.plate(
    [
      [-0.24, -0.045],
      [0.2, -0.034],
      [0.9, -0.012],
      [1, 0],
      [0.9, 0.012],
      [0.2, 0.034],
      [-0.24, 0.045],
    ],
    0,
    0.0006,
    s,
    { r: 0.0002 },
  );
  b.turn(
    0,
    0,
    [
      [0.095, 0],
      [0.09, 0.0022],
      [0, 0.0026],
    ],
    stuff('#26282a', 0.35, 0.3),
    { n: 14 },
  );
  return b;
}
/** all needles of the cab in one mesh, turned in the shader */
export class Needles {
  /** @param {object[]} list as collected by kit.needle @param {object} shared values of the cab's shader */
  constructor(list, shared) {
    const b = needleShape();
    const light = new Float32Array(b.count * 4);
    for (let i = 0; i < b.count; i++) light.set([0.1, 0.02, 0.8, 0.12], i * 4);
    const mat = inCab(new THREE.MeshStandardMaterial({ vertexColors: true }), shared);
    this.mesh = new THREE.InstancedMesh(geometryOf(b, light), mat, list.length);
    this.mesh.frustumCulled = false;
    this.list = list.map((q) => ({ ...q, c: three(q.o), ux: three(q.x), uy: three(q.y), un: three(q.n), was: NaN }));
    list.forEach((q, i) => this.mesh.setColorAt(i, new THREE.Color(q.colour)));
  }
  /** turns every hand to the reading it follows; still ones cost nothing */
  show(values) {
    let moved = false;
    this.list.forEach((q, i) => {
      const v = Math.max(0, Math.min(1.03, values[q.what] / q.max));
      if (Math.abs(v - q.was) < 2e-4) return;
      q.was = v;
      moved = true;
      const a = (q.from + (q.to - q.from) * v) * RAD;
      const [c, s] = [Math.cos(a), -Math.sin(a)];
      X.copy(q.ux).multiplyScalar(c).addScaledVector(q.uy, s);
      Y.copy(q.ux).multiplyScalar(-s).addScaledVector(q.uy, c);
      N.copy(q.un);
      // the hand lies flat with its own z along three's y, see geometryOf
      M.makeBasis(X.multiplyScalar(q.r), N, P.copy(Y).multiplyScalar(-q.r)).setPosition(q.c);
      this.mesh.setMatrixAt(i, M);
    });
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
