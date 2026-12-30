// The chosen train on show in the menu, in the part of the page the stage leaves open.
import * as THREE from 'three';
import { Mesher, solid2 } from '../kit/mesher.js';
import { buildRake } from '../world/rake/index.js';
import { U } from '../kit/uniforms.js';

const PAPER = '#dfe3e2';
/** soft boxes that the paint reflects */
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#9aa5aa');
  const box = (x, y, z, w, h, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(0, 9, 0, 16, 5, '#fff', 5);
  box(9, 3, 8, 5, 4, '#fff4e2', 3);
  box(-9, 3, -6, 6, 4, '#dfeaff', 2);
  return s;
}
export class Stage {
  /** @param {THREE.WebGLRenderer} renderer, @param {() => DOMRect} place where on the page it is shown */
  constructor(renderer, place) {
    Object.assign(this, { r: renderer, place, turn: 0.62, view: null });
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color(PAPER);
    s.fog = new THREE.Fog(PAPER, 60, 190);
    this.cam = new THREE.PerspectiveCamera(26, 1, 0.5, 400);
    const key = new THREE.DirectionalLight('#fff3df', 2.6);
    key.position.set(26, 34, 30);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -60, right: 60, top: 40, bottom: -40, far: 140 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    s.add(key, new THREE.HemisphereLight('#eef4f6', '#8d8b84', 1.5));
    s.environment = new THREE.PMREMGenerator(renderer).fromScene(studio()).texture;
    s.environmentIntensity = 0.8;
    const m = new Mesher();
    m.quad([-400, -400, -0.42], [400, -400, -0.42], [400, 400, -0.42], [-400, 400, -0.42], '#cfd3d0');
    for (const y of [-0.7175, 0.7175]) m.box(-60, y, -0.2, 300, 0.07, 0.2, 0, '#7d7b77');
    s.add(m.mesh(solid2));
  }
  show(rake) {
    this.view?.cars.forEach((c) => c.removeFromParent());
    this.view?.dispose();
    this.view = buildRake(rake);
    this.view.cars.forEach((c, i) => {
      c.position.set(-(i + 0.5) * rake.carL, 0, 0);
      c.rotation.set(0, 0, 0);
      this.scene.add(c);
    });
    this.rake = rake;
    this.slide = 1;
  }
  frame(dt) {
    const b = this.place();
    if (!this.view || b.width < 40) return;
    U.uNight.value = 0;
    U.uWet.value = 0;
    this.slide *= Math.exp(-dt * 3.2);
    this.view.cars.forEach((c, i) => (c.position.x = -(i + 0.5) * this.rake.carL - this.slide * 60));
    this.view.update({ dt, v: this.slide * 20, doors: { left: 0, right: 0 }, night: 0, front: true, lit: true });
    this.turn += dt * 0.05;
    const a = 0.5 + Math.sin(this.turn) * 0.22;
    this.cam.aspect = b.width / b.height;
    this.cam.position.set(4 + Math.cos(a) * 25, 3.4, Math.sin(a) * 25);
    this.cam.lookAt(-7, 1.9, 0);
    this.cam.updateProjectionMatrix();
    const { r } = this;
    const size = r.getSize(new THREE.Vector2());
    r.setViewport(b.left, size.y - b.bottom, b.width, b.height);
    r.setScissor(b.left, size.y - b.bottom, b.width, b.height);
    r.setScissorTest(true);
    r.toneMappingExposure = 1;
    r.render(this.scene, this.cam);
    r.setScissorTest(false);
    r.setViewport(0, 0, size.x, size.y);
  }
}
