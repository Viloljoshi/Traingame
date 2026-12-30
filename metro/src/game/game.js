// One drive: the world, the trains, the player's work and the picture of every frame.
import * as THREE from 'three';
import { Player } from '../sim/player.js';
import { buildRake } from '../world/rake/index.js';
import { buildCab } from '../world/cab/index.js';
import { Crowd } from '../world/crowd.js';
import { Cameras } from './cameras.js';
import { Fleet, doorsOf, seatsOf } from './fleet.js';
import { Keys } from './keys.js';
import { carAt, placeCars } from './place.js';
import { Run } from './run.js';
import { World } from './world.js';

const VOLTS = 25;
const NOTCHES = 5;
const DAY = 86400;

export class Game {
  /**
   * @param {{renderer: THREE.WebGLRenderer, lines: Record<string, object>, data: object, hud: object, sound: object, voice: object,
   *   options: {line: string, stop: string, dir: 1|-1, day: number, time: number, rake: object, wet: boolean, watch: boolean, quality: string}}} o
   */
  constructor({ renderer, lines, data, hud, sound, voice, options }) {
    Object.assign(this, { renderer, lines, hud, sound, voice, o: options, line: lines[options.line], paused: false, warp: 1, day: options.day, lights: true });
    this.world = new World({ renderer, lines, data, day: options.day, wet: options.wet, quality: options.quality });
    this.scene = this.world.scene;
    this.cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.08, 30000);
    this.scene.add(this.cam);
    this.vel = new THREE.Vector3();
    this.was = new THREE.Vector3();
    this.gates = new Map();
    this.calls = new Map();
    this.boards = (id, dir) => this.board(id, dir);
    renderer.shadowMap.autoUpdate = false; // redrawn every second frame
    this.board0 = 0;
  }
  /** @param {(text: string) => void} status */
  async ready(status) {
    status('Laying out the city');
    await this.world.init();
    const { o, line, world } = this;
    this.fleet = new Fleet(this.scene, this.lines, { day: o.day, joined: world.joined, quality: o.quality });
    this.crowd = new Crowd(this.scene, o.quality === 'low' ? 0.45 : 1);
    this.begin(line, o);
    this.cams = new Cameras(this.cam, { ground: world.ground });
    this.keys = new Keys(this);
    status('Building the line');
    await this.settle();
    if (this.over) return;
    this.hud.begin(this);
    this.go = true;
    this.sound.setRake(this.rake);
  }
  begin(line, o) {
    const service = this.fleet.service(line);
    const booking = service.book(o.dir, o.stop, o.time);
    this.t = booking.t;
    this.rake = o.rake || booking.train.rake;
    this.p = new Player(line, this.rake, { s: booking.call.stop.s, dir: o.dir, limit: service.limit });
    service.player = this.p;
    service.reset(this.t);
    this.view = buildRake(this.rake);
    this.cab = buildCab(this.rake);
    this.attach();
    this.run = new Run({ service, player: this.p, demand: this.fleet.demand(line), booking, day: this.day, t: this.t, watch: o.watch, tell: (e, d) => this.told(e, d) });
    this.service = service;
    if (!o.watch) this.p.setMode('ATP');
    this.place();
  }
  /** the driver's cab sits in whichever car leads */
  attach() {
    for (const c of this.view.cars) this.scene.add(c);
    this.view.cars[0].add(this.cab.group);
  }
  /** builds what is near before the picture is shown, without freezing the page */
  async settle() {
    const end = performance.now() + 25000;
    do {
      this.look(0);
      await new Promise((r) => setTimeout(r, 0));
    } while (!this.over && !(this.world.ready && this.world.frame > 20) && performance.now() < end);
  }
  get ridden() {
    const { p, view, rake, line } = this;
    return { cars: view.cars, line, s: p.s, dir: p.dir, v: p.v, a: p.a, rake };
  }
  /** the service train followed in the views of other trains */
  get other() {
    const seen = this.fleet.views;
    if (!seen.has(this.followed)) this.followed = [...seen].sort((a, b) => a[1].d - b[1].d)[0]?.[0];
    const v = seen.get(this.followed);
    if (!v) return null;
    const x = this.followed;
    return { cars: v.view.cars, line: v.line, s: x.s, dir: x.dir, v: x.v, a: x.a, rake: x.rake, x };
  }
  told(event, data = {}) {
    const d = { ...data, line: this.line, change: data.stop ? this.world.changes(data.stop) : [] };
    this.hud.told(event, d, this);
    if (event === 'chime') this.sound.chime();
    else if (event === 'doors') this.sound.doors(data.open);
    if (this.voice && event !== 'chime') this.voice.say(event, d);
  }
  place() {
    placeCars(this.view.cars, this.line, this.p.s, this.p.dir, this.rake.carL);
  }
  /** @param {number} dt seconds since the last picture */
  frame(dt) {
    if (!this.go) return;
    const step = this.paused ? 0 : dt * this.warp;
    if (step) this.advance(step);
    this.look(step, dt);
    if (step) {
      this.hear(step);
      this.hud.update(step, this);
    }
  }
  advance(dt) {
    this.t += dt;
    const { p } = this;
    this.lever(dt);
    p.step({ dt, ahead: this.service.ahead(p) });
    if (p.crashed && !this.ended) this.end('crash');
    if (!this.ended) this.run.update(dt, this.t);
    if (this.t >= DAY && !this.ended) this.end('night');
  }
  /** the handle moves while a key is held, by notches */
  lever(dt) {
    const { p, keys } = this;
    if (p.mode === 'ATO') return;
    const way = keys.lever;
    this.pull = way ? (this.pull || 0) - dt : 0;
    if (way && this.pull <= 0) {
      this.setNotch(Math.round(p.notch * NOTCHES) + way);
      this.pull = this.pull === 0 ? 0.28 : 0.13;
    }
  }
  setNotch(n) {
    const { p } = this;
    if (p.mode === 'ATO') this.setMode('ATP');
    p.jog = 0;
    p.notch = Math.max(-1, Math.min(1, n / NOTCHES));
  }
  setMode(mode) {
    this.p.setMode(mode);
    this.hud.told('mode', { mode }, this);
  }
  end(why) {
    this.ended = why;
    this.p.notch = -1;
    this.voice?.stop();
    this.hud.told('end', { why }, this);
  }
  /** everything seen: trains, world, people, camera @param {number} dt game time, @param {number} real time for the camera */
  look(dt, real = dt) {
    const { cams, p, world } = this;
    this.place();
    this.standing();
    const stop = this.near();
    const eye = this.cab.eye;
    if (cams) cams.update(real, { me: this.ridden, other: this.other, stations: world.stationsOf(this.line), eye, stop, dir: p.dir });
    const at = this.where();
    this.vel.copy(this.cam.position).sub(this.was).divideScalar(Math.max(dt, 0.001));
    if (!dt || this.vel.lengthSq() > 1e5) this.vel.set(0, 0, 0);
    this.was.copy(this.cam.position);
    world.update(dt, { t: this.t, cam: this.cam, vel: this.vel, line: at.line, s: at.s, gates: this.gates, boards: this.boards });
    const night = Math.max(world.env.open.night, world.under);
    const pos = this.cam.position;
    this.fleet.update(dt, this.t, { x: pos.x, y: -pos.z, z: pos.y, under: world.under > 0.5 }, { keep: this.line, night: world.env.open.night });
    this.dress(dt, night);
    this.folk(dt);
    this.renderer.toneMappingExposure = 1.02 + world.env.open.night * 0.32 * (1 - world.under) + world.under * 0.1;
    this.renderer.render(this.scene, this.cam);
  }
  /** the stop shown by the station views: the one stood at, or the next */
  near() {
    const { run } = this;
    if (!run) return this.line.stops[0];
    return run.phase === 'dwell' || run.phase === 'closing' ? run.stop : (this.p.target ?? run.dest);
  }
  /** the line and the place on it the camera is at */
  where() {
    const { cams, p, line } = this;
    if (!cams) return { line, s: p.s };
    if (['platform', 'stop'].includes(cams.view)) return { line, s: this.near().s };
    const t = cams.t;
    if (cams.view === 'free') return { line, s: p.s };
    if (cams.spot !== null) return { line: t.line, s: cams.spot };
    if (cams.view === 'cab' || cams.view === 'desk') return { line: t.line, s: t.s + (t.dir * t.cars.length * t.rake.carL) / 2 };
    if (cams.view === 'rear') return { line: t.line, s: t.s - (t.dir * t.cars.length * t.rake.carL) / 2 };
    return { line: t.line, s: t.s };
  }
  /** which trains stand at which platforms, and how far their doors are open */
  standing() {
    this.gates.clear();
    this.calls.clear();
    const { p, run } = this;
    for (const line of this.fleet.near)
      for (const x of this.fleet.service(line).trains) {
        if (!x.call) continue;
        const key = `${x.call.stop.id}:${x.dir}`;
        const { off } = this.fleet.demand(line).flows(this.day, this.t, x.dir);
        this.gates.set(key, x.doors);
        this.calls.set(key, { open: x.doors, shut: x.call.out - x.q < 5, off: off[x.call.stop.i] * seatsOf(x.rake), train: x });
      }
    if (!run || (run.phase !== 'dwell' && run.phase !== 'closing')) return;
    const key = `${run.stop.id}:${p.dir}`;
    const open = Math.max(p.doors.left, p.doors.right);
    this.gates.set(key, open);
    this.calls.set(key, { open, shut: run.shut, off: run.leaving, train: p });
  }
  /** lamps, doors, signs and the cab of the player's train */
  dress(dt, night) {
    const { p, view, run, cams, world, line } = this;
    const inCab = cams?.inside === 'cab';
    const seated = inCab && cams.view !== 'rear';
    view.cab(seated);
    this.cab.group.visible = seated;
    // a closed cab has its own walls; from an open one the saloon is seen behind
    view.cars[0].children[0].visible = !seated || this.cab.open;
    view.update({ dt, v: p.v, doors: p.doors, night: this.lights ? night : 0, front: true, dest: run.dest, next: run.next, lit: true });
    const bore = line.kindAt(p.front) === 'bore';
    world.lamps(view.cars[0], this.lights);
    if (this.cab.group.visible) this.cab.update(this.dials(dt, night, bore));
  }
  dials(dt, night, bore) {
    const { p, run } = this;
    const next = p.target;
    return {
      dt,
      v: p.v * 3.6,
      notch: p.mode === 'ATO' ? Math.max(-1, Math.min(1, (p.effort || 0) / p.rake.accel)) : p.notch,
      mode: p.mode,
      doors: p.doors,
      next: run.next || run.dest,
      dest: run.dest,
      dist: next ? Math.max(0, (next.s - p.s) * p.dir) : 0,
      clock: this.t,
      night,
      tunnel: bore ? 1 : 0,
      volts: VOLTS - Math.max(0, p.effort || 0) * 0.9,
      brake: Math.max(0, -(p.effort || 0) / p.rake.brake),
      alarm: p.alarm === 'emergency' ? 'EMERGENCY BRAKE' : p.alarm ? 'BRAKE  ब्रेक लावा' : false,
    };
  }
  folk(dt) {
    const { x, y, z } = this.cam.position;
    const sets = this.world.close.filter((l) => this.fleet.near.includes(l)).map((line) => ({ line, stations: this.world.stationsOf(line), calls: this.calls, waiting: (stop, dir) => this.waiting(line, stop, dir) })); // prettier-ignore
    const trains = [{ view: this.view, rake: this.rake, load: this.p.load, id: 1 }];
    for (const [q, v] of this.fleet.views) if (v.full) trains.push({ view: v.view, rake: q.rake, load: this.fleet.loadOf(q, v.line, this.t), id: q.n });
    this.crowd.update(dt, { x, y: -z, z: y, look: this.world.look, sets, trains });
  }
  waiting(line, stop, dir) {
    // worked out now and then: it changes slowly
    const key = `${stop.id}:${dir}`;
    this.queue ??= new Map();
    const old = this.queue.get(key);
    if (old && Math.abs(this.t - old.t) < 4) return old.n;
    const n = this.fleet.waiting(line, stop, dir, this.t);
    this.queue.set(key, { t: this.t, n });
    return n;
  }
  board(id, dir) {
    const line = this.lines[id.slice(0, id.indexOf('-'))];
    const service = this.fleet.services.get(line);
    const stop = line?.stops.find((q) => q.id === id);
    return service && stop ? service.board(stop, dir, 3) : [];
  }
  hear(dt) {
    const { p, line, cams, world, cam } = this;
    const at = this.where();
    const head = this.view.cars[0].position;
    const gap = Math.min(...this.view.cars.map((c) => c.position.distanceTo(cam.position)));
    const here = line.at(p.front, p.dir, 1, (this.oh ??= {}));
    const others = [...this.fleet.views].filter(([, v]) => v.d < 160).map(([x, v]) => ({ d: v.d, v: x.v }));
    this.sound.update({
      dt,
      v: p.v,
      a: p.a,
      notch: p.mode === 'ATO' ? (p.effort || 0) / p.rake.accel : p.notch,
      kind: here.kind,
      curve: here.curve,
      grade: here.grade,
      inside: cams.inside,
      load: p.load,
      gap: cams.inside === 'out' ? Math.min(gap, head.distanceTo(cam.position)) : 0,
      doors: p.doors,
      station: line.stops.some((q) => Math.abs(q.s - at.s) < line.platform),
      street: (1 - world.under) * (cams.inside === 'out' ? 1 : 0.15),
      rain: world.env.wet ? 1 - world.under : 0,
      others,
    });
  }
  press(k) {
    this.keys?.press(k);
  }
  pause(on) {
    if (this.ended) return; // the end card stays
    this.paused = on;
    this.sound.pause?.(on);
    this.hud.pause(on);
  }
  resize() {
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.updateProjectionMatrix();
  }
  dispose() {
    this.over = true;
    this.keys?.dispose();
    this.voice?.stop();
    this.sound.stop();
    if (this.view) this.view.cars[0].children[0].visible = true;
    for (const c of this.view?.cars || []) c.removeFromParent();
    this.cab?.group.removeFromParent();
    this.view?.dispose();
    this.cab?.dispose();
    this.fleet?.dispose();
    this.crowd?.dispose();
    this.world.dispose();
    this.renderer.shadowMap.autoUpdate = true;
  }
}
export { carAt, doorsOf };
