// The metro page: loads the lines, shows the menu, runs a drive.
import './ui/style.css';
import * as THREE from 'three';
import { Pace } from './game/pace.js';
import { linesOf } from './sim/line.js';
import { loadData } from './game/world.js';
import { Game } from './game/game.js';
import { h } from './ui/dom.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Stage } from './ui/stage.js';
import { makeSound } from './audio/index.js';

const ui = document.getElementById('ui');
const canvas = document.getElementById('view');
const load = h('div#load', {}, h('b', { lang: 'mr' }, 'मुंबई मेट्रो'), h('span', { role: 'status' }, 'Loading the lines'));
ui.append(load);
const status = (t) => {
  load.classList.remove('out');
  load.lastChild.textContent = t;
};
async function json(u) {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
  return r.json();
}
function makeRenderer() {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  return r;
}
class App {
  constructor(data, renderer) {
    Object.assign(this, { data, renderer, game: null, last: null });
    this.lines = linesOf(data.net);
    const { sound, voice } = makeSound((o) => this.hud.line(o));
    Object.assign(this, { sound, voice });
    this.hud = new Hud(ui, {
      action: (a) => this.action(a),
      key: (k) => this.game?.press(k),
      notch: (n) => this.game && !this.game.paused && this.game.setNotch(n),
      horn: (on) => sound.horn(on && !this.game?.paused),
      mute: () => this.mute(),
    });
    this.stage = new Stage(renderer, () => this.menu.stage.getBoundingClientRect());
    this.menu = new Menu(ui, this.lines, { start: (o) => this.start(o), preview: (rake) => this.stage.show(rake) });
  }
  /** @returns {boolean} is it silent now? */
  mute() {
    this.quiet = !this.quiet;
    for (const s of [this.sound, this.voice]) s.volume(this.quiet ? 0 : 1);
    return this.quiet;
  }
  size() {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.last?.quality === 'low' ? 1 : 1.5) * (this.pace?.share ?? 1));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.game?.resize();
  }
  async start(o) {
    this.last = o;
    this.pace = null;
    status('Opening the line');
    this.sound.start();
    this.menu.show(false);
    this.close();
    await new Promise((r) => setTimeout(r, 40));
    try {
      const { renderer, lines, data, hud, sound, voice } = this;
      this.game = new Game({ renderer, lines, data, hud, sound, voice, options: o });
      this.size();
      const { game } = this;
      await game.ready(status);
      if (game !== this.game) return;
      hud.show(true);
      this.pace = new Pace();
      load.classList.add('out');
    } catch (e) {
      console.error(e);
      this.leave();
      this.menu.alert(`That drive could not be started: ${e.message}`);
    }
  }
  close() {
    this.game?.dispose();
    this.game = null;
  }
  leave() {
    this.close();
    this.hud.show(false);
    this.menu.show(true);
    load.classList.add('out');
  }
  action(a) {
    if (a === 'resume') this.game?.pause(false);
    else if (a === 'restart') this.start(this.last);
    else this.leave();
  }
  frame(dt) {
    if (this.pace && this.game?.go && !this.game.paused && this.pace.tick(dt)) this.size();
    if (this.game) this.game.frame(dt);
    else if (!this.menu.el.hidden) this.stage.frame(dt);
  }
}
/** a drive given in the address, such as ?line=3&at=BKC&dir=-1&h=18&watch */
async function wanted(app) {
  const q = new URLSearchParams(location.search);
  const id = q.get('line');
  if (!id || !Object.hasOwn(app.lines, id)) return;
  const line = app.lines[id];
  const number = (key, otherwise, most) => {
    const n = q.has(key) ? +q.get(key) : otherwise;
    return n >= 0 && n <= most ? n : otherwise;
  };
  const stop = line.stops.find((s) => s.c === q.get('at')) || line.stops[0];
  app.menu.take({ line: line.id, stop: stop.c, dir: q.get('dir') === '-1' ? -1 : 1, time: number('h', 9, 23) });
  await app.start({ ...app.menu.st, day: Math.floor(number('day', 1, 6)), watch: q.has('watch'), wet: q.has('wet'), quality: q.get('q') === 'low' ? 'low' : 'high' });
}
async function boot() {
  const [data] = await Promise.all([loadData(json), document.fonts.load('700 40px "Barlow Condensed"'), document.fonts.load('700 40px "Mukta"', 'मुंबई')]);
  const app = new App(data, makeRenderer());
  if (import.meta.env.DEV) window.__app = app;
  addEventListener('resize', () => app.size());
  app.size();
  load.classList.add('out');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app.game?.go && !app.game.paused) app.game.pause(true);
  });
  let prev = performance.now();
  app.renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    app.frame(dt);
  });
  await wanted(app);
  if (import.meta.env.DEV) window.__ready = true;
}
boot().catch((e) => {
  console.error(e);
  status(`Could not load: ${e.message}. Reload to try again.`);
});
