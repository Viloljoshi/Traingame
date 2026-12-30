// A cab by itself on a short piece of viaduct or in a tunnel, for looking at: cab.html?r=aqua. Steps set window.view({...}) and wait for a picture.
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import * as THREE from 'three';
import { Env } from '../../src/kit/env.js';
import { RAKES } from '../../src/sim/rakes.js';
import { buildCab } from '../../src/world/cab/index.js';
import { buildRake } from '../../src/world/rake/index.js';

const LONG = 900;
const rake = RAKES[new URLSearchParams(location.search).get('r')] ?? RAKES.aqua;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.06, 20000);
const shown = { hour: 11, wet: false, tunnel: 0, yaw: 0, pitch: 0, dx: 0, dy: 0, dz: 0, fov: 62 };
const state = {
  v: 57,
  limit: 80,
  target: 45,
  notch: 0.4,
  mode: 'ATO',
  doors: { left: 0, right: 0 },
  next: { mr: 'सिद्धिविनायक', en: 'Siddhivinayak' },
  dest: { mr: 'आरे', en: 'Aarey JVLR' },
  dist: 420,
  volts: 25.3,
  brake: 0,
  alarm: false,
};
const lit = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });

/** many boxes [x, y, z, l, h, w] of one colour in one draw call */
function boxes(list, material, parent) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, list.length);
  const k = new THREE.Matrix4();
  list.forEach(([x, y, z, l, h, w], i) => m.setMatrixAt(i, k.makeScale(l, h, w).setPosition(x, y, z)));
  m.receiveShadow = m.castShadow = true;
  parent.add(m);
  return m;
}
const every = (step, fn, from = -30) => Array.from({ length: Math.floor((LONG - from) / step) }, (_, i) => fn(from + i * step)).flat();

/** track for both directions, z of the other one is +4.4 */
function track(parent, z) {
  boxes([-0.7175, 0.7175].map((o) => [LONG / 2, -0.08, z + o, LONG + 80, 0.16, 0.07]), lit('#8d8a86', { metalness: 0.8, roughness: 0.35 }), parent); // prettier-ignore
  boxes(every(0.7, (x) => [[x, -0.2, z - 0.72, 0.32, 0.12, 0.5], [x, -0.2, z + 0.72, 0.32, 0.12, 0.5]]), lit('#8f8c86'), parent); // prettier-ignore
}
function viaduct() {
  const g = new THREE.Group();
  for (const z of [0, 4.4]) track(g, z);
  boxes([[LONG / 2, -0.55, 2.2, LONG + 80, 0.5, 9.2], [LONG / 2, 0.15, -2.3, LONG + 80, 1.2, 0.2], [LONG / 2, 0.15, 6.7, LONG + 80, 1.2, 0.2]], lit('#a8a49b'), g); // prettier-ignore
  boxes(every(42, (x) => [[x, 3.1, -2.75, 0.24, 7.6, 0.24], [x, 6.2, -1.2, 0.09, 0.09, 3.1]]), lit('#79828a', { metalness: 0.4 }), g); // prettier-ignore
  boxes([[LONG / 2, 5.05, 0, LONG + 80, 0.014, 0.014], [LONG / 2, 6.1, 0, LONG + 80, 0.014, 0.014]], lit('#3b3029'), g); // prettier-ignore
  const seed = (i) => Math.abs(Math.sin(i * 91.7) * 4375.85) % 1;
  const towers = Array.from({ length: 150 }, (_, i) => {
    const [side, high] = [i % 2 ? 1 : -1, 14 + 75 * seed(i + 3) ** 2.4];
    return [30 + i * 6.2 + 9 * seed(i), high / 2 - 9, 2 + side * (24 + 90 * seed(i + 9)), 14 + 9 * seed(i + 1), high, 13 + 9 * seed(i + 5)];
  });
  boxes(towers, lit('#b9b0a2'), g);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), lit('#6f7562'));
  ground.position.y = -9;
  g.add(ground);
  return g;
}
function tunnel() {
  const g = new THREE.Group();
  track(g, 0);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, LONG + 80, 40, 1, true).rotateZ(Math.PI / 2), lit('#7d7b75', { side: THREE.BackSide }));
  tube.position.set(LONG / 2, 1.75, 0);
  g.add(tube);
  boxes([[LONG / 2, -0.7, 0, LONG + 80, 0.9, 3.4], [LONG / 2, 0.7, -2.2, LONG + 80, 0.12, 0.75]], lit('#6d6a64'), g); // prettier-ignore
  boxes(every(12, (x) => [[x, 3.3, 2.36, 0.9, 0.06, 0.1]]), new THREE.MeshBasicMaterial({ color: '#fff2d8' }), g); // prettier-ignore
  boxes(
    every(1.4, (x) => [[x, 1.75, 2.86, 0.03, 0.8, 0.05]]),
    lit('#4c4a46'),
    g,
  );
  g.traverse((o) => (o.castShadow = o.receiveShadow = false));
  return g;
}
const outside = viaduct();
const below = tunnel();
scene.add(outside, below);
const env = new Env(scene, { renderer, wet: false, shadows: true });
renderer.setClearColor(0x000000);
/** world/rake closes every cab car with a wall just behind the nose; a driverless front is open to the saloon, so the preview leaves that wall out */
function openWall(car, back) {
  car.traverse((mesh) => {
    if (mesh.userData.part !== 'body') return;
    const { index, attributes } = mesh.geometry;
    const near = (i) => Math.abs(attributes.position.getX(i) - (back - 0.04)) < 0.075;
    const keep = [];
    for (let i = 0; i < index.count; i += 3) {
      const t = [0, 1, 2].map((k) => index.getX(i + k));
      if (!t.every(near)) keep.push(...t);
    }
    mesh.geometry.setIndex(keep);
  });
}
const cab = buildCab(rake);
scene.add(cab.group);
// with &train the car itself stands round the cab, as in the game
const train = new URLSearchParams(location.search).has('train') ? buildRake(rake) : null;
if (train) {
  train.cab(true);
  if (cab.open) openWall(train.cars[0], cab.back);
  train.cars[0].visible = cab.open; // nothing of the car shows from a closed driver's room
  scene.add(train.cars[0]);
}

/** one frame with everything as it is set */
function frame(dt) {
  const { hour, wet, tunnel: under, yaw, pitch } = shown;
  env.wet = wet;
  env.skyU.uCloud.value = wet ? 1 : 0.25;
  env.skyU.uTime.value += dt;
  camera.fov = shown.fov;
  camera.updateProjectionMatrix();
  camera.position.copy(cab.eye).add(new THREE.Vector3(shown.dx, shown.dy, shown.dz));
  const [y, p] = [(yaw * Math.PI) / 180, (pitch * Math.PI) / 180];
  camera.lookAt(camera.position.clone().add(new THREE.Vector3(Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p))));
  env.update(hour * 3600, camera.position, new THREE.Vector3(15, 0, 0), under * 0.8, new THREE.Vector3(1, 0, 0));
  outside.visible = under < 0.5;
  below.visible = under >= 0.5;
  cab.update({ ...state, dt, clock: hour, night: env.night, tunnel: under });
  train?.update({ dt, v: 0, doors: state.doors, night: env.night, front: true, dest: state.dest, next: state.next });
  renderer.render(scene, camera);
}
const clock = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  clock.update(now);
  frame(Math.min(0.05, clock.getDelta()));
});
/** sets where to look and the light: { hour, wet, tunnel, yaw (right positive), pitch, dx, dy, dz, fov } and { state: {...} } for the train */
window.view = ({ state: s, ...o }) => {
  Object.assign(shown, o);
  Object.assign(state, s);
};
/** the picture tool sees less than the whole window: this gives the picture its true size */
window.size = (w, h) => {
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
};
window.info = () => {
  let triangles = 0;
  let calls = 0;
  cab.group.traverse((m) => {
    if (!m.isMesh) return;
    calls++;
    triangles += m.geometry.index.count / 3;
  });
  return { triangles, calls, look: cab.group.name };
};
Object.assign(window, { cab, scene, camera });
await document.fonts.ready;
setTimeout(() => (window.__ready = true), 800);
