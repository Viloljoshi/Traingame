// Draws the road traffic and the signals at the junctions.
import * as THREE from 'three';
import { Traffic, KINDS, green } from '../sim/traffic.js';
import { shapeOf, paintOf } from './vehicles.js';
import { Lofter } from '../kit/loft.js';
import { canvasTex, free } from '../kit/mesher.js';
import { U } from '../kit/uniforms.js';

const ROOM = { high: 260, low: 140 }; // vehicles of one kind
const MOST = { high: 620, low: 260 };
const SEE = 560; // metres from the camera
const POSTS = 260;
const ROAD = 0.24; // the surface lies this high over the road's own height on the ground
const [M, Q, P, S, E, C] = [
  new THREE.Matrix4(),
  new THREE.Quaternion(),
  new THREE.Vector3(),
  new THREE.Vector3(1, 1, 1),
  new THREE.Euler(0, 0, 0, 'YZX'),
  new THREE.Color(),
];

function material() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lamp;attribute float brake;varying vec2 vLamp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp=vec2(lamp,brake);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLamp;uniform float uNight;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
        if(vLamp.x>1.5)totalEmissiveRadiance+=vec3(1.,.05,.03)*(.5*uNight+1.4*vLamp.y);
        else if(vLamp.x>.5)totalEmissiveRadiance+=vec3(1.,.93,.78)*1.6*uNight;`,
    );
  };
  return m;
}
/** light that the head lamps throw on the road */
function beams(room) {
  const map = canvasTex(64, 64, (g) => {
    const a = g.createRadialGradient(20, 32, 0, 24, 32, 30);
    a.addColorStop(0, 'rgba(255,240,205,1)');
    a.addColorStop(1, 'rgba(255,240,205,0)');
    g.fillStyle = a;
    g.fillRect(0, 0, 64, 64);
  });
  const m = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
  });
  const g = new THREE.PlaneGeometry(11, 4.6).rotateX(-Math.PI / 2).translate(5.2, 0.06, 0);
  return new THREE.InstancedMesh(g, m, room);
}
function posts() {
  const m = new Lofter(0, 0);
  m.column(0, 0, 0, 3.9, 0.08, 0.07, 8, '#d9b11c');
  m.box(0, 0, 2.75, 0.3, 0.34, 1.05, 0, '#1b1d1e');
  const lens = new THREE.CircleGeometry(0.11, 12).rotateY(-Math.PI / 2).translate(-0.17, 0, 0);
  return { post: m.geometry(), lens };
}
export class Streetlife {
  /** @param {THREE.Scene} scene, @param {object} data roads.json, @param {{day: number, quality?: string, ground: (x: number, y: number) => number}} o */
  constructor(scene, data, { day, quality = 'high', ground }) {
    this.sim = new Traffic(data, { day, most: MOST[quality] || MOST.high });
    this.ground = ground;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.mat = material();
    this.room = ROOM[quality] || ROOM.high;
    this.kinds = Object.fromEntries(Object.keys(KINDS).map((k) => [k, this.crowd(shapeOf(k))]));
    this.beams = this.add(beams(MOST[quality] || MOST.high));
    const { post, lens } = posts();
    this.posts = this.add(new THREE.InstancedMesh(post, new THREE.MeshLambertMaterial({ vertexColors: true }), POSTS));
    this.lens = this.add(new THREE.InstancedMesh(lens, new THREE.MeshBasicMaterial(), POSTS * 3));
    this.late = 0;
  }
  add(mesh) {
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.group.add(mesh);
    return mesh;
  }
  crowd(g) {
    g.setAttribute('brake', new THREE.InstancedBufferAttribute(new Float32Array(this.room), 1).setUsage(THREE.DynamicDrawUsage));
    const m = this.add(new THREE.InstancedMesh(g, this.mat, this.room));
    m.castShadow = true;
    m.setColorAt(0, C.set('#fff'));
    return m;
  }
  /** @param {number} dt seconds, @param {number} t time of day, @param {number} x, y where the camera is, @param {{night: number}} o */
  update(dt, t, x, y, { night }) {
    const { sim } = this;
    if (!sim.at || Math.hypot(sim.at[0] - x, sim.at[1] - y) > 45) {
      sim.t = t;
      sim.around(x, y);
      this.signals(x, y);
    }
    for (let left = Math.min(0.4, dt); left > 1e-4; left -= 0.1) sim.step(Math.min(0.1, left), t);
    this.draw(x, y, night);
    this.glow(t);
  }
  draw(x, y, night) {
    const n = Object.fromEntries(Object.keys(this.kinds).map((k) => [k, 0]));
    let lit = 0;
    const o = {};
    for (const { lanes } of this.sim.live.values())
      for (const l of lanes)
        for (const c of l.cars) {
          const p = this.sim.pose(l, c.u, c.side, o);
          const [cx, cy] = [p.x + c.dx, p.y + c.dy];
          const k = this.kinds[c.kind];
          if (Math.hypot(cx - x, cy - y) > SEE || n[c.kind] >= this.room) continue;
          c.turn = (c.turn || 0) * 0.96;
          P.set(cx, p.z + ROAD, -cy);
          M.compose(P, Q.setFromEuler(E.set(0, p.yaw + c.turn, Math.atan(p.pitch))), S);
          const i = n[c.kind]++;
          k.setMatrixAt(i, M);
          k.setColorAt(i, C.set((c.paint ??= paintOf(c.kind, c.tone))));
          k.geometry.attributes.brake.array[i] = c.acc < -0.8 || c.v < 0.2 ? 1 : 0;
          if (night > 0.15 && lit < this.beams.instanceMatrix.count) this.beams.setMatrixAt(lit++, M);
        }
    for (const [kind, m] of Object.entries(this.kinds)) {
      m.count = n[kind];
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.brake.needsUpdate = true;
    }
    this.beams.count = lit;
    this.beams.instanceMatrix.needsUpdate = true;
    this.beams.material.opacity = 0.34 * night;
  }
  /** posts at the stop lines of the junctions near the camera */
  signals() {
    this.heads = [];
    for (const [r, { lo, hi }] of this.sim.live)
      for (const [i, id, phase] of r.lights) {
        const d = r.d[i];
        if (d < lo || d > hi) continue;
        for (const dir of r.one ? [1] : [1, -1]) {
          const u = (dir > 0 ? d : r.length - d) - 8;
          if (u < 12 || this.heads.length >= POSTS) continue;
          const lane = { road: r, dir, off: dir * (r.w / 2 + 0.7) };
          this.heads.push({ ...this.sim.pose(lane, u), id, phase });
        }
      }
    this.heads.forEach((h, i) => {
      Q.setFromEuler(E.set(0, h.yaw, 0));
      M.compose(P.set(h.x, h.z + ROAD, -h.y), Q, S);
      this.posts.setMatrixAt(i, M);
      for (let k = 0; k < 3; k++) {
        M.compose(P.set(h.x, h.z + ROAD + 3.6 - k * 0.32, -h.y), Q, S);
        this.lens.setMatrixAt(i * 3 + k, M);
      }
    });
    this.posts.count = this.heads.length;
    this.lens.count = this.heads.length * 3;
    this.posts.instanceMatrix.needsUpdate = this.lens.instanceMatrix.needsUpdate = true;
  }
  glow(t) {
    this.heads?.forEach((h, i) => {
      const go = green(h.id, h.phase, t);
      const soon = go && !green(h.id, h.phase, t + 3);
      ['#ff2a1c', '#ffb01c', '#22e06a'].forEach((hex, k) =>
        this.lens.setColorAt(i * 3 + k, C.set((k === 0 && !go) || (k === 1 && soon) || (k === 2 && go && !soon) ? hex : '#1c1512')),
      );
    });
    if (this.lens.instanceColor) this.lens.instanceColor.needsUpdate = true;
  }
  show(on) {
    this.group.visible = on;
  }
  dispose() {
    this.group.removeFromParent();
    free(this.group);
  }
}
