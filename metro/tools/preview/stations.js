// Test page: one station of the metro seen from anywhere. ?line=3&stop=BKC&h=16 ; city=1 puts the real city and guideway around it.
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import '@fontsource/mukta/devanagari-800.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import * as THREE from 'three';
import { linesOf, interchanges } from '../../src/sim/line.js';
import { Env } from '../../src/kit/env.js';
import { Stations } from '../../src/world/stations/index.js';
import { standIn } from './stations-stand.js';

const q = new URLSearchParams(location.search);
const get = (u) => fetch(u).then((r) => r.json());
const net = await get('/metro/net.json');
const lines = linesOf(net);
const line = lines[q.get('line') || '3'];
const want = (q.get('stop') || '').toLowerCase();
const stop = line.stops.find((s) => s.c.toLowerCase() === want) || line.stops.find((s) => s.en.toLowerCase().includes(want)) || line.stops[0];
const bore = line.kindAt(stop.s) === 'bore';

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 30000);
const env = new Env(scene, { renderer, wet: false });

let world = null;
let groundAt = (x, y) => {
  let best = [1e9, 0];
  for (let i = -20; i <= 20; i++) {
    const p = line.at(stop.s + i * 20, 1, 0);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best[0]) best = [d, p.ground];
  }
  return best[1];
};
if (q.get('city')) world = await realWorld();
const [piers, ways] = await Promise.all(['piers', 'ways'].map((f) => get(`/metro/${f}.json`).catch(() => ({}))));
const stand = world ? null : standIn(scene, line, stop, groundAt, bore);
const stations = new Stations(scene, line, { groundAt, groups: interchanges(lines), piers: q.get('piers') === '0' ? null : piers[line.id], ways });

/** the city and the guideway as they are in the game */
async function realWorld() {
  const [{ City, skyC }, { Guideway }, old, legs] = await Promise.all([
    import('../../src/world/city.js'),
    import('../../src/world/guideway.js'),
    get('/data/net.json'),
    get('/metro/piers.json'),
  ]);
  const city = new City(scene, Object.values(lines), { base: '/', dem: old.dem });
  await city.init();
  groundAt = (x, y) => city.height(x, y);
  const way = new Guideway(scene, lines, { piers: legs, ground: groundAt });
  return { city, way, skyC };
}
const state = { night: 0, clock: 0, open: 0, h: +(q.get('h') || 16) };
const boards = (id, dir) => {
  const end = dir > 0 ? line.stops.at(-1) : line.stops[0];
  return [3, 8].map((mins) => ({ dest: { mr: end.mr, en: end.en }, mins: mins - (dir > 0 ? 1 : 2) }));
};
/** a place given as metres ahead of the stop, to the left, above the rail */
const at = ([d, o, h]) => {
  const p = line.at(stop.s + d, 1, 0);
  return new THREE.Vector3(p.x - p.ty * o, p.z + h, -(p.y + p.tx * o));
};
const tick = () => stations.update(cam.position.x, -cam.position.z, cam.position.y, { night: state.night, clock: state.h * 3600, gates: () => state.open, boards });
/** @param {number[]} from, @param {number[]} to in station space, @param {{h?: number, fov?: number, open?: number}} o */
window.see = async (from, to, { h = state.h, fov = 60, open = 0, trains = null } = {}) => {
  Object.assign(state, { h, open });
  const [a, b] = [at(from), at(to)];
  cam.fov = fov;
  cam.updateProjectionMatrix();
  cam.position.copy(a);
  cam.lookAt(b);
  cam.updateMatrixWorld();
  const under = bore && from[2] < 8 ? 1 : 0;
  for (let i = 0; i < 3; i++) env.update(h * 3600, cam.position, new THREE.Vector3(), under, b.clone().sub(a).normalize());
  state.night = env.night;
  renderer.toneMappingExposure = 1.0 + env.night * 0.3 * (1 - under);
  if (stand) stand.show(trains, under, env.night);
  if (world) {
    world.city.update(a.x, -a.z);
    for (let i = 0; i < 400 && !world.city.ready; i++) (world.city.update(a.x, -a.z), await new Promise((r) => setTimeout(r, 60)));
    world.way.at = null;
    world.way.update(a.x, -a.z, 200);
    world.city.show(!under);
    world.skyC.value.copy(env.open.sky);
  }
  let slow = 0;
  let n = 0;
  do {
    const t = performance.now();
    tick();
    slow = Math.max(slow, performance.now() - t);
    n++;
    if (n % 30 === 0) await new Promise((r) => setTimeout(r));
  } while ((!stations.idle || n < 25) && n < 20000);
  stations.group.visible = false;
  renderer.render(scene, cam);
  const [c0, t0] = [renderer.info.render.calls, renderer.info.render.triangles];
  stations.group.visible = true;
  renderer.render(scene, cam);
  return { calls: renderer.info.render.calls - c0, tris: renderer.info.render.triangles - t0, slow: +slow.toFixed(1), frames: n };
};
Object.assign(window, { stations, line, stop, scene, THREE });
await document.fonts.ready;
for (let i = 0; i < 200 && !stations.ready; i++) await new Promise((r) => setTimeout(r, 50));
window.__ready = true;
