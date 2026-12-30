// Keyboard and mouse while driving.
import { MODES } from '../sim/player.js';

const POWER = new Set(['w', 'arrowup']);
const BRAKE = new Set(['s', 'arrowdown']);
const WARPS = [1, 2, 4, 8];

export class Keys {
  /** @param {import('./game.js').Game} game */
  constructor(game) {
    this.game = game;
    this.down = new Set();
    const el = game.renderer.domElement;
    this.list = [
      [window, 'keydown', (e) => this.key(e, true)],
      [window, 'keyup', (e) => this.key(e, false)],
      [window, 'blur', () => this.down.clear()],
      [el, 'pointerdown', (e) => this.grab(e)],
      [el, 'pointermove', (e) => this.held && game.cams.drag(e.movementX, e.movementY)],
      [el, 'pointerup', () => (this.held = false)],
      [el, 'pointercancel', () => (this.held = false)],
      [el, 'wheel', (e) => (e.preventDefault(), game.cams.wheel(e.deltaY)), { passive: false }],
    ];
    for (const [t, type, f, o] of this.list) t.addEventListener(type, f, o);
    game.cams.keys = this.down;
  }
  grab(e) {
    this.held = true;
    e.target.setPointerCapture(e.pointerId);
  }
  /** -1 brake, 1 power while a key is held */
  get lever() {
    const free = this.game.cams.view === 'free';
    const on = (set) => [...this.down].some((k) => set.has(k) && !(free && k.startsWith('arrow')));
    return (on(POWER) ? 1 : 0) - (on(BRAKE) ? 1 : 0);
  }
  key(e, on) {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key === ' ' ? 'space' : e.key.toLowerCase();
    if (k === 'space' && (this.game.paused || this.game.ended)) return; // it presses the button of the card
    if (k === 'space' || k.startsWith('arrow') || k.startsWith('page')) e.preventDefault();
    if (k === 'space') this.game.sound.horn(on && this.game.go);
    if (!on) return void this.down.delete(k);
    this.down.add(k);
    if (!e.repeat) this.press(k);
  }
  press(k) {
    const { game } = this;
    if (!game.go) return;
    if (k === 'escape') return game.pause(!game.paused);
    if (game.paused) return;
    if (/^[1-9]$/.test(k)) return (game.cams.press(k), game.hud.view(game.cams.name));
    this[`_${k}`]?.();
  }
  _c() {
    this.game.cams.step();
    this.game.hud.view(this.game.cams.name);
  }
  /** doors: open them on the platform side, or start closing them */
  _d() {
    const { p, run, t, hud } = this.game;
    if (run.phase === 'dwell') return run.close(t);
    if (run.phase !== 'run') return; // they are closing, or everybody has got off
    const stop = p.stopHere;
    const why = p.openDoors(stop ? p.doorSide(stop) : 'left');
    if (why) hud.told('nodoors', { why }, this.game);
  }
  _a() {
    const { p } = this.game;
    this.game.setMode(p.mode === 'ATO' ? 'ATP' : 'ATO');
  }
  /** the train protection on and off */
  _p() {
    const { p } = this.game;
    this.game.setMode(p.mode === 'OFF' ? MODES[1] : 'OFF');
  }
  _e() {
    const { p } = this.game;
    p.emergency = !p.emergency;
  }
  _i() {
    if (!this.game.p.inch()) this.game.hud.told('noinch', {}, this.game);
  }
  _x() {
    if (this.game.p.mode !== 'ATO') this.game.setNotch(0);
  }
  _l() {
    this.game.lights = !this.game.lights;
  }
  _t() {
    const { game } = this;
    game.warp = WARPS[(WARPS.indexOf(game.warp) + 1) % WARPS.length];
    game.hud.told('warp', { warp: game.warp }, game);
  }
  _j() {
    this.game.hud.toggle('stops');
  }
  _n() {
    this.game.hud.toggle('map');
  }
  _h() {
    this.game.hud.toggle('help');
  }
  _u() {
    this.game.hud.hide();
  }
  _m() {
    this.game.hud.mute(this.game);
  }
  dispose() {
    for (const [t, type, f, o] of this.list) t.removeEventListener(type, f, o);
  }
}
