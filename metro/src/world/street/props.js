// Draws everything that stands on the pavements in one call, whatever its form, and the light that stalls throw on the ground in another.
import * as THREE from 'three';
import { canvasTex, free } from '../../kit/mesher.js';
import { U } from '../../kit/uniforms.js';
import { paintOf } from '../vehicles.js';
import { THINGS } from './things.js';
import { isOpen } from './numbers.js';
import { forms } from './shapes/index.js';
import { sheet } from './shapes/sheet.js';

const NEAR = 48; // metres within which the rich forms are drawn
const SMALL = { bins: 170, dog: 110, pots: 200, feeder: 240, stop: 220, rail: 190, spread: 200, bike: 330, scooter: 330 }; // seen no further than this
const CLOTH = ['#2f6fb0', '#c43a2a', '#e0b02c', '#2f8a56', '#e9e4d6', '#d9732a', '#3f8fb5', '#8c3f74'];
const TWO = ['#1d1f22', '#7c1d1f', '#23262a', '#22407a', '#9da2a6', '#e4e6e6', '#5d6266', '#b3261e'];
const COATS = ['#b58a5a', '#8a6242', '#d8cdb8', '#4a3a30', '#c7a274'];
const LIGHTS = new Set(['snack', 'chai', 'fruit', 'veg', 'juice', 'coconut', 'flowers', 'tapri', 'spread', 'shelter']);
const [M, Q, V, ONE, UP, C] = [
  new THREE.Matrix4(),
  new THREE.Quaternion(),
  new THREE.Vector3(),
  new THREE.Vector3(1, 1, 1),
  new THREE.Vector3(0, 1, 0),
  new THREE.Color(),
];
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

function material(map) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lamp;varying float vLamp;').replace(
      '#include <color_vertex>',
      `vColor=vec4(color,1.);vLamp=mod(lamp,10.);
        #ifdef USE_BATCHING_COLOR
          if(lamp>9.5)vColor.rgb*=getBatchingColor(getIndirectIndex(gl_DrawID)).rgb;
        #endif`,
    );
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;uniform float uNight;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
        if(vLamp>2.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.6)*.62*uNight;
        else if(vLamp>1.5)totalEmissiveRadiance+=diffuseColor.rgb*.9*uNight;
        else if(vLamp>.5)totalEmissiveRadiance+=vec3(1.,.88,.66)*2.4*uNight;`,
    );
  };
  return m;
}
function pools(room) {
  const map = canvasTex(64, 64, (g) => {
    const a = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    a.addColorStop(0, 'rgba(255,214,150,1)');
    a.addColorStop(0.4, 'rgba(255,205,140,.42)');
    a.addColorStop(1, 'rgba(255,200,130,0)');
    g.fillStyle = a;
    g.fillRect(0, 0, 64, 64);
  });
  const m = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(6.4, 5).rotateX(-Math.PI / 2), m, room);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}
/** the form something has now, or null when it is put away. @param {object} q one of piece.things, @param {number} t time of day */
export function formOf(q, t) {
  const { kind, tone, own } = q;
  if (kind === 'chat') return null;
  if (kind === 'auto') return kind;
  if (kind === 'banner' || kind === 'hoarding') return `${kind}${Math.floor(tone * 4) % 4}`;
  if (kind === 'planter') return `planter${Math.floor(tone * 3) % 3}`;
  const { trade } = THINGS[kind];
  if (!trade || trade === 'bus' || isOpen(trade, t, own)) return kind;
  if (kind === 'tapri') return 'tapriShut';
  return kind === 'spread' || kind === 'flowers' || own < 0.35 ? null : 'covered';
}
/** colour of the parts of a thing that are not always the same */
function colourOf({ kind, tone }) {
  if (kind === 'hatch' || kind === 'sedan' || kind === 'suv') return paintOf(kind, tone);
  if (kind === 'bike' || kind === 'scooter') return pick(TWO, tone);
  return pick(kind === 'dog' ? COATS : CLOTH, tone);
}
export class Props {
  /** @param {THREE.Object3D} parent, @param {{most: number}} o most: things drawn at once */
  constructor(parent, { most }) {
    const F = forms();
    const all = Object.values(F).flatMap((f) => [f.near, f.far].filter(Boolean));
    const sum = (f) => all.reduce((a, g) => a + f(g), 0);
    const count = [sum((g) => g.attributes.position.count), sum((g) => g.index.count)];
    this.most = most;
    this.mesh = new THREE.BatchedMesh(most, count[0], count[1], material(sheet()));
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.ids = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, [this.mesh.addGeometry(f.near), f.far ? this.mesh.addGeometry(f.far) : -1]]));
    for (const g of all) g.dispose();
    for (let i = 0; i < most; i++) {
      this.mesh.addInstance(0);
      this.mesh.setVisibleAt(i, false);
    }
    this.used = 0;
    this.pools = pools(Math.ceil(most / 6));
    parent.add(this.mesh, this.pools);
  }
  /** @param {Iterable<object[]>} lists things, @param {number} x, y the camera, @param {number} t time of day */
  fill(lists, x, y, t) {
    const [ox, oy] = [Math.round(x), Math.round(y)];
    this.mesh.position.set(ox, 0, -oy);
    this.pools.position.set(ox, 0, -oy);
    let [n, lit] = [0, 0];
    for (const list of lists)
      for (const q of list) {
        const far = Math.hypot(q.x - x, q.y - y);
        if (n >= this.most || far > (SMALL[q.kind] || Infinity)) continue;
        const form = formOf(q, t);
        if (!form) continue;
        Q.setFromAxisAngle(UP, q.yaw);
        this.put(n++, form, far, M.compose(V.set(q.x - ox, q.z, oy - q.y), Q, ONE), C.set((q.paint ??= colourOf(q))));
        if (!LIGHTS.has(form) || lit >= this.pools.instanceMatrix.count) continue;
        this.pools.setMatrixAt(lit++, M.compose(V.set(q.x - ox, q.z + 0.03, oy - q.y), Q, ONE));
      }
    for (let i = n; i < this.used; i++) this.mesh.setVisibleAt(i, false);
    this.used = n;
    this.pools.count = lit;
    this.pools.instanceMatrix.needsUpdate = true;
  }
  put(i, form, far, matrix, colour) {
    const [near, plain] = this.ids[form];
    this.mesh.setGeometryIdAt(i, far > NEAR && plain >= 0 ? plain : near);
    this.mesh.setMatrixAt(i, matrix);
    this.mesh.setColorAt(i, colour);
    this.mesh.setVisibleAt(i, true);
  }
  night(k) {
    this.pools.visible = k > 0.05;
    this.pools.material.opacity = 0.5 * k;
  }
  dispose() {
    for (const m of [this.mesh, this.pools]) {
      m.removeFromParent();
      free(m);
    }
  }
}
