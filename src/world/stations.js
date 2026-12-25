// The stations around the player: raised a little every frame from their measured looks, taken down again when far behind, with their indicators and crowds.
import * as THREE from 'three';
import { platHalf } from '../sim/network.js';
import { Crowd } from './crowd.js';
import { dispose } from './mesher.js';
import { EDGE, PH } from './platformShape.js';
import { stationLooks } from './stations/looks.js';
import { lampsAt, materials, nameMaterial } from './stations/materials.js';
import { raise } from './stations/raise.js';
import { drawPanel, ownSheet } from './stations/signArt.js';
import { LINE } from './stations/signs.js';
import { U } from './uniforms.js';

export { EDGE, PH };

const RAISE = 1500; // metres at which a station begins to rise
const DROP = 2300;
const CLOSE = 420; // small things are drawn within this distance
const SLICE = 2.5; // milliseconds of building in one frame of play
const FAR = ['frame', 'sheet', 'floor', 'sign'];

/** a line of a sheet of indicators is only drawn again when its text changes */
class Panels {
  constructor(n) {
    this.canvas = Object.assign(document.createElement('canvas'), { width: 512, height: Math.max(1, n) * LINE });
    this.map = new THREE.CanvasTexture(this.canvas);
    Object.assign(this.map, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter });
    this.material = new THREE.MeshBasicMaterial({ map: this.map });
    this.keys = Array(n).fill(null);
  }
  show(i, next) {
    const key = next ? next.id + next.text + next.min : '-';
    if (this.keys[i] === key) return;
    this.keys[i] = key;
    drawPanel(this.canvas.getContext('2d'), i * LINE, next);
    this.map.needsUpdate = true;
  }
}

export class Stations {
  constructor(scene, net, lines, people, sim, index = null) {
    Object.assign(this, { net, lines, people, sim, index });
    this.group = new THREE.Group();
    scene.add(this.group);
    /** finished stations by code; `sides` are the platform edges where trains stop */
    this.live = new Map();
    this.clock = 0;
    this.crowd = new Crowd(people, sim);
    this.sys = lines[0].sys;
    this.codes = [...new Set(lines.flatMap((l) => Object.keys(l.st)))];
    this.job = null;
    /** true once every station near the player stands */
    this.ready = false;
    this.load();
  }
  async load() {
    try {
      this.looks = await stationLooks();
      this.places = this.around();
    } catch (e) {
      console.error('The looks of the stations could not be loaded', e);
      this.looks = {};
      this.places = [];
      this.ready = true;
    }
  }
  /** own stations, and those of the other railway that stand beside them */
  around() {
    const own = this.codes.filter((c) => this.looks[c]).map((code) => ({ code, own: true, s: this.net.stations[code] }));
    const beside = Object.keys(this.looks)
      .filter((c) => !this.codes.includes(c) && this.net.stations[c])
      .map((code) => ({ code, own: false, s: this.net.stations[code] }))
      .filter((p) => own.some((q) => Math.hypot(p.s.x - q.s.x, p.s.y - q.s.y) < 650));
    return [...own, ...beside];
  }
  update(x, y, dt) {
    if (!this.places) return;
    let next = null;
    for (const p of this.places) {
      const d = Math.hypot(p.s.x - x, p.s.y - y);
      const st = p.st;
      if (st) {
        st.dist = d;
        if (st.small.visible !== d < CLOSE + st.h) st.small.visible = d < CLOSE + st.h;
        if (d > DROP) this.drop(p);
      } else if (d < RAISE && p !== this.job?.place && (!next || d < next.d)) next = { p, d };
    }
    this.work(next?.p);
    lampsAt(U.uNight.value);
    this.clock -= dt;
    const tick = this.clock < 0;
    if (tick) this.clock = 2;
    for (const st of this.live.values()) {
      if (tick && st.dist < 700) st.sides.forEach((side, i) => st.panels.show(i, this.sim.nextAt(side.line, st.code)));
      if (st.dist < 650) this.crowd.update(st, dt, x, y);
    }
  }
  /** builds for a moment: a few milliseconds a frame in play, longer while the game is still loading */
  work(place) {
    if (!this.job && place) this.job = { place, steps: this.build(place) };
    if (!this.job) {
      this.ready = true;
      return;
    }
    const end = performance.now() + (this.ready ? SLICE : 60);
    do {
      const { done } = this.job.steps.next();
      if (done) {
        this.job = null;
        return;
      }
    } while (performance.now() < end);
  }
  /** raises one station and brings its pieces into the scene one after another */
  *build(place) {
    const { code, own, s } = place;
    const look = this.looks[code];
    const lines = own ? this.lines : Object.values(this.net.lines).filter((l) => l.st[code] !== undefined || l.loop?.code === code);
    const { kits, islands, sides } = yield* raise(this.net, lines, code, look, { busy: own, index: this.index });
    const group = new THREE.Group();
    const small = new THREE.Group();
    const panels = new Panels(sides.length);
    const map = ownSheet(s, look.look.sea);
    yield;
    const own1 = { name: nameMaterial(map), panel: panels.material };
    this.group.add(group);
    group.add(small);
    for (const [name, kit] of kits.all()) {
      if (kit.empty) continue;
      const mesh = kit.mesh(own1[name] || materials()[name], { cast: name === 'frame' || name === 'sheet' });
      mesh.userData.ownMat = name in own1;
      if (name === 'glow' || name === 'panel') mesh.receiveShadow = false;
      yield;
      (FAR.includes(name) ? group : small).add(mesh);
      yield;
    }
    const st = { code, h: platHalf(code), group, small, islands, panels, dist: Math.hypot(s.x, s.y), sides: [] };
    st.sides = sides.map((f) => ({ ...f, s0: f.roads[0].s0, sgn: f.roads[0].sgn, rows: f.isl.rows, people: [], t: 0, w: f.isl.row(0).w, st }));
    st.dist = Infinity;
    place.st = st;
    if (own) this.live.set(code, st);
  }
  drop(place) {
    const { st, code } = place;
    this.group.remove(st.group);
    dispose(st.group);
    this.live.delete(code);
    place.st = null;
  }
}
