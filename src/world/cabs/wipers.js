// Windscreen wipers: where they hang, how far they swing, and the arm with its blade.
import * as THREE from 'three';
import { Build, add, cross, stuff, sub, unit } from './build.js';
import { three } from './material.js';

const BLACK = stuff('#0c0d0e', 0.6);
const OFF = 0.034; // the arm runs this far outside the glass

/**
 * places the wipers of a front: from the top on fronts with two panes, from the bottom under a one-piece windscreen
 * @returns {{wipers: object[], reach: {from: number, to: number, up: number, park: number, far: number}}} up is 1 when the arm points up; park and far are the angles where a stroke begins and ends
 */
export function wiperPlan(panes) {
  const wide = panes.length === 1;
  const h = panes[0].z1 - panes[0].z0;
  if (wide) {
    const p = panes[0];
    const reach = { from: 0.14, to: Math.min(0.95, h * 0.86), up: 1, park: 1.52, far: -0.6 };
    return { reach, wipers: [0.95, -0.35].map((y) => ({ pivot: [y, p.z0 - 0.015], way: -1, pane: p })) };
  }
  const to = Math.min(h * 0.88, 0.78);
  const room = (panes[0].y1 - panes[0].y0) / 2;
  const reach = { from: 0.16, to, up: -1, park: 1.5, far: -Math.min(1.1, Math.asin(Math.min(1, room / to))) };
  return { reach, wipers: panes.map((p) => ({ pivot: [(p.y0 + p.y1) / 2, p.z1 + 0.008], way: -Math.sign(p.y0 + p.y1), pane: p })) };
}
/** arm angle at a share of the stroke: 0 parked, 1 the far side */
export const swing = (reach, share) => reach.park + (reach.far - reach.park) * share;

/** arm, spring and blade, drawn pointing along +v from the pivot */
function shape(reach) {
  const b = new Build();
  const [r0, r1] = [reach.from, reach.to];
  const mid = (r0 + r1) / 2;
  b.turn(
    0,
    0,
    [
      [0.019, -0.03],
      [0.019, 0.008],
      [0.012, 0.014],
      [0, 0.015],
    ],
    BLACK,
    { n: 14 },
  );
  b.tube(
    [
      [0, 0, 0.004],
      [0, 0.1, 0.006],
      [0, mid, 0.004],
    ],
    [0.0075, 0.006, 0.0042],
    BLACK,
    { n: 6 },
  );
  b.tube(
    [
      [0.009, 0.03, 0.008],
      [0.007, 0.13, 0.009],
    ],
    0.004,
    stuff('#6d7072', 0.4, 0.6),
    { n: 5 },
  );
  b.box(0, mid, -0.008, 0.007, (r1 - r0) * 0.6, 0.007, BLACK, { r: 0.002 });
  b.box(0, mid, -0.016, 0.012, r1 - r0, 0.006, BLACK, { r: 0.0015 });
  b.box(0, mid, -0.0325, 0.0045, r1 - r0, 0.017, BLACK, { r: 0.001 });
  return b;
}
/** a wiper as a three.js object: turn its `rotation.z` */
export function wiperMesh(w, reach, geometry, mat) {
  const p = w.pane;
  const [y, z] = w.pivot;
  const q = p.at(y, z);
  const across = unit(sub(p.at(y + 0.05, z), p.at(y - 0.05, z)));
  const zMid = (p.z0 + p.z1) / 2;
  const up = unit(sub(p.at(y, zMid + 0.2), p.at(y, zMid - 0.2)));
  const out = unit(cross(across, up));
  const n = out[0] < 0 ? out.map((v) => -v) : out;
  const hold = new THREE.Group();
  const v = up.map((c) => c * reach.up);
  const u = unit(cross(v, n));
  hold.matrix.makeBasis(three(u), three(v), three(n));
  hold.matrix.setPosition(three(add(q, n, OFF)));
  hold.matrixAutoUpdate = false;
  const mesh = new THREE.Mesh(geometry, mat);
  hold.add(mesh);
  // the same share of the stroke must turn the arm the way the glass shader counts it
  mesh.userData.sense = (u[1] > 0 ? 1 : -1) * w.way;
  return { hold, mesh };
}
/** shared shape of all wipers of a cab, in its own frame: x across, y along the arm, z outwards */
export function wiperGeometry(reach) {
  const b = shape(reach);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
  g.setIndex(b.i);
  return g;
}
