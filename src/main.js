import { whileHidden } from './game/background.js';
import './ui/style.css';
import './ui/saves.css';
import * as THREE from 'three';
import { Network } from './sim/network.js';
import { Menu } from './ui/menu.js';
import { Hud } from './ui/hud.js';
import { h } from './ui/dom.js';
import { Game } from './game/game.js';
import { Saves, browserStore } from './game/saves.js';
import { tripOf } from './sim/state.js';
import { Yard } from './game/yard.js';
import { Sound } from './audio/audio.js';

const ui = document.getElementById('ui'),
  canvas = document.getElementById('view');
const load = h('div#load', {}, h('b', { lang: 'mr' }, 'मुंबई लोकल'), h('span', { role: 'status' }, 'Loading the timetable'));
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
async function boot() {
  const [netData, trips] = await Promise.all([
    json('data/net.json'),
    json('data/trips.json'),
    document.fonts.load('700 40px "Barlow Condensed"'),
    document.fonts.load('700 40px "Mukta"', 'मुंबई'),
  ]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const net = new Network(netData),
    sound = new Sound(),
    yard = new Yard(renderer),
    saves = new Saves(browserStore());
  let game = null,
    last = null,
    prev = performance.now();
  const size = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, last?.quality === 'low' ? 1 : 1.5));
    renderer.setSize(innerWidth, innerHeight, false);
    yard.resize();
    game?.resize();
  };
  const start = async (o) => {
    last = o;
    status('Setting the signals');
    sound.start();
    menu.show(false);
    await new Promise((r) => setTimeout(r, 40));
    game?.dispose();
    try {
      game = new Game({ renderer, net, netData, trips, hud, sound, saves, options: o });
      if (import.meta.env.DEV) window.__game = game;
      size();
      hud.show(true);
      await game.ready(status);
      load.classList.add('out');
    } catch (e) {
      console.error(e);
      game?.dispose();
      game = null;
      hud.show(false);
      menu.show(true);
      load.classList.add('out');
      hud.message({ kind: 'alert', text: 'That run could not be started: ' + e.message });
    }
  };
  /** goes on with a saved game */
  const resume = (id) => {
    try {
      const saved = saves.load(id);
      const trip = tripOf(trips, ...saved.train, saved.chosen.day);
      if (!trip) throw new Error('its train is not in the timetable any more');
      start({ ...menu.st, ...saved.chosen, trip, startStop: 0, saved, slot: id });
    } catch (e) {
      hud.message({ kind: 'alert', text: `This game could not be opened: ${e.message}` });
    }
  };
  const action = (a) => {
    if (a === 'resume') game?.pause(false);
    else if (a === 'save') return game?.keeper.save();
    else if (a === 'restart') start({ ...last, saved: undefined, slot: undefined, from: undefined, startStop: last.from ?? last.startStop });
    else if (a === 'onward') {
      // the second half of a train that changes direction
      const own = game?.p.t.trip || last.trip; // a rake from the sidings has become another train since the start
      const trip = tripOf(trips, own.sys, own.nx, last.day);
      start({ ...last, saved: undefined, slot: undefined, from: undefined, trip: trip || own, startStop: 0, aboard: trip && game?.p.t.pax });
    } else {
      game?.keeper.auto();
      game?.dispose();
      game = null;
      hud.show(false);
      menu.show(true);
    }
  };
  const hud = new Hud(ui, {
    action,
    key: (k) => game?.press(k),
    notch: (n) => game && !game.paused && game.p.setNotch(n),
    horn: (on) => sound.horn(on && !game?.paused),
  });
  const menu = new Menu(ui, net, trips, { start, resume, saves, preview: (id, cars, sys) => yard.show(id, cars, sys) });
  addEventListener('resize', size);
  addEventListener('pagehide', () => game?.keeper.auto());
  size();
  load.classList.add('out');
  const q = new URLSearchParams(location.search);
  if (q.has('train')) {
    const t = trips.find((x) => x.n === q.get('train') && x.k !== 'X');
    if (t)
      start({
        ...menu.st,
        trip: t,
        rake: q.get('rake') || t.r,
        cars: +(q.get('cars') || t.c),
        day: [0, 1, 2, 3, 4, 5, 6].find((d) => (t.d >> d) & 1),
        startStop: +(q.get('at') || 0),
        auto: q.has('auto'),
        wet: q.has('wet'),
        chaos: +(q.get('chaos') ?? 1),
        aws: q.has('aws'),
        feel: q.get('feel') || 'quick',
        quality: q.get('q') || 'high',
      });
  }
  if (import.meta.env.DEV) Object.assign(window, { __yard: yard, __menu: menu, __r: renderer });
  whileHidden((dt) => {
    prev = performance.now();
    game?.frame(dt, false);
  });
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (game) game.frame(dt);
    else yard.frame(dt);
  });
}
boot().catch((e) => {
  console.error(e);
  status('Could not load: ' + e.message + '. Reload to try again.');
});
