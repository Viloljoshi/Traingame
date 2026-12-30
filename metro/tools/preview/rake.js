// Test page for the trains: one rake on a plain viaduct deck beside a platform. rake.html?r=aqua ; `all` lines up a cab car of every rake.
// window.view({ eye, at, fov, hour, doors, lit, front, detail, v }) sets the picture up; window.cost() tells what the rake costs.
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import '@fontsource/mukta/latin-600.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import * as THREE from 'three';
import { Env } from '../../src/kit/env.js';
import { RAKES } from '../../src/sim/rakes.js';
import { buildRake, costOf } from '../../src/world/rake/index.js';

const wanted = new URLSearchParams(location.search).get('r') || 'aqua';
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 30000);
const env = new Env(scene, { renderer, wet: false });

function box(w, h, d, x, y, z, colour, rough = 0.9) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: colour, roughness: rough }));
  m.position.set(x, y, z);
  m.receiveShadow = m.castShadow = true;
  scene.add(m);
  return m;
}
function setting(width) {
  box(700, 0.4, 9.6, 0, -0.56, 0, '#a6a39c');
  for (const z of [-0.72, 0.72]) {
    box(700, 0.15, 0.07, 0, -0.075, z, '#8d8580', 0.35);
    box(700, 0.2, 0.5, 0, -0.26, z, '#8f8c86');
  }
  box(700, 1.0, 0.16, 0, 0.1, -4.7, '#b4b1a9');
  box(200, 0.2, 5, -20, FLOOR - 0.12, width / 2 + 2.6, '#9b9890').name = 'platform';
  box(200, 1.2, 4.4, -20, 0.4, width / 2 + 2.9, '#77746d').name = 'platform';
  box(200, 0.02, 0.3, -20, FLOOR - 0.01, width / 2 + 0.55, '#d8b02c').name = 'platform';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: '#8b8a6e', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -9;
  scene.add(ground);
}
const FLOOR = 1.13;
const lamps = [-60, -45, -30, -15, 0, 15].map((x) => {
  const l = new THREE.PointLight('#fff1dc', 0, 40, 1.6);
  l.position.set(x, 5.2, 5.5);
  scene.add(l);
  return l;
});
const state = { hour: 9.5, doors: { left: 0, right: 0 }, lit: true, front: true, v: 0, dest: { mr: 'आरे', en: 'AAREY' }, next: { mr: 'सांताक्रुझ', en: 'Santacruz' } };
let trains = [];

function lineUp() {
  Object.values(RAKES).forEach((r, i) => {
    const t = buildRake(r);
    const c = t.cars[0];
    c.position.set(0, 0, i * 30);
    scene.add(c);
    trains.push(t);
  });
}
function single(detail = 'full') {
  for (const t of trains) t.dispose();
  const r = RAKES[wanted];
  const t = buildRake(r, { detail });
  t.cars.forEach((c, i) => {
    c.position.x = -i * r.carL;
    scene.add(c);
  });
  trains = [t];
}
if (wanted === 'all') {
  lineUp();
  box(700, 0.4, 700, 0, -0.3, 300, '#a6a39c');
} else {
  setting(RAKES[wanted].width);
  single();
}

function draw(dt = 0) {
  const [w, h] = [innerWidth, innerHeight];
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const look = camera.getWorldDirection(new THREE.Vector3());
  env.update(state.hour * 3600, camera.position, new THREE.Vector3(), state.under || 0, { x: look.x * 0.3, z: look.z * 0.3 });
  for (const l of lamps) l.intensity = env.night * 60;
  for (const t of trains) t.update({ ...state, dt, night: env.night });
  renderer.render(scene, camera);
}
window.view = (o = {}) => {
  if (o.detail) single(o.detail);
  Object.assign(state, o);
  if (o.eye) camera.position.set(...o.eye);
  camera.fov = o.fov || 40;
  camera.lookAt(...(o.at || [0, 2, 0]));
  scene.traverse((m) => m.name === 'platform' && (m.visible = o.platform !== false));
  trains[0].cab(!!o.hideCab);
  draw(o.dt || 0);
  draw();
};
/** a busy scene: how many draw calls and triangles, and how long a frame takes with so many trains, each drawn in full or far */
window.stress = (full, far) => {
  const r = RAKES[wanted];
  const extra = [...Array(full + far).keys()].map((i) => {
    const t = buildRake(r, { detail: i < full ? 'full' : 'far' });
    t.cars.forEach((c, k) => {
      c.position.set(-k * r.carL, 0, -6 - i * 5);
      scene.add(c);
    });
    return t;
  });
  const gl = renderer.getContext();
  const time = (n) => {
    const from = performance.now();
    for (let i = 0; i < n; i++) {
      for (const t of extra) t.update({ ...state, dt: 0.016, v: 15, night: 0 });
      draw(0.016);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    return +((performance.now() - from) / n).toFixed(1);
  };
  time(5);
  const ms = time(30);
  const { calls, triangles } = renderer.info.render;
  for (const t of extra) t.dispose();
  return { ms, calls, triangles };
};
window.cost = () => costOf(RAKES[wanted === 'all' ? 'aqua' : wanted]);
await document.fonts.ready;
view({ eye: [19, 2.6, 6], at: [6, 2, 0] });
renderer.setAnimationLoop(() => draw());
window.__ready = true;
