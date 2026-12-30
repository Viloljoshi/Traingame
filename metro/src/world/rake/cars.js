// Puts the parts of each kind of car together and keeps one copy of every geometry and material for all trains of a rake.
import * as THREE from 'three';
import { Shape, geometryOf } from './shape.js';
import { lookOf } from './looks.js';
import { Nose, drawNose } from './nose.js';
import { drawShell } from './body.js';
import { drawDoors } from './doors.js';
import { drawSaloon } from './saloon.js';
import { drawBogies, drawBoxes } from './under.js';
import { drawRoof, panBase } from './roof.js';
import { drawCabRoom, drawCoupler } from './cabRoom.js';
import { drawMarks, markSheet } from './marks.js';
import { drawFar } from './far.js';
import { lampSpots } from './frontPaint.js';
import { materialsOf } from './materials.js';

/** glows in front of the lamps: little squares the shader turns to the eye */
function glowGeometry(rake, look, nose) {
  const [p, n, c, i] = [[], [], [], []];
  for (const { s, y, red } of lampSpots(rake, look))
    for (const side of [-1, 1]) {
      const q = nose.painted(side * s, y);
      const k = p.length / 3;
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        // prettier-ignore
        p.push(q.p[0] + q.n[0] * 0.03, q.p[1] + q.n[1] * 0.03, q.p[2] + q.n[2] * 0.03);
        // the length of the normal tells the shader which lamp it is: white ones 1, red ones 0.5
        n.push(...[0.9, 0.05, q.n[2] * 0.4].map((v) => v * (red ? 0.5 : 1)));
        c.push(a, b);
      }
      i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute(c, 2));
  g.setIndex(i);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 2;
  return g;
}

/** the parts of a car near by; `cab` parts can be hidden on their own, for the view from the driver's seat */
function drawFull(rake, look, nose, pan, seed) {
  const [out, inn, glass, marks] = [new Shape(), new Shape(), new Shape(), new Shape()];
  const set = { out, inn, glass };
  drawShell(rake, look, nose, set);
  drawDoors(rake, look, set);
  drawSaloon(rake, look, nose, set);
  drawRoof(rake, look, nose, pan, out);
  drawBogies(rake, nose ? rake.motored > 0.7 : true, out);
  drawBoxes(rake, look, out, seed);
  drawMarks(rake, look, nose, marks);
  const parts = { body: geometryOf([out, inn]), glass: geometryOf([glass]), marks: geometryOf([marks]) };
  if (!nose) return parts;
  const front = { out: new Shape(), inn: new Shape(), glass: new Shape() };
  drawNose(nose, rake, front);
  drawCabRoom(rake, nose, front.inn);
  drawCoupler(rake, look, nose, front.out);
  return { ...parts, nose: geometryOf([front.out, front.inn]), noseGlass: geometryOf([front.glass]) };
}

const cache = new Map();
/**
 * Geometry and materials of a rake, made on first use.
 * @returns {{look: object, nose: Nose, materials: object, car: (kind: 'cab'|'mid'|'pan', far: boolean) => Record<string, THREE.BufferGeometry>}}
 */
export function kitOf(rake) {
  if (cache.has(rake.id)) return cache.get(rake.id);
  const look = lookOf(rake);
  const nose = new Nose(rake, look);
  const made = new Map();
  const seed = [...rake.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) >>> 0;
  let glow = null;
  const lamps = (front) => (front ? { glow: (glow ??= glowGeometry(rake, look, nose)) } : {});
  const kit = {
    look,
    nose,
    materials: materialsOf(rake, look, nose, markSheet(rake, look), panBase(rake)),
    car(kind, far) {
      const key = `${kind}|${far}`;
      if (!made.has(key)) {
        const front = kind === 'cab' ? nose : null;
        if (far) {
          const out = new Shape();
          drawFar(rake, look, front, kind === 'pan', out);
          made.set(key, { body: geometryOf([out]), ...lamps(front) });
        } else made.set(key, { ...drawFull(rake, look, front, kind === 'pan', seed + kind.charCodeAt(0)), ...lamps(front) });
      }
      return made.get(key);
    },
    dispose() {
      for (const set of made.values()) for (const g of Object.values(set)) g.dispose();
      kit.materials.dispose();
      cache.delete(rake.id);
    },
  };
  cache.set(rake.id, kit);
  return kit;
}
export const kits = cache;
