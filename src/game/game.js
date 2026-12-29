// One run: owns the simulation, the world and the cameras, and moves them forward together.
import * as THREE from 'three';
import { Neighbours } from '../sim/neighbours.js';
import { isEmpty, leavesAt } from '../sim/empties.js';
import { Sim } from '../sim/traffic.js';
import { Env, U } from '../world/env.js';
import { Tiles } from '../world/tiles.js';
import { Track } from '../world/track.js';
import { SignalLamps } from '../world/signalLamps.js';
import { Yards } from '../world/yards/yards.js';
import { fitRouteLights, leadsTo, routesSet } from '../world/routeLights.js';
import { TrackIndex } from '../world/trackIndex.js';
import { Tunnels } from '../world/tunnels.js';
import { Stations } from '../world/stations.js';
import { Beside } from '../world/stations/beside.js';
import { clearSites } from '../world/stations/sites.js';
import { People } from '../world/people.js';
import { Trains, carFrame } from '../world/trains.js';
import { Foliage } from '../world/foliage.js';
import { Post } from '../world/post.js';
import { skyC } from '../world/tiles.js';
import { TrainTag } from './trainTag.js';
import { Cameras } from './cameras.js';
import { Cab } from '../world/cab.js';
import { Player } from './player.js';
import { Announcer } from '../audio/announce.js';
import { meet } from '../audio/drive.js';
import { dispose } from '../world/mesher.js';
import { callingPoints } from '../sim/route.js';
import { PlatformCalls } from './platformCalls.js';
import { hm } from '../ui/dom.js';
import { Keeper } from './keeper.js';
import { restoreGame } from './snapshot.js';
import { Pace } from './pace.js';

const WARM = 300;
const BESIDE = 1.5; // hours of the other railways' rakes that are made ready
const HABITS = [[0.22], [0.2, 0.25], [0.9], [0.18, 0.7], [1.5], [0.3, 0.2, 0.2]]; // how different motormen use the horn: seconds per blast
export class Game {
  constructor({ renderer, net, netData, trips, hud, sound, saves, options: o }) {
    Object.assign(this, { renderer, net, hud, sound, o });
    this.lines = Object.values(net.lines).filter((l) => l.sys === o.trip.sys);
    this.ann = new Announcer(sound);
    this.muted = sound.vol === 0;
    const seen = new Set();
    for (const t of trips)
      if (t.sys === o.trip.sys) {
        const k = JSON.stringify([t.l, t.to]);
        if (!seen.has(k)) seen.add(k);
      }
    const at = (o.startStop ? o.trip.s[o.startStop][1] * 60 : leavesAt(o.trip)) - 50;
    const { saved } = o; // a game to go on with, see snapshot.js
    const t0 = saved ? saved.own.t / 60 : (at - WARM) / 60;
    const day = { sys: o.trip.sys, day: o.day, t0, chaos: o.chaos, wet: o.wet, skip: o.trip.n, seed: saved?.seed ?? (Date.now() % 1e6) | 0 };
    this.neighbours = new Neighbours(net, trips, day);
    this.sim = new Sim(net, trips, { ...day, joined: true });
    this.sim.keep = (t) => this.visible(t);
    this.neighbours.keepWhile(this.sim.keep);
    this.sim.beside = () => this.neighbours.trains;
    for (let i = 0; i < WARM * 2 && !saved; i++) {
      this.sim.step(0.5);
      this.neighbours.step(0.5, false);
    }
    this.p = new Player(this.sim, o.trip, o);
    if (saved) restoreGame(this, saved, trips);
    else this.neighbours.makeRoom(this.p.t);
    this.keeper = new Keeper(this, saves, o.slot);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.12, 16000);
    this.env = new Env(this.scene, { wet: o.wet, shadows: o.quality !== 'low', renderer });
    const index = new TrackIndex(
      Object.values(net.lines),
      [...net.jns.values()].filter((j) => j.used),
    );
    const tunnels = (this.tunnels = new Tunnels(this.scene, this.lines));
    this.tiles = new Tiles(this.scene, netData, { index, tunnels, tell: (lost) => this.scenery(lost) });
    clearSites(this.tiles);
    fitRouteLights(net);
    this.track = new Track(this.scene, net, this.lines, { tiles: this.tiles, tunnels, index });
    this.beside = new Beside(this.scene, net, this.lines, { tiles: this.tiles, tunnels, index });
    this.yards = new Yards(this.scene, index, this.track);
    this.lamps = new SignalLamps(this.scene, this.lines, index);
    this.people = new People(this.scene, o.quality === 'low' ? 0.4 : 1);
    this.stations = new Stations(this.scene, net, this.lines, this.people, this.sim, index, this.neighbours);
    this.trains = new Trains(this.scene, o.trip.sys, this.people, this.net.stations);
    this.cab = new Cab(this.scene, this.p.t.rake, this.p.t.rakeId);
    this.spot = new THREE.SpotLight('#fff0cc', 0, 260, 0.2, 0.7, 1.1);
    this.scene.add(this.spot, this.spot.target);
    this.foliage = new Foliage(this.scene, this.tiles, this.lines, o.quality);
    if (o.quality !== 'low') this.post = new Post(renderer);
    this.pace = new Pace(() => this.fit());
    renderer.shadowMap.autoUpdate = false; // redrawn every second frame, see draw()
    this.count = 0;
    this.keys = {};
    this.cams = new Cameras(this, this.cam);
    this.warp = 1;
    this.under = 0;
    this.paused = false;
    this.sim.onMsg = (m) => this.relay(m);
    this.vel = new THREE.Vector3();
    this.tag = new TrainTag(this);
    this.bind();
    this.stationName = (c) => net.stations[c];
    this.calls = new PlatformCalls(this);
    this.route = callingPoints(this.p.t);
    this.hud.route(this.route, net);
    if (saved) this.cams.set(saved.view);
  }
  /** every train that can be seen or heard from here: those of the own railway, and of the others where their tracks are near */
  get traffic() {
    return [...this.sim.trains, ...this.neighbours.trains];
  }
  visible(t) {
    const a = t.path.at(t.p, {}),
      b = this.p?.t.path.at(this.p.t.p, {});
    return b && Math.hypot(a.x - b.x, a.y - b.y) < 900;
  }
  relay(m) {
    const p = this.p.t.path.at(this.p.t.p, {});
    if (m.train) {
      const o = this.sim.trains.find((t) => t.id === m.train);
      if (!o) return;
      const a = o.path.at(o.p, {});
      if (Math.hypot(a.x - p.x, a.y - p.y) > 9000) return;
    } else if (m.line && m.s0 !== undefined) {
      const a = this.net.lines[m.line].at(m.s0, {});
      if (Math.hypot(a.x - p.x, a.y - p.y) > 9000) return;
    }
    this.hud.message(m);
  }
  /** scenery files stopped coming, or come again. Until they do, there is nothing to build the city from. */
  scenery(lost) {
    this.hud?.message(
      lost
        ? { kind: 'alert', text: 'Scenery is not loading. The game keeps asking and it will come back by itself once the connection does.' }
        : { kind: 'info', text: 'Scenery is loading again' },
    );
  }
  bind() {
    const kd = (e) => {
        if (e.target.closest?.('input,select')) return;
        const k = e.key === ' ' ? 'space' : e.key.toLowerCase();
        const fly = this.cams.view === 'free';
        if (k === 'arrowup' && !fly) this.keys.w = true;
        if (k === 'arrowdown' && !fly) this.keys.s = true;
        this.keys[k] = true;
        if (k === 'space') this.sound.horn(!this.paused);
        if (['space', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
        if (!e.repeat) this.press(k);
      },
      ku = (e) => {
        const k = e.key === ' ' ? 'space' : e.key.toLowerCase();
        if (k === 'arrowup') this.keys.w = false;
        if (k === 'arrowdown') this.keys.s = false;
        this.keys[k] = false;
        if (k === 'space') this.sound.horn(false);
      };
    const el = this.renderer.domElement;
    let drag = null;
    let down = null;
    const pd = (e) => {
        drag = [e.clientX, e.clientY];
        down = drag;
        el.setPointerCapture(e.pointerId);
      },
      pm = (e) => {
        if (!drag) return;
        this.cams.drag(e.clientX - drag[0], e.clientY - drag[1]);
        drag = [e.clientX, e.clientY];
      },
      pu = (e) => {
        const still = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6;
        drag = down = null;
        if (still) this.tag.click(e.clientX, e.clientY);
      },
      wh = (e) => this.cams.wheel(e.deltaY),
      bl = () => {
        this.keys = {};
        this.sound.horn(false);
      };
    const L = [
      [window, 'keydown', kd],
      [window, 'keyup', ku],
      [window, 'blur', bl],
      [el, 'pointerdown', pd],
      [el, 'pointermove', pm],
      [el, 'pointerup', pu],
      [el, 'wheel', wh, { passive: true }],
    ];
    for (const [a, b, c, d] of L) a.addEventListener(b, c, d);
    this.unbind = () => {
      for (const [a, b, c] of L) a.removeEventListener(b, c);
    };
  }
  press(k) {
    const p = this.p;
    if (k === 'p' || k === 'escape') {
      this.pause(!this.paused);
      return;
    }
    if (this.paused || p.crashed) return;
    if (k === 'k') {
      const { ok, text } = this.keeper.save();
      this.hud.message({ kind: ok ? 'clear' : 'warn', text });
      return;
    }
    if (/^[1-9]$/.test(k)) {
      this.cams.pick(k);
      return;
    }
    if ((k === '[' || k === ']') && this.cams.view.startsWith('other')) {
      this.cams.follow(k === ']' ? 1 : -1);
      return;
    }
    if (k === 'e') {
      p.emergency = !p.emergency || p.t.v > 0.5;
      p.emit('dump');
    } else if (k === 'q') p.ack();
    else if (k === 'd') p.toggleDoors();
    else if (k === 'v') p.wiper = (p.wiper + 1) % 3;
    else if (k === 'l') p.lights = (p.lights + 1) % 3;
    else if (k === 'b') this.sound.bell(2);
    else if (k === 'c') this.cams.next();
    else if (k === 'm') {
      this.muted = !this.muted;
      this.sound.mute(this.muted);
    } else if (k === 'j') this.hud.toggleStops(p, this.net);
    else if (k === 'n') this.hud.toggleMap();
    else if (k === 'i') this.tag.toggle();
    else if (k === 'h') this.hud.toggleBare();
    else if (k === 'a') {
      p.o.auto = !p.o.auto;
      if (!p.o.auto) this.warp = 1;
      this.hud.message({ kind: 'info', text: p.o.auto ? 'Autopilot has the handle' : 'You have the handle' });
    } else if (k === 't') {
      if (p.o.auto) this.warp = this.warp >= 8 ? 1 : this.warp * 2;
      else this.hud.message({ kind: 'info', text: 'Faster time needs the autopilot. Press A first.' });
    }
  }
  pause(v) {
    if (this.shown || this.p.finished) return;
    this.paused = v;
    this.sound.pause(v);
    if (v) this.hud.pause(this.p);
    else this.hud.panel.hidden = true;
  }
  async ready(status) {
    this.sound.pause(false);
    await Promise.all([this.tiles.init(), this.yards.load()]);
    const a = this.p.t.path.at(this.p.t.p, {});
    status('Building the city');
    const t0 = performance.now();
    while (performance.now() - t0 < 20000) {
      this.tiles.update(a.x, a.y);
      for (let i = 0; i < 6; i++) this.track.update(a.x + i * 0.01, a.y);
      this.beside.update(a.x, a.y);
      this.stations.update(a.x, a.y, 0.1);
      this.foliage.update(a.x, a.y);
      if (this.tiles.ready && this.track.at && this.stations.ready) break;
      await new Promise((r) => setTimeout(r, 25));
    }
    status('Bringing out the rakes');
    await this.trains.warm([...this.sim.kinds(), ...this.neighbours.kinds(BESIDE)]);
    this.yards.stock(this.trains, this.sim.kinds(), this.sim);
    this.yards.update(a.x, a.y);
    await this.renderer.compileAsync(this.scene, this.cam);
    this.go = true;
    this.tiles.provide(this.p.t.path, this.p.t.p);
    if (this.o.saved) return this.hud.message({ kind: 'info', text: 'The game goes on where you saved it' });
    this.welcome();
  }
  /** the announcer in the train says where it goes, a moment after it has become that train */
  welcome() {
    const { trip } = this.p.t;
    if (isEmpty(trip)) return;
    setTimeout(() => {
      if (this.go && this.p.t.trip === trip) this.ann.depart(trip.to, trip.f, this.cams.inside ? 1 : 0.45);
    }, 2500);
  }
  /** the player's empty rake has become the train it forms: whatever followed the old one follows the new one @param {{from: object, turned: boolean}} e */
  becomes({ from, turned }) {
    const { t } = this.p;
    const { trip } = t;
    if (this.tag.on?.t === from) this.tag.hide();
    if (turned) this.cams.reset(); // the driver walks to the other end
    this.route = callingPoints(t);
    this.hud.route(this.route, this.net);
    this.tiles.provide(t.path, t.p);
    const kind = trip.f ? 'fast' : 'slow';
    this.hud.message({
      kind: 'clear',
      text: `This is now the ${hm(trip.s[0][1])} ${kind} to ${this.net.stations[trip.to].n}. People are getting on.${turned ? ' You have changed ends.' : ''}`,
    });
    this.welcome();
  }
  resize() {
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.updateProjectionMatrix();
    this.fit();
  }
  /** size of the picture the scene is drawn at, before it is stretched over the window */
  fit() {
    const r = this.renderer.getPixelRatio() * (this.post ? this.pace.scale : 1);
    this.H = innerHeight * r * 0.9;
    this.post?.resize(Math.round(innerWidth * r), Math.round(innerHeight * r));
  }
  events() {
    const p = this.p,
      s = this.sound;
    for (const e of p.events.splice(0)) {
      if (e.type === 'msg') this.hud.message(e);
      else if (e.type === 'aws') s.buzzer();
      else if (e.type === 'ack') s.tone(1000, 0.1, 0.1);
      else if (e.type === 'dump') s.hit(2200, 1.4, 0.7, 0, 0.5, s.white);
      else if (e.type === 'guard') {
        s.bell(2);
        this.hud.message({ kind: 'info', text: 'Guard: ding ding' });
      } else if (e.type === 'announce') this.ann.next(e.stop.c, e.last, this.cams.inside ? 1 : 0.4);
      else if (e.type === 'caution') {
        s.caution();
        if (e.asp === 0) this.hud.message({ kind: 'alert', text: `Signal ${e.no} is red` });
      } else if (e.type === 'notch') s.hit(900, 0.03, 0.12, 0, 3, s.white);
      else if (e.type === 'arrived') {
        const l = e.stop.late;
        this.hud.message({
          kind: e.err > 8 ? 'warn' : 'clear',
          text: `${this.net.stations[e.stop.c].n}: stopped ${e.err.toFixed(1)} m ${e.d > 0 ? 'short' : 'past'}, ${l > 45 ? Math.round(l / 60) + ' min late' : 'on time'}`,
        });
      } else if (e.type === 'becomes') this.becomes(e);
      else if (e.type === 'doors') {
        s.doorsMoving();
      } else if (e.type === 'bump') s.hit(110, 0.7, 1.6);
      else if (e.type === 'crash') {
        s.crash(Math.min(1, 0.3 + e.closing / 70));
        this.cams.set('wreck');
        this.warp = 1;
        this.crashT = 0;
        this.ann.stop();
        this.tag.el.remove();
      } else if (e.type === 'finish') {
        this.keeper.over();
        setTimeout(() => {
          if (this.go) {
            this.paused = true;
            s.pause(true);
            this.hud.report(p, this.net);
          }
        }, 5000);
      }
    }
  }
  /** @param {number} dt seconds @param {boolean} [seen] is anybody looking? In a hidden tab everything goes on, sound too, but nothing is drawn */
  frame(dt, seen = true) {
    if (!this.go || (this.paused && !seen)) return;
    if (!this.paused && seen) this.pace.frame(dt * 1000);
    const p = this.p;
    if (!this.paused) {
      let n = this.warp,
        d = dt;
      if (n > 1) {
        n = Math.ceil((dt * this.warp) / 0.06);
        d = (dt * this.warp) / n;
      }
      if (p.crashed && p.crashed.t < 2.2) d *= 0.35;
      for (let i = 0; i < n; i++) {
        this.sim.step(d);
        p.update(d, this.keys);
      }
      this.neighbours.step(n * d, this.beside.shown);
      U.uTime.value = (U.uTime.value + dt) % 3600;
      this.events();
      this.keeper.update(dt);
      if (p.crashed) {
        this.crashT += dt;
        if (this.crashT > 9 && !this.shown) {
          this.shown = true;
          this.hud.crash(p.crashed, p);
        }
      }
    }
    this.draw(this.paused ? 0 : dt, seen);
  }
  draw(dt, seen = true) {
    const p = this.p,
      t = p.t,
      C = this.cams,
      L = t.rake.carLen,
      f = carFrame(t, L / 2, L, false, (this.lf ||= {})),
      pos = C.update(dt),
      x = pos.x,
      y = -pos.z,
      fl = t.path.flag(t.p),
      look = this.cam.getWorldDirection(new THREE.Vector3());
    const shelter = this.tunnels.darkAt(x, y, pos.y);
    this.under += (shelter - this.under) * (dt ? Math.min(1, dt * 3) : 1);
    this.vel.set(0, 0, 0);
    if (C.riding) this.vel.set(f.dx * t.v, 0, -f.dy * t.v);
    const shade = this.count++ % 2 === 0;
    this.renderer.shadowMap.needsUpdate = shade;
    this.env.update(this.sim.t, pos, this.vel, this.under, look, shade);
    skyC.value.copy(this.scene.fog.color);
    this.tiles.update(x, y);
    this.track.update(x, y);
    this.beside.update(x, y);
    this.yards.update(x, y);
    this.tunnels.update(x, y);
    this.tunnels.light(this.env.open, this.under, p.lights / 2);
    this.foliage.update(x, y);
    const near = this.beside.shown;
    this.neighbours.gather(x, y, dt, near);
    const shown = new Map([this.sim, ...(near ? this.neighbours.sims.values() : [])].flatMap((sim) => [...routesSet(sim)]));
    for (let i = t.sg; i < Math.min(t.sg + 4, t.path.sig.length); i++) {
      const { g, j } = t.path.sig[i];
      shown.set(g, { asp: this.sim.aspect(t, i), side: j ? leadsTo(j.j) : 0 });
    }
    this.lamps.update(x, y, shown, this.H, near ? this.neighbours.lines : []);
    const hide = C.inCab;
    this.people.begin(x, y, pos.y, look);
    this.stations.update(x, y, dt);
    this.trains.riders.begin(this.sim.t);
    this.trains.update(this.traffic, pos, look, t, hide, this.H);
    this.people.end();
    this.cab.g.visible = hide >= 0;
    if (hide >= 0 || p.wiper) this.cab.update(dt, p, hide > 0 ? C.gf : f, this.net);
    const nt = U.uNight.value,
      li = [0, 1, 2.2][p.lights];
    this.spot.intensity = Math.max(nt, this.under) * li * 420;
    const hx = f.x + f.dx * 11,
      hy = f.y + f.dy * 11;
    this.spot.position.set(hx, f.z + 3.5, -hy);
    this.spot.target.position.set(hx + f.dx * 90, f.z - 0.5, -(hy + f.dy * 90));
    if (dt) {
      this.audio(dt, t, fl, pos);
      this.tag.update(dt);
      this.hud.update(dt, p, this.sim, this.net, this.warp, this.lines, C.label);
    }
    if (!seen) return;
    this.renderer.toneMappingExposure = 0.98 + nt * 0.35;
    if (this.post) this.post.render(this.scene, this.cam);
    else this.renderer.render(this.scene, this.cam);
  }
  audio(dt, t, flag, pos) {
    const pass = this.passing(dt, t, pos);
    for (const o of this.traffic) if (o !== t && o.frames && o.v >= 1) this.otherHorn(o, pos, t);
    let crowd = 0;
    for (const s of this.stations.busy())
      if (s.dist < 260) crowd = Math.max(crowd, Math.min(1, s.sides.reduce((a, b) => a + b.people.length, 0) / 260) * (1 - s.dist / 280));
    const th = this.cab.thunk;
    this.cab.thunk = false;
    this.calls.update(dt, pos);
    const ear = this.ear(t, pos);
    this.sound.update(dt, this.p, {
      ...ear,
      speaking: this.ann.speaking,
      view: this.cams.inside ? 'cab' : 'out',
      flag,
      wet: this.o.wet,
      crowd,
      pass,
      roof: crowd > 0.1,
      t: U.uTime.value,
      paused: this.paused,
      thunk: th,
    });
  }
  /** the train on another track that can be heard best from here; stays with one until it has gone by */
  passing(dt, t, pos) {
    const was = (this.heard ||= { x: pos.x, y: -pos.z, vx: 0, vy: 0 });
    const k = Math.min(1, dt * 6);
    const speed = (now, before) => Math.max(-60, Math.min(60, (now - before) / Math.max(dt, 0.001)));
    was.vx += (speed(pos.x, was.x) - was.vx) * k;
    was.vy += (speed(-pos.z, was.y) - was.vy) * k;
    Object.assign(was, { x: pos.x, y: -pos.z });
    let best = null;
    for (const o of this.traffic) {
      if (o === t || !(o.frames?.[0]?.d2 < 640000)) continue;
      const m = meet(o, was);
      const loud = m.loud * (o === this.meeting ? 1.6 : 1);
      if (m.loud && (!best || loud > best.loud)) best = { loud, path: o.path, state: m.state, train: o };
    }
    this.meeting = best?.train;
    return best;
  }
  /** motormen sound off when meeting another train or running through a platform; each one decides once per approach */
  otherHorn(o, pos, t) {
    const f = o.frames[0];
    if (!(f?.d2 >= 0) || o.honked || o.v < 8) return;
    const ahead = (pos.x - f.x) * f.dx + (-pos.z - f.y) * f.dy;
    const d = Math.sqrt(f.d2);
    if (ahead < 60 || d > 380) return;
    o.honked = true;
    const facing = o.dir !== t.dir;
    const through = [...this.stations.busy()].some((s) => s.dist < 200) && !o.next()?.p;
    if (Math.random() > (o.express ? 0.6 : facing ? 0.34 : 0.12) + (through ? 0.25 : 0)) return;
    const habit = (parseInt(o.id, 10) || 0) * 0.618;
    this.sound.farHorn(1 - d / 480, {
      pitch: (o.express ? 0.86 : 0.95) + 0.13 * (habit % 1),
      blasts: HABITS[Math.floor(((habit * 7) % 1) * HABITS.length)].map((x) => x * (0.85 + Math.random() * 0.3)),
      closing: o.v + (facing ? t.v : -t.v),
    });
  }
  /** where the listener is along the train (metres behind the front), how far to the side, and how near */
  ear(t, pos) {
    const C = this.cams,
      a = t.path.at(t.p, {});
    if (C.view === 'cab' || C.view === 'desk' || C.view === 'lean') return { ear: 3, off: 1, near: 1 };
    const dx = a.x - pos.x,
      dy = a.y + pos.z,
      back = Math.max(0, Math.min(t.len, dx * a.tx + dy * a.ty)),
      b = t.path.at(Math.max(0, t.p - back), {}),
      off = Math.hypot(b.x - pos.x, b.y + pos.z, (pos.y - b.z) * 0.6);
    return { ear: back, off: C.inside ? 1 : off * 0.7, near: 1 / (1 + (Math.max(0, off - 6) / 34) ** 2) };
  }
  dispose() {
    this.go = false;
    this.unbind();
    this.ann.stop();
    this.tiles.stock.stop();
    this.sound.horn(false);
    this.sound.pause(true);
    this.renderer.shadowMap.autoUpdate = true;
    this.post?.free();
    this.foliage.dispose();
    this.env.dispose();
    dispose(this.scene);
  }
}
