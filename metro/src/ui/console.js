// The strip along the bottom edge while driving: handle, speed, doors and switches.
import { h } from './dom.js';
import { icon } from './icons.js';
import { FLAT_OUT } from '../sim/player.js';

const NOTCHES = 5;
const LOAD = [
  [0.2, 'Seats free'],
  [0.45, 'Seats full'],
  [0.7, 'Crowded'],
  [0.95, 'Packed'],
  [9, 'Crush load'],
];
export const away = (d) => (d > 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(d / 10) * 10)} m`);
const named = (n) => (n > 0 ? `Power ${n}` : n < 0 ? `Brake ${-n}` : 'Coasting');
const MODE = { ATO: 'Automatic', ATP: 'Manual, protected', OFF: 'Protection off' };

export class Console {
  /** @param {{key: (k: string) => void, notch: (n: number) => void, horn: (on: boolean) => void}} cb */
  constructor(cb) {
    this.cb = cb;
    this.el = h('div.console', {}, this.handle(), this.speed(), this.state(), this.switches());
  }
  /** brake on the left, power on the right: drag it, click a notch, or use S and W */
  handle() {
    const steps = NOTCHES * 2 + 1;
    this.marks = Array.from({ length: steps }, (_, i) => i - NOTCHES).map((n) =>
      h(`i${n > 0 ? '.p' : n < 0 ? '.b' : '.z'}`, { 'data-n': n }, n ? String(Math.abs(n)) : '0'),
    );
    this.lever = h(
      'div.lever',
      { role: 'slider', 'aria-label': 'Brake and power handle', 'aria-valuemin': -NOTCHES, 'aria-valuemax': NOTCHES, tabindex: -1 },
      this.marks,
    );
    const grab = (e) => {
      const r = this.lever.getBoundingClientRect();
      this.cb.notch(Math.max(0, Math.min(steps - 1, Math.floor(((e.clientX - r.left) / r.width) * steps))) - NOTCHES);
    };
    this.lever.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.lever.setPointerCapture(e.pointerId);
      this.held = true;
      grab(e);
    });
    this.lever.addEventListener('pointermove', (e) => this.held && grab(e));
    for (const type of ['pointerup', 'pointercancel']) this.lever.addEventListener(type, () => (this.held = false));
    return h('div.hold', {}, h('span', {}, h('kbd', {}, 'S'), 'Brake'), this.lever, h('span', {}, 'Power', h('kbd', {}, 'W')));
  }
  speed() {
    return h('div.speed', {}, h('p', {}, (this.kmh = h('b', {}, '0')), h('span', {}, 'km/h')), h('div.gauge', {}, (this.fill = h('i'))));
  }
  state() {
    return h('div.state', {}, h('p', {}, (this.mode = h('b')), (this.warn = h('span'))), h('p', {}, (this.does = h('b.does')), (this.load = h('span'))));
  }
  button(k, cap, label, art, cls = '') {
    const b = h(`button${cls}`, { tabindex: -1, 'aria-label': label, 'data-tip': label }, icon(art), h('kbd', {}, cap));
    if (k)
      b.addEventListener('click', () => {
        this.cb.key(k);
        b.blur();
      });
    return b;
  }
  switches() {
    const horn = this.button(null, 'Space', 'Horn', 'horn');
    horn.addEventListener('pointerdown', () => this.cb.horn(true));
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) horn.addEventListener(type, () => this.cb.horn(false));
    this.sw = {
      doors: this.button('d', 'D', 'Doors', 'doors'),
      auto: this.button('a', 'A', 'Automatic driving', 'auto'),
      cam: this.button('c', 'C', 'Camera', 'camera'),
      time: this.button('t', 'T', 'Speed of time', 'time'),
    };
    return h('div.switches', {}, horn, this.sw.doors, this.sw.auto, this.button('e', 'E', 'Emergency brake', 'emergency', '.emer'), this.sw.cam, this.sw.time, this.button('j', 'J', 'All stops', 'stops'), this.button('h', 'H', 'Keys', 'help'), this.button('escape', 'Esc', 'Pause', 'pause')); // prettier-ignore
  }
  /** every frame @param {import('../sim/player.js').Player} p */
  live(p) {
    const kmh = p.v * 3.6;
    this.kmh.textContent = Math.round(kmh);
    this.fill.style.transform = `scaleX(${Math.min(1, kmh / (p.rake.maxV * FLAT_OUT))})`;
    const auto = p.mode === 'ATO';
    const n = auto ? Math.round(Math.max(-1, Math.min(1, (p.effort || 0) / (p.rake.accel * 0.9))) * NOTCHES) : Math.round(p.notch * NOTCHES);
    const key = `${n}${p.emergency}${auto}`;
    if (key === this.shown) return;
    this.shown = key;
    for (const m of this.marks) {
      const k = +m.dataset.n;
      m.classList.toggle('at', k === n && !p.emergency);
      m.classList.toggle('lit', (n > 0 && k > 0 && k <= n) || (n < 0 && k < 0 && k >= n) || (p.emergency && k < 0));
    }
    this.lever.setAttribute('aria-valuenow', n);
    this.does.textContent = p.emergency ? 'Emergency brake' : named(n);
    this.el.classList.toggle('auto', auto);
  }
  /** a few times a second */
  slow(p, { view, warp }) {
    this.mode.textContent = MODE[p.mode];
    this.warn.textContent = p.alarm ? 'Brake' : '';
    this.warn.className = p.alarm ? 'over' : '';
    this.load.textContent = `${LOAD.find((q) => p.load < q[0])[1]}, ${Math.round(p.load * p.rake.cars * p.rake.crush).toLocaleString('en-IN')} aboard`;
    this.sw.doors.classList.toggle('on', !p.closed);
    this.sw.auto.classList.toggle('on', p.mode === 'ATO');
    this.sw.time.classList.toggle('on', warp > 1);
    this.sw.time.lastChild.textContent = warp > 1 ? `×${warp}` : 'T';
    this.sw.cam.dataset.tip = view;
  }
}
