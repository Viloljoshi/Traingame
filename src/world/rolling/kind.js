// One kind of vehicle (a rake's driving coach, motor coach...) with its three levels of detail, drawn as instances.
import * as THREE from 'three';
import { buildCar } from '../cargeo.js';
import { materials } from './materials.js';
import { signSheet } from './sheet.js';

const CAP = [160, 90, 26]; // most cars at each level: far, middle, near
const MID2 = 230 ** 2;
const NEAR = 62;
const PART = { first: 'trailer', ladies: 'trailer' };

/** geometry sharing everything with `g` but the values of its instances */
function sharing(g) {
  const out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a);
  out.setIndex(g.index);
  return out;
}
const bodies = new Map();
/** bodies are the same for first class, ladies' and plain trailers: only the markings differ */
function bodyOf(key, build) {
  let g = bodies.get(key);
  if (!g) bodies.set(key, (g = build()));
  return g;
}

/**
 * Where instance matrices are counted from, three.js axes. Far out on the line the map's own coordinates are so large that the graphics
 * card rounds every corner to a few millimetres: seams open and the car trembles. Close to the camera nothing is lost.
 */
export const ORIGIN = new THREE.Vector3();

export class Kind {
  /** @param {Function} [build] fine => vehicle, for locomotives */
  constructor(group, r, id, part, sys, build = null) {
    this.levels = [0, 1, 2].map((fine) => {
      const g = build ? build(fine) : buildCar(r, id, part, { fine, sys });
      const own = bodyOf(`${id}|${sys}|${build ? 'loco' : PART[part] || part}|${part === 'first' ? 1 : 0}|${fine}`, () => g);
      return this.level(group, fine, { ...g, body: own.body, glass: own.glass });
    });
    this.sum = 0;
  }
  level(group, fine, g) {
    if (fine === 2) {
      this.layout = g.layout;
      this.H = g.H;
    }
    const m = materials(signSheet());
    const cap = CAP[fine] + (fine === 1 ? CAP[2] : 0);
    const state = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const unit = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    const meshes = [];
    let matrices = null;
    const add = (geometry, material, order) => {
      if (!geometry) return;
      const geo = sharing(geometry);
      geo.setAttribute('state', state);
      geo.setAttribute('unit', unit);
      const mesh = new THREE.InstancedMesh(geo, material, cap);
      if (matrices) mesh.instanceMatrix = matrices;
      else matrices = mesh.instanceMatrix;
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.castShadow = false;
      mesh.receiveShadow = fine > 0;
      group.add(mesh);
      meshes.push(mesh);
    };
    add(g.body, m.body, 0);
    add(g.marks, m.marks, 1);
    add(g.glass, m.glass, 2);
    for (const a of [state, unit, matrices]) a.setUsage(THREE.DynamicDrawUsage);
    const level = { meshes, state, unit, matrices, n: 0, extra: 0, cap, triangles: g.triangles };
    if (fine === 1) castFor(level, m.depth);
    return level;
  }
  begin() {
    for (const l of this.levels) l.n = l.extra = 0;
  }
  /** draw one car: its place, squared distance, state (see materials.js) and unit number */
  put(m, d2, state, unit) {
    const fine = d2 < NEAR * NEAR ? 2 : d2 < MID2 ? 1 : 0;
    const l = this.levels[fine];
    if (l.n < CAP[fine]) write(l, l.n++, m, state, unit);
    if (fine === 2) this.keep(m, state, unit);
  }
  /** near cars throw the shadow of their simpler version: it waits at the end of the middle level's list */
  keep(m, state, unit) {
    const l = this.levels[1];
    if (l.extra < CAP[2]) write(l, l.cap - 1 - l.extra++, m, state, unit);
  }
  end() {
    for (const l of this.levels) {
      // bring the shadow casters up behind the drawn cars
      for (let i = 0; i < l.extra; i++) move(l, l.cap - 1 - i, l.n + i);
      const any = l.n + l.extra > 0;
      for (const x of l.meshes) {
        x.count = l.n;
        x.visible = l.n > 0;
      }
      l.meshes[0].visible = any;
      if (!any) continue;
      for (const a of [l.matrices, l.state, l.unit]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, (l.n + l.extra) * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
}
function write(l, i, m, state, unit) {
  const a = l.matrices.array;
  const k = i * 16;
  m.toArray(a, k);
  const e = m.elements;
  a[k + 12] = e[12] - ORIGIN.x;
  a[k + 13] = e[13] - ORIGIN.y;
  a[k + 14] = e[14] - ORIGIN.z;
  l.state.array.set(state, i * 4);
  l.unit.array[i] = unit;
}
function move(l, from, to) {
  if (from === to) return;
  l.matrices.array.copyWithin(to * 16, from * 16, from * 16 + 16);
  l.state.array.copyWithin(to * 4, from * 4, from * 4 + 4);
  l.unit.array[to] = l.unit.array[from];
}
/** in the shadow pass the middle level stands in for the near cars as well */
function castFor(level, depth) {
  const mesh = level.meshes[0];
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.onBeforeShadow = () => {
    mesh.count = level.n + level.extra;
  };
  mesh.onAfterShadow = () => {
    mesh.count = level.n;
  };
}
