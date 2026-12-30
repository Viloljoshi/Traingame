// Test page: the guideway and the city around a station, seen from anywhere. ?line=7&s=5000&h=17
import * as THREE from 'three';
import { linesOf } from '../../src/sim/line.js';
import { Guideway } from '../../src/world/guideway.js';
import { City, skyC } from '../../src/world/city.js';
import { Streetlife } from '../../src/world/traffic.js';
import { Env } from '../../src/kit/env.js';
const q = new URLSearchParams(location.search);
const json = (u) => fetch(u).then((r) => r.json());
const [net, piers, old] = await Promise.all([json('/metro/net.json'), json('/metro/piers.json'), json('/data/net.json')]);
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#ccd', 0.0004);
const cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 30000);
const env = new Env(scene, { renderer, wet: false });
const lines = linesOf(net);
const line = lines[q.get('line') || '7'];
const city = new City(scene, Object.values(lines), { base: '/', dem: old.dem });
await city.init();
const way = new Guideway(scene, lines, { piers, ground: (x, y) => city.height(x, y) });
const life = new Streetlife(scene, await json('/metro/roads.json'), { day: 1, ground: (x, y) => city.height(x, y) });
window.life = life;
/** camera: metres ahead of s, to the left, over the rail; looking at a place given the same way */
window.see = async (s, side, up, s2, side2, up2, under = 0) => {
  const at = (a, b, h) => {
    const p = line.at(a, 1, 0);
    return new THREE.Vector3(p.x - p.ty * b, p.z + h, -(p.y + p.tx * b));
  };
  const [a, b] = [at(s, side, up), at(s2, side2, up2)];
  cam.position.copy(a);
  cam.lookAt(b);
  cam.updateMatrixWorld();
  city.update(a.x, -a.z);
  for (let i = 0; i < 300 && !city.ready; i++) {
    city.update(a.x, -a.z);
    await new Promise((r) => setTimeout(r, 60));
  }
  way.at = null;
  way.update(a.x, -a.z, 200);
  city.show(!under);
  life.show(!under);
  const T = +(q.get('h') || 16) * 3600;
  life.sim.at = null;
  for (let i = 0; i < 60 && !under; i++) life.update(0.4, T + i * 0.4, a.x, -a.z, { night: env.open.night });
  env.update(+(q.get('h') || 16) * 3600, cam.position, new THREE.Vector3(), under, b.clone().sub(a).normalize());
  skyC.value.copy(env.open.sky);
  renderer.render(scene, cam);
  return [renderer.info.render.calls, renderer.info.render.triangles];
};
window.line = line;
window.__ready = true;
