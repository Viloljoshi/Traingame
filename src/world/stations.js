// The stations around the player: raised a little every frame from their measured looks, taken down again when far behind, with their indicators and crowds.
import * as THREE from 'three';
import { platHalf } from '../sim/network.js';
import { Crowd } from './crowd.js';
import { dispose } from './mesher.js';
import { EDGE, PH } from './platformShape.js';
import { codeOf, lookName, stationLooks } from './stations/looks.js';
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
  /** @param {import('../sim/neighbours.js').Neighbours} [neighbours] whose trains stop at the other platforms */
  constructor(scene, net, lines, people, sim, index = null, neighbours = null) {
    Object.assign(this, { net, lines, people, sim, index, neighbours });
    this.group = new THREE.Group();
    scene.add(this.group);
    /** finished stations by code; `sides` are the platform edges where trains stop */
    this.live = new Map();
    /** and those of other railways only, by the name of their looks */
    this.guests = new Map();
    this.clock = 0;
    this.crowd = new Crowd(people, sim, (line) => this.simOf(line));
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
  /** the traffic on a line */
  simOf(line) {
    return this.neighbours?.of(line) ?? this.sim;
  }
  /** every finished station with people on it */
  *busy() {
    yield* this.live.values();
    yield* this.guests.values();
  }
  /** own stations, and those of the other railway that stand beside them */
  around() {
    const place = (name, own) => ({ name, code: codeOf(name), own, s: this.net.stations[codeOf(name)] });
    const own = this.codes.filter((c) => this.looks[c]).map((c) => place(lookName(this.looks, this.sys, c), true));
    const above = own.filter((p) => this.looks[p.name].with).map((p) => place(this.looks[p.name].with, false)); // the other storey of Sandhurst Road
    const beside = Object.keys(this.looks)
      .map((name) => place(name, false))
      .filter((p) => p.s && !this.codes.includes(p.code))
      .filter((p) => own.some((q) => Math.hypot(p.s.x - q.s.x, p.s.y - q.s.y) < 650));
    return [...own, ...above, ...beside];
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
    for (const st of this.busy()) {
      if (tick && st.dist < 700) st.sides.forEach((side, i) => st.panels.show(i, this.simOf(side.line).nextAt(side.line, st.code)));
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
    const { code, name, own, s } = place;
    const look = this.looks[name];
    const calling = Object.values(this.net.lines).filter((l) => l.st[code] !== undefined);
    const lines = own ? this.lines : calling.filter((l) => (l.sys === 'HB') === !!look.harbour);
    const guests = this.neighbours && own ? calling.filter((l) => l.sys !== this.sys) : [];
    const { kits, islands, sides } = yield* raise(this.net, lines, code, look, { busy: own || !!this.neighbours, index: this.index, guests });
    const group = new THREE.Group();
    const small = new THREE.Group();
    const panels = new Panels(sides.length);
    const map = ownSheet(s, look.look.sea);
    yield;
    const own1 = { name: nameMaterial(map), panel: panels.material };
    this.group.add(group);
    group.add(small);
    for (const [part, kit] of kits.all()) {
      if (kit.empty) continue;
      const mesh = kit.mesh(own1[part] || materials()[part], { cast: part === 'frame' || part === 'sheet' });
      mesh.userData.ownMat = part in own1;
      if (part === 'glow' || part === 'panel') mesh.receiveShadow = false;
      yield;
      (FAR.includes(part) ? group : small).add(mesh);
      yield;
    }
    const st = { code, h: platHalf(code), group, small, islands, panels, dist: Math.hypot(s.x, s.y), sides: [] };
    st.sides = sides.map((f) => ({ ...f, s0: f.roads[0].s0, sgn: f.roads[0].sgn, rows: f.isl.rows, people: [], t: 0, w: f.isl.row(0).w, st }));
    st.dist = Infinity;
    place.st = st;
    if (own) this.live.set(code, st);
    else if (sides.length) this.guests.set(name, st);
  }
  drop(place) {
    const { st, code, own, name } = place;
    this.group.remove(st.group);
    dispose(st.group);
    if (own) this.live.delete(code);
    else this.guests.delete(name);
    place.st = null;
  }
}
