// The driver's cab of any metro train, in the frame of the front car: x forward from the middle of the car, y up from the rail, z to the right.
import * as THREE from 'three';
import { U } from '../../kit/uniforms.js';
import { baked, prepared } from './bake.js';
import { buildControls, leanOf } from './controls.js';
import { buildDesk, deskOf, edgeLine } from './desk.js';
import { glassMesh } from './glass.js';
import { Kit, LAMP } from './kit.js';
import { lookOf } from './looks.js';
import { EDGE, geometryOf, inCab, sharedValues } from './material.js';
import { lightQuads, planOf } from './plan.js';
import { buildRoom } from './room.js';
import { makeScreen } from './screens.js';
import { buildShell } from './shell.js';
import { armsOf, wiperMesh } from './wipers.js';

/**
 * @typedef {Object} CabState
 * @property {number} dt seconds since the last call
 * @property {number} v km/h
 * @property {number} notch -1 full brake .. 1 full traction
 * @property {'ATO'|'ATP'|'OFF'} mode
 * @property {{left: number, right: number}} doors 0 shut .. 1 open
 * @property {{mr: string, en: string}|string} next @property {{mr: string, en: string}|string} dest
 * @property {number} dist metres to the next stop
 * @property {number|string} clock hours 0..24, seconds of the day, or text
 * @property {number} night 0..1 @property {number} tunnel 0..1 how far under ground
 * @property {number} volts of the overhead line, V or kV @property {number} brake 0..1 @property {boolean|string} alarm true or the words to show
 */

/** all shapes of a cab without a browser: for building and for tests */
export function assemble(rake) {
  const look = lookOf(rake);
  const plan = planOf(rake, look);
  const kit = new Kit(look);
  buildShell(kit, plan);
  const desk = deskOf(plan);
  buildDesk(kit, desk);
  buildControls(kit, desk);
  buildRoom(kit, plan, desk);
  return { kit, plan, desk, look, quads: lightQuads(plan) };
}

/**
 * @param {import('../../sim/rakes.js').Rake} rake
 * @returns {{group: THREE.Group, eye: THREE.Vector3, back: number, open: boolean, update: (state: CabState) => void, dispose: () => void}}
 */
export function buildCab(rake) {
  const { kit, plan, desk, look, quads } = assemble(rake);
  const shared = sharedValues(quads, kit.boxes, edgeLine(desk, EDGE));
  const room = { quads: prepared(quads), boxes: [...kit.boxes, ...kit.slabs], lamps: kit.lamps, floor: plan.floor, ceiling: plan.ceiling };
  const group = new THREE.Group();
  group.name = `cab ${rake.id}`;
  const solid = inCab(new THREE.MeshStandardMaterial({ vertexColors: true }), shared);
  const add = (build, material, pivot) => {
    const mesh = new THREE.Mesh(geometryOf(build, baked(room, build), pivot), material);
    if (pivot) mesh.position.set(...pivot);
    return place(mesh, group, shared);
  };
  add(kit.body, solid);
  const sheet = kit.sheet.texture();
  const print = inCab(new THREE.MeshStandardMaterial({ vertexColors: true, map: sheet, transparent: true, depthWrite: false }), shared);
  add(kit.print, print).renderOrder = 1;
  const parts = Object.fromEntries(kit.parts.map((p) => [p.name, { mesh: add(p.build, solid, p.o), axis: new THREE.Vector3(...p.axis) }]));
  const screens = kit.screens.map((s) => {
    const screen = makeScreen(s, shared, rake, look.seed);
    add(s.build, screen.material);
    return screen;
  });
  const wipers = wiperMesh(plan, solid, geometryOf);
  place(wipers.mesh, group, shared);
  const glass = glassMesh(plan, armsOf(plan));
  group.add(glass);
  const cab = { rake, look, shared, screens, parts, wipers, glass: glass.material.uniforms, notch: 0, time: 0 };
  const update = (state) => updateCab(cab, state);
  update({ dt: 0, v: 0, notch: 0, mode: 'OFF' });
  return {
    group,
    eye: new THREE.Vector3(...plan.eye),
    back: plan.back,
    open: !look.driver,
    update,
    dispose: () => dispose(group, screens, [solid, print, sheet, glass.material]),
  };
}
/** adds a mesh that tells the shader where the cab stands before it is drawn */
function place(mesh, group, shared) {
  mesh.receiveShadow = true;
  mesh.onBeforeRender = (_r, _s, camera) => shared.uToCar.value.copy(group.matrixWorld).invert().multiply(camera.matrixWorld);
  group.add(mesh);
  return mesh;
}
const CAB_LIGHT = 20; // strength of the ceiling lamp on the surfaces under it
const share = (v) => Math.min(1, Math.max(0, Number(v) || 0));
const near = (a, b, dt, rate) => a + (b - a) * (1 - Math.exp(-dt * rate));

function updateCab(cab, state) {
  const dt = Math.min(0.1, state.dt || 0);
  cab.time += dt;
  cab.notch = near(cab.notch, Math.max(-1, Math.min(1, state.notch || 0)), dt, 9);
  const { mesh, axis } = cab.parts.handle;
  mesh.quaternion.setFromAxisAngle(axis, leanOf(cab.notch));
  const dark = Math.max(share(state.night), share(state.tunnel));
  lamps(cab, state, dark);
  windows(cab, state, dark, dt);
  redraw(cab, state, dt, dark);
}
/** how brightly each lamp shines; the cab's own light comes on when it is dark outside */
function lamps(cab, state, dark) {
  const { uLamp, uCabLamp } = cab.shared;
  const on = uLamp.value;
  const glow = 1 - 0.55 * dark; // lit things need less by night
  const blink = cab.time % 0.8 < 0.45;
  const [left, right] = [share(state.doors?.left), share(state.doors?.right)];
  const still = Math.abs(state.v || 0) < 1;
  const set = (name, k) => (on[LAMP[name]] = k * glow);
  set('openL', left > 0.02 ? 1.5 : 0.1);
  set('openR', right > 0.02 ? 1.5 : 0.1);
  set('shutL', left > 0.02 ? 0.1 : 1.1);
  set('shutR', right > 0.02 ? 0.1 : 1.1);
  const ready = still && left + right < 0.02 && state.mode !== 'OFF';
  set('ato', state.mode === 'ATO' ? 1.3 : ready && blink ? 1.4 : 0.12);
  set('head', dark > 0.3 ? 1.1 : 0.25);
  set('horn', 0.22);
  set('fault', state.alarm && blink ? 2.2 : 0.05);
  set('aux', 0.18);
  set('ready', state.mode === 'OFF' ? 0.1 : 0.9);
  on[LAMP.strip] = 0.05 + 0.22 * dark;
  const lit = (cab.look.driver ? 0.22 : 0.42) * dark;
  on[LAMP.tube] = 0.25 + 1.4 * lit * 2;
  uCabLamp.value.setRGB(1, 0.95, 0.86).multiplyScalar(lit * CAB_LIGHT);
}
/** wipers, and what the glass shows of sky, ground and room */
function windows(cab, state, dark, dt) {
  const u = cab.glass;
  const wet = U.uWet.value * (1 - share(state.tunnel));
  const { phase, moving } = cab.wipers.run(dt, wet > 0.1);
  u.uPhase.value = phase;
  u.uOn.value = moving ? 1 : 0;
  u.uV.value = state.v || 0;
  const day = (1 - dark) * (1 - 0.35 * wet);
  u.uSky.value.setRGB(0.03 + 0.72 * day, 0.035 + 0.78 * day, 0.05 + 0.84 * day);
  u.uGround.value.setRGB(0.02 + 0.3 * day, 0.018 + 0.29 * day, 0.015 + 0.26 * day);
  u.uRoom.value.setRGB(1, 0.95, 0.86).multiplyScalar(0.012 * dark);
}
/** draws the one screen that has waited longest */
function redraw(cab, state, dt, dark) {
  const due = cab.screens.filter((s) => s.due(dt)).sort((a, b) => b.late() - a.late());
  const first = dt === 0;
  for (const s of first ? cab.screens : due.slice(0, 1)) s.draw({ ...state, time: cab.time, night: dark });
  for (const s of cab.screens) s.material.emissiveIntensity = 1.15 - 0.6 * dark;
}
function dispose(group, screens, things) {
  group.removeFromParent();
  group.traverse((o) => o.geometry?.dispose());
  for (const t of [...screens, ...things]) t.dispose();
}
