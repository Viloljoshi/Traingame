// The rake on show behind the menu.
import * as THREE from 'three';
import { Trains } from '../world/trains.js';
import { Mesher, solid2 } from '../world/mesher.js';
import { RAKES } from '../sim/rakes.js';
import { U } from '../world/env.js';

export class Yard {
  constructor(renderer) {
    this.r = renderer;
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color('#20262b');
    s.fog = new THREE.Fog('#20262b', 45, 150);
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.3, 400);
    const key = new THREE.DirectionalLight('#fff1d8', 3.2);
    key.position.set(18, 26, 22);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -34, right: 34, top: 22, bottom: -22, far: 90 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    const rim = new THREE.DirectionalLight('#8fb7ff', 1.5);
    rim.position.set(-20, 12, -24);
    s.add(key, rim, new THREE.HemisphereLight('#c9d8e6', '#4a4238', 1.25));
    s.environment = new THREE.PMREMGenerator(renderer).fromScene(studio()).texture;
    s.environmentIntensity = 0.7;
    const m = new Mesher();
    m.quad([-200, -200, -0.8], [200, -200, -0.8], [200, 200, -0.8], [-200, 200, -0.8], '#4a463f');
    for (const y of [0]) {
      const S = [-150, 150].map((x) => ({ x, y, z: 0, tx: 1, ty: 0 }));
      m.sweep(
        S,
        [
          [-2.6, -0.78],
          [-1.7, -0.24],
          [1.7, -0.24],
          [2.6, -0.78],
        ],
        '#6b6156',
      );
      for (let x = -90; x < 60; x += 0.65) m.box(x, y, -0.3, 0.25, 2.75, 0.13, 0, '#a19a8e');
      for (const o of [-0.874, 0.874])
        m.sweep(
          S,
          [
            [o - 0.036, -0.17],
            [o - 0.036, 0],
            [o + 0.036, 0],
            [o + 0.036, -0.17],
          ],
          ['#54392b', '#c4c1bd', '#54392b'],
        );
    }
    s.add(m.mesh(solid2));
    this.a = 0.6;
    this.size = new Map();
  }
  show(id, cars, sys) {
    if (!this.sets) this.sets = {};
    const T = (this.sets[sys] ||= new Trains(this.scene, sys, { put() {} }));
    for (const x of Object.values(this.sets)) x.group.visible = x === T;
    this.T = T;
    this.t = {
      id: '1',
      rakeId: id,
      rake: RAKES[id],
      cars,
      len: cars * RAKES[id].carLen,
      p: 1000,
      pax: 0,
      cap: 1,
      path: { at: (p, o = {}) => Object.assign(o, { x: p - 1000 + 12, y: 0, z: 0, tx: 1, ty: 0, roll: 0 }) },
    };
  }
  resize() {
    this.cam.aspect = innerWidth / innerHeight;
    const wide = innerWidth > 1080;
    if (wide) this.cam.setViewOffset(innerWidth, innerHeight, 20, -30, innerWidth, innerHeight);
    else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
  frame(dt) {
    if (!this.t) return;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.a += dt * 0.07;
    const a = 0.62 + Math.sin(this.a) * 0.42,
      d = 27;
    this.cam.position.set(4 + Math.cos(a) * d, 4.6 + Math.sin(this.a * 0.7) * 1.4, Math.sin(a) * d);
    this.cam.lookAt(1.5, 1.9, 0);
    U.uNight.value = 0.2;
    this.T.update([this.t], this.cam.position, this.cam.getWorldDirection(new THREE.Vector3()), null, -1, innerHeight);
    this.r.toneMappingExposure = 1;
    this.r.render(this.scene, this.cam);
  }
}
/** soft boxes around the rake so the paint has something to reflect */
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#3a444c');
  const b = (x, y, z, w, h, d, c, k) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }));
    m.position.set(x, y, z);
    s.add(m);
  };
  b(0, 30, 0, 60, 1, 14, '#ffffff', 3.2);
  b(0, 8, 40, 70, 9, 1, '#ffe9c8', 1.8);
  b(0, 8, -40, 70, 9, 1, '#a9c4e8', 1.6);
  b(0, -8, 0, 90, 1, 90, '#4a4238', 1);
  return s;
}
