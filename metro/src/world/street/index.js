// The life on the pavements beside the main roads: people on foot, stalls, bus shelters, parked vehicles, hoardings, planters under the viaducts.
// All of it is worked out from roads.json and piers.json as the camera comes near, always the same at the same place.
import * as THREE from 'three';
import { roadsOf } from '../../sim/traffic.js';
import { Ways } from './clear.js';
import { Folk } from './folk.js';
import { planters } from './medians.js';
import { Props } from './props.js';
import { Piece, RoadIndex, keyOf, piecesNear } from './roadside.js';
import { THINGS, furnish } from './things.js';
import { Town } from './town.js';

const LEVEL = {
  high: { view: 430, things: 3600, walkers: 620, share: 0.42 },
  low: { view: 200, things: 1100, walkers: 130, share: 0.12 },
};
const BEHIND = [1.5, 4.5, 7.5]; // metres behind a pavement at which the columns of a viaduct make it a median
const MOVED = 24; // metres of the camera after which it is looked at again what is near
const BUDGET = 2.5; // ms in one frame for new pieces of pavement
const HURRY = 14; // the same while the first ones are built
const CLOCK = 180; // seconds of the day after which stalls open or close

export class Pavements {
  /**
   * @param {THREE.Scene} scene, @param {object} roads roads.json
   * @param {{day: number, wet: boolean, quality?: string, ground: (x: number, y: number) => number, piers: Record<string, number[]>, ways?: object, lines: Record<string, object>,
   *   groups?: object[], base?: string, outlines?: (x: number, y: number) => number[][][], ready?: () => boolean}} o lines and groups: for the stations, which are not built over; base: address of the map files; outlines: walls of the towers and landmarks of one tile;
   *   ready: is the ground there yet?
   */
  constructor(scene, roads, { day, wet, quality = 'high', ground, piers, ways, lines, groups = [], base, outlines, ready = () => true }) {
    const level = LEVEL[quality] || LEVEL.high;
    Object.assign(this, { ground, piers, lines, ready, view: level.view, pieces: new Map(), queue: [], beds: [], late: 0, clock: -1 });
    this.roads = roadsOf(roads);
    this.index = new RoadIndex();
    this.ways = new Ways({ lines, piers, groups, ways, ground });
    this.town = new Town(base, outlines);
    this.group = new THREE.Group();
    scene.add(this.group);
    this.props = new Props(this.group, { most: level.things });
    this.folk = new Folk(this.group, { index: this.index, day, wet, most: level.walkers, share: level.share });
  }
  /** looks again at what is near, about every MOVED metres */
  scan(x, y) {
    this.at = [x, y];
    for (const [road] of piecesNear(this.roads, x, y, this.view + 260)) this.index.add(road);
    const near = new Set();
    this.queue = [];
    for (const [road, k] of piecesNear(this.roads, x, y, this.view))
      for (const side of [1, -1]) {
        const key = keyOf(road, side, k);
        near.add(key);
        if (!this.pieces.has(key)) this.queue.push({ road, side, k, key });
      }
    for (const [key, piece] of this.pieces) if (!near.has(key)) this.close(key, piece, x, y);
    this.beds = Object.values(this.lines).map((l) => planters(l, this.piers[l.id] || [], this, x, y, this.view));
    this.dirty = true;
  }
  /** pieces are kept a little longer than they are asked for, so that nothing blinks at the edge */
  close(key, piece, x, y) {
    const i = piece.n >> 1;
    if (Math.hypot(piece.x[i] - x, piece.y[i] - y) < this.view + 160) return;
    this.folk.close(piece);
    this.pieces.delete(key);
  }
  build({ road, side, k, key }) {
    const piece = new Piece(road, side, k);
    const mid = piece.at(piece.n / 2, piece.kerb);
    if (!this.town.ready(mid.x, mid.y)) return false;
    piece.survey(this.around);
    const near = this.ways.toStation(mid.x, mid.y);
    furnish(piece, { near, blocked: (x, y, r) => this.blocked(x, y, r, road) });
    piece.things = piece.things.filter((q) => this.keeps(piece, q));
    this.pieces.set(key, piece);
    this.folk.open(piece, near);
    this.dirty = true;
    return true;
  }
  /** hoardings keep away from the viaduct; nobody trades with the planters under it at their back */
  keeps(piece, q) {
    if (q.kind === 'hoarding' && this.ways.high.hit(q.x, q.y, 2)) return false;
    if (!THINGS[q.kind].trade && !THINGS[q.kind].back) return true;
    return !BEHIND.some((m) => {
      const p = piece.at(q.i, piece.kerb + piece.wide + m, (this.p ??= {}));
      return this.ways.under.hit(p.x, p.y, 1.2);
    });
  }
  get around() {
    return { index: this.index, clear: { hit: (x, y, r) => this.ways.clear.hit(x, y, r) || this.town.trees.hit(x, y, r) }, ground: this.ground };
  }
  blocked(x, y, r, road) {
    return this.town.hit(x, y, r) || this.ways.clear.hit(x, y, r) || !!this.index.at(x, y, r + 0.3, road);
  }
  /** builds what is missing as far as the time of one frame allows */
  work(x, y) {
    if (!this.queue.length || !this.ready() || !this.ways.around(x, y)) return;
    const end = performance.now() + (this.pieces.size ? BUDGET : HURRY);
    for (let n = this.queue.length; n > 0 && performance.now() < end; n--) {
      const q = this.queue.shift();
      if (!this.build(q)) this.queue.push(q);
    }
  }
  /**
   * @param {number} dt seconds, @param {number} t time of day in seconds, @param {number} x, @param {number} y the camera on the map
   * @param {{z: number, look: THREE.Vector3, night: number}} o height of the camera, the way it looks, darkness 0..1
   */
  update(dt, t, x, y, { z, look, night }) {
    if (!this.at || Math.hypot(this.at[0] - x, this.at[1] - y) > MOVED) this.scan(x, y);
    this.work(x, y);
    const clock = Math.floor(t / CLOCK);
    if (clock !== this.clock) this.dirty = true;
    this.late -= dt;
    if (this.dirty && (this.late < 0 || !this.queue.length)) {
      this.clock = clock;
      this.dirty = false;
      this.late = 0.5;
      this.props.fill(this.lists(), x, y, t);
    }
    this.props.night(night);
    this.folk.update(dt, t, x, y, { z, look, night });
  }
  *lists() {
    for (const p of this.pieces.values()) yield p.things;
    yield* this.beds;
  }
  /** below ground nothing of this is seen */
  show(on) {
    this.group.visible = on;
  }
  dispose() {
    this.props.dispose();
    this.folk.dispose();
    this.group.removeFromParent();
  }
}
