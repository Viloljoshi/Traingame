// The stations of a line: built when the camera comes near, a little in every frame, and taken away again when it has gone.
import * as THREE from 'three';
import { Displays } from './displays.js';
import { paintSheet } from './art.js';
import { airLeaf, airMaterials, airSign, hallMaterials, lightUp } from './materials.js';
import { ceilingOf } from './bore/ceilings.js';
import { outline } from './outline.js';
import { STANDS, TOP, planOf, platformOf } from './plan.js';
import { raise } from './raise.js';

const FULL = 560; // metres from the end of the platform at which the finished station is begun
const NEAR = 900; // and the plain shape of it
const GONE = 1400;
const SLICE = 3; // ms of building in one frame; the last step begun may run over by about as much
const SMALL = 260; // metres beyond which the small things are left out
const DIRS = [1, -1];

let fonts;
/** the lettering must have come before the signs are painted; without it the machine's own is used after a while */
const lettering = () =>
  (fonts ||= document.fonts
    ? Promise.race([
        Promise.all(
          ['600 20px Mukta', '700 20px Mukta', '800 20px Mukta', '500 20px "Barlow Condensed"', '600 20px "Barlow Condensed"', '700 20px "Barlow Condensed"'].map((f) =>
            document.fonts.load(f, 'अA'),
          ),
        ),
        new Promise((r) => setTimeout(r, 4000)),
      ]).catch(() => null)
    : Promise.resolve());

/** one station on the map: its plan, what stands of it, and the work still to be done */
class Site {
  constructor(line, stop, o) {
    Object.assign(this, { line, stop, o, plan: null, shape: null, full: null, work: null, night: -1 });
    const p = line.at(stop.s, 1, 0);
    Object.assign(this, { x: p.x, y: p.y, z: p.z });
  }
  measure() {
    return (this.plan ||= planOf(this.line, this.stop, this.o));
  }
  /** @returns {number} metres from the camera to the platform */
  away(x, y, z) {
    const flat = Math.hypot(x - this.x, y - this.y) - this.line.platform;
    return Math.hypot(Math.max(0, flat), z - this.z);
  }
}

export class Stations {
  /**
   * @param {THREE.Scene} scene, @param {import('../../sim/line.js').Line} line
   * @param {{groundAt?: (x: number, y: number) => number, groups?: object[], piers?: number[], ways?: object, quality?: string}} [o]
   *   groups = interchanges(lines); piers = the entry of the line in public/metro/piers.json, which says where columns stand off the carriageways;
   *   ways = public/metro/ways.json, the places of stairs and entrances
   */
  constructor(scene, line, { groundAt = null, groups = [], piers = null, ways = null, quality = 'high' } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'stations';
    scene.add(this.group);
    this.line = line;
    this.quality = quality;
    this.sites = line.stops.map((stop) => new Site(line, stop, { groundAt, groups, piers, ways }));
    this.ready = false;
    this.since = 0;
    lettering().then(() => (this.ready = true));
  }
  /**
   * Call once a frame with the place of the camera on the map.
   * @param {{night?: number, clock?: number, gates?: Map<string, number>|((stopId: string, dir: number) => number), boards?: (stopId: string, dir: number) => {dest: {mr: string, en: string}, mins: number}[]}} state
   *   gates as a Map has keys like '3-BKC:1' and '3-BKC:-1'
   */
  update(x, y, z, state = {}) {
    if (!this.ready) return;
    lightUp(state.night ?? 0);
    const order = this.sites.map((site) => [site.away(x, y, z), site]).sort((a, b) => a[0] - b[0]);
    for (const [away, site] of order) this.look(site, away, z);
    this.build(order);
    if (this.since++ % 20 === 0) for (const [, site] of order) site.full?.displays.update(state);
    const at = typeof state.gates === 'function' ? state.gates : (id, dir) => state.gates?.get?.(`${id}:${dir}`) ?? 0;
    for (const site of this.sites)
      for (const mat of site.full?.moving || []) DIRS.forEach((dir, i) => mat.userData.gate.value.setComponent(i, at(site.stop.id, dir) || 0));
  }
  /** what of a station is wanted and shown at this distance */
  look(site, away, z) {
    if (away > GONE) return this.clear(site);
    if (away < NEAR && !site.work && !site.full) {
      if (away < FULL) site.work = this.whole(site);
      else if (!site.shape) site.work = this.plain(site);
    }
    const { full, shape } = site;
    if (shape) shape.visible = !full;
    if (!full) return;
    for (const m of full.small) m.visible = away < SMALL;
    if (site.plan.kind !== 'bore') return;
    const top = site.plan.ground(site.x, site.y);
    if (full.hall) full.hall.visible = z < top - 1;
    if (full.street) full.street.visible = z > top - 9;
  }
  build(order) {
    const end = performance.now() + SLICE;
    for (const [, site] of order)
      while (site.work) {
        if (site.work.next().done) site.work = null;
        if (performance.now() > end) return;
      }
  }
  *plain(site) {
    const p = site.measure();
    yield;
    const kits = yield* outline(p);
    if (!kits) return;
    const air = airMaterials();
    site.shape = new THREE.Group();
    kits.each((k, name) => !k.empty && site.shape.add(k.mesh(air[name], { cast: name === 'main' })));
    this.group.add(site.shape);
  }
  *whole(site) {
    const p = site.measure();
    yield;
    const map = yield* paintSheet(p, this.quality === 'low' ? 0.5 : 1);
    const displays = new Displays(p);
    yield;
    const parts = yield* raise(p);
    const full = { group: new THREE.Group(), small: [], moving: [], own: [], maps: [map], displays };
    for (const [name, kits] of Object.entries(parts)) {
      full[name] = new THREE.Group();
      full.group.add(full[name]);
      yield* this.meshes(full, full[name], kits, this.materials(full, name, p, map, displays.map));
    }
    site.full = full;
    this.group.add(full.group);
  }
  materials(full, name, p, map, live) {
    if (name === 'hall') {
      const c = ceilingOf(p);
      const set = hallMaterials({
        edge: p.edge,
        ceiling: c.height(0, 1) - TOP,
        lamps: c.lamps,
        post: [p.posts, p.pitch, 0.36, 0.5],
        line: p.colour,
        wall: p.theme.colours[0],
        door: p.bay,
      });
      const own = { ...set, sign: set.sign(map), panel: set.sign(live) };
      full.own.push(...Object.values(own));
      full.moving.push(own.leaf, own.pane);
      return own;
    }
    const own = { sign: airSign(map), panel: airSign(live), ...airLeaf() };
    full.own.push(...Object.values(own));
    full.moving.push(own.leaf, own.pane);
    return { ...airMaterials(), ...own };
  }
  *meshes(full, group, kits, mats) {
    for (const name of kits.names) {
      const k = kits[name];
      if (k.empty) continue;
      const mesh = k.mesh(mats[name], { cast: name === 'main' && group !== full.hall, order: name === 'glass' || name === 'pane' ? 5 : 0 });
      group.add(mesh);
      if (name === 'small' || name === 'panel') full.small.push(mesh);
      yield;
    }
  }
  clear(site) {
    site.work = null;
    if (site.shape) this.drop(site.shape);
    if (site.full) {
      this.drop(site.full.group);
      for (const m of site.full.own) m.dispose();
      for (const t of site.full.maps) t.dispose();
      site.full.displays.dispose();
    }
    site.shape = site.full = null;
  }
  drop(group) {
    group.traverse((m) => m.geometry?.dispose());
    this.group.remove(group);
  }
  /**
   * Waiting places beside the doors and the ways off the platform of one direction, for the crowd.
   * @param {string|object} stop a stop of the line or its id, @param {1|-1} dir
   */
  platforms(stop, dir) {
    const id = typeof stop === 'string' ? stop : stop.id;
    const site = this.sites.find((q) => q.stop.id === id);
    return site ? platformOf(site.measure(), dir) : null;
  }
  /**
   * The columns of a station in the open; the viaduct has none there.
   * @returns {{s: number, left: number, right: number}[]} metres along the line, offsets of the columns to the left of it (0 and 0: one in the middle)
   */
  piers(stop) {
    const site = this.sites.find((q) => q.stop.id === (typeof stop === 'string' ? stop : stop.id));
    const p = site?.measure();
    return !p || p.kind === 'bore' || p.high < STANDS ? [] : p.legs.map(({ d, left, right }) => ({ s: site.stop.s + d, left, right }));
  }
  /** true when nothing is left to build near the camera */
  get idle() {
    return this.ready && !this.sites.some((q) => q.work);
  }
  dispose() {
    for (const site of this.sites) this.clear(site);
    this.group.removeFromParent();
  }
}
