import './ui/style.css';
import * as THREE from 'three';
import { Network } from './sim/network.js';
import { Menu } from './ui/menu.js';
import { Hud } from './ui/hud.js';
import { h } from './ui/dom.js';
import { Game } from './game/game.js';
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
    yard = new Yard(renderer);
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
      game = new Game({ renderer, net, netData, trips, hud, sound, options: o });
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
  const action = (a) => {
    if (a === 'resume') game?.pause(false);
    else if (a === 'restart') start(last);
    else if (a === 'onward') {
      // the second half of a train that changes direction
      const trip = trips.find((t) => t.sys === last.trip.sys && t.n === last.trip.nx);
      start({ ...last, trip: trip || last.trip, startStop: 0, aboard: trip && game?.p.t.pax });
    } else {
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
  const menu = new Menu(ui, net, trips, { start, preview: (id, cars, sys) => yard.show(id, cars, sys) });
  addEventListener('resize', size);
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game?.go && !game.paused) game.pause(true);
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
