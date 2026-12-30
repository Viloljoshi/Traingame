// Everybody on the platforms and in the trains, drawn in three calls: those beside the camera, those near it, and the rest.
import * as THREE from 'three';
import { free } from './mesher.js';
import { POSE } from './people/anatomy.js';
import { figure } from './people/figure.js';
import { materials } from './people/shader.js';
import { FIELDS, FOLK } from './people/wardrobe.js';

const STRIDE = 28; // numbers per person: place, two feet, two hands, body, dress
const GROUPS = ['iPlace', 'iFootL', 'iFootR', 'iHandL', 'iHandR', 'iBody', 'iDress'];
/** how many are drawn at each level of detail, and up to what distance from the camera */
const LEVELS = [
  { cap: 360, far: 17 },
  { cap: 1300, far: 60 },
  { cap: 3400, far: 330 },
];
const BEHIND = 7; // metres behind the camera within which people are still drawn, for their shadows
const SIDE = 0.4; // cosine of the angle from the line of sight beyond which nobody is in the picture

class Level {
  constructor(lod, cap, { paint, shade }, scene) {
    this.cap = cap;
    this.data = new Float32Array(cap * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.geo = figure(lod);
    GROUPS.forEach((name, i) => this.geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, paint);
    this.mesh.customDepthMaterial = shade;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = lod < 2;
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
    this.range = { start: 0, count: 0 };
    this.n = 0;
    scene.add(this.mesh);
  }
  end(x, y) {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.position.set(x, 0, -y);
    this.mesh.updateMatrix();
    if (!this.n) return;
    this.range.count = this.n * STRIDE;
    this.buffer.updateRanges.length = 0;
    this.buffer.updateRanges.push(this.range);
    this.buffer.needsUpdate = true;
  }
}

export class People {
  /** @param {THREE.Scene} scene, @param {number} share of the full number of people a slower computer gets */
  constructor(scene, share = 1) {
    const m = materials();
    this.levels = LEVELS.map(({ cap }, i) => new Level(i, Math.round(cap * share), m, scene));
    this.far2 = LEVELS.map(({ far }) => far * far);
    this.begin(0, 0);
  }
  /** start of a frame: where the camera is on the map, how high, and which way it looks */
  begin(x, y, z = -1e3, look = null) {
    for (const l of this.levels) l.n = 0;
    this.cx = x;
    this.cy = y;
    this.cz = z;
    // numbers on the card are counted from a point nearby, so nobody trembles 80 km from CSMT
    this.ox = Math.round(x / 50) * 50;
    this.oy = Math.round(y / 50) * 50;
    const flat = look ? Math.hypot(look.x, look.z) : 0;
    this.aimed = flat > 0.75;
    this.lx = this.aimed ? look.x / flat : 1;
    this.ly = this.aimed ? -look.z / flat : 0;
  }
  dispose() {
    for (const { mesh } of this.levels) {
      mesh.removeFromParent();
      mesh.customDepthMaterial?.dispose();
      free(mesh);
    }
  }
  /** how many people are drawn in this frame */
  get n() {
    return this.levels.reduce((a, l) => a + l.n, 0);
  }
  /** level of detail for somebody standing at a place, or -1 if they cannot be seen */
  sees(x, y) {
    const dx = x - this.cx;
    const dy = y - this.cy;
    const d2 = dx * dx + dy * dy;
    if (d2 > this.far2[2]) return -1;
    if (this.aimed && d2 > 9) {
      const ahead = dx * this.lx + dy * this.ly;
      if (ahead < -BEHIND || (d2 > 144 && ahead < SIDE * Math.sqrt(d2))) return -1;
    }
    return d2 < this.far2[0] ? 0 : d2 < this.far2[1] ? 1 : 2;
  }
  /**
   * Draw somebody. x, y, z on the map with z under the soles; yaw is where the hips face; `lit` under the lamps of a coach.
   * @param {number} level from sees(), @param {number} who from someone(), @param {Float32Array} pose
   */
  put(level, x, y, z, yaw, who, pose, lit = 0) {
    // nobody stands in the camera
    if (Math.abs(x - this.cx) < 0.42 && Math.abs(y - this.cy) < 0.42 && this.cz > z && this.cz < z + 2) return;
    let l = this.levels[level];
    while (l.n >= l.cap) {
      if (++level > 2) return;
      l = this.levels[level];
    }
    const a = l.data;
    const w = who * FIELDS;
    const f = FOLK.data;
    let o = l.n++ * STRIDE;
    a[o++] = x - this.ox;
    a[o++] = y - this.oy;
    a[o++] = z;
    a[o++] = yaw;
    for (let i = 0; i < POSE - 1; i++) a[o++] = pose[i];
    a[o++] = f[w];
    a[o++] = f[w + 1];
    a[o++] = f[w + 2];
    a[o++] = f[w + 3] + (lit ? 16 : 0);
    a[o] = f[w + 4];
  }
  end() {
    for (const l of this.levels) l.end(this.ox, this.oy);
  }
}
/** how tall a person is against the 1.70 m the postures are measured on */
export const sizeOf = (who) => FOLK.data[who * FIELDS];
