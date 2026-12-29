// The driving bar: one thin strip along the bottom edge with the handle, the speed, the limit and the switches.
import { h } from './dom.js';
import { icon } from './icons.js';
import { NOTCHES } from '../game/player.js';

const LOAD = [
  [0.25, 'Light load'],
  [0.5, 'Seats full'],
  [0.75, 'Crowded'],
  [0.95, 'Packed'],
  [1.05, 'Super dense crush'],
  [9, 'Jammed, hardly anybody gets in'],
];
const away = (d) => (d > 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(d / 10) * 10)} m`);
const named = (n) => (n > 0 ? `Power ${n}` : n < 0 ? `Brake ${-n}` : 'Coasting');

export class DriveBar {
  /** @param {{ key(k: string): void, notch(n: number): void, horn(on: boolean): void }} cb */
  constructor(cb) {
    this.cb = cb;
    this.el = h('div.drv', {}, this.handle(), this.speed(), this.switches());
  }
  /** brake on the left, power on the right: drag it, click a notch, or use S and W */
  handle() {
    const steps = NOTCHES * 2 + 1;
    this.marks = Array.from({ length: steps }, (_, i) => i - NOTCHES).map((n) =>
      h(`i${n > 0 ? '.p' : n < 0 ? '.b' : '.z'}`, { 'data-n': n }, n ? String(Math.abs(n)) : '0'),
    );
    this.lever = h(
      'div.lever',
      { role: 'slider', 'aria-label': 'Brake and power handle', 'aria-valuemin': -NOTCHES, 'aria-valuemax': NOTCHES, 'aria-orientation': 'horizontal', tabindex: -1 },
      this.marks,
    );
    const grab = (e) => {
      const r = this.lever.getBoundingClientRect();
      const step = Math.floor(((e.clientX - r.left) / r.width) * steps);
      this.cb.notch(Math.max(0, Math.min(steps - 1, step)) - NOTCHES);
    };
    this.lever.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.lever.setPointerCapture(e.pointerId);
      this.held = true;
      grab(e);
    });
    this.lever.addEventListener('pointermove', (e) => this.held && grab(e));
    for (const type of ['pointerup', 'pointercancel']) this.lever.addEventListener(type, () => (this.held = false));
    return h('div.hold', {}, h('span.end', {}, h('kbd', {}, 'S'), 'Brake'), this.lever, h('span.end', {}, 'Power', h('kbd', {}, 'W')));
  }
  speed() {
    return h(
      'div.now',
      {},
      h('p.kmh', {}, (this.spd = h('b', {}, '0')), h('span', {}, 'km/h')),
      h('div.lims', {}, (this.lim = h('b')), (this.next = h('span'))),
      h('div.does', {}, (this.doing = h('b')), (this.load = h('span'))),
      h('div.scale', {}, (this.fill = h('i')), (this.tick = h('u'))),
    );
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
    const horn = this.button(null, 'Space', 'Horn', 'horn', '.hornb');
    horn.addEventListener('pointerdown', () => this.cb.horn(true));
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) horn.addEventListener(type, () => this.cb.horn(false));
    this.sw = {
      doors: this.button('d', 'D', 'Doors', 'doors'),
      lights: this.button('l', 'L', 'Headlights', 'lights'),
      wipers: this.button('v', 'V', 'Wipers', 'wipers'),
      auto: this.button('a', 'A', 'Autopilot', 'autopilot'),
      map: this.button('n', 'N', 'Trains around you', 'map'),
      cam: this.button('c', 'C', 'Camera', 'camera'),
    };
    return h(
      'div.keysrow',
      {},
      horn,
      this.sw.doors,
      this.sw.lights,
      this.sw.wipers,
      this.button('b', 'B', 'Bell to the guard', 'bell'),
      this.button('e', 'E', 'Emergency brake', 'emergency', '.emer'),
      this.sw.auto,
      this.sw.cam,
      this.sw.map,
      this.button('j', 'J', 'All stops', 'stops'),
      this.button('escape', 'Esc', 'Pause', 'pause'),
    );
  }
  /** every frame */
  live(p) {
    const kmh = p.t.v * 3.6;
    this.spd.textContent = Math.round(kmh);
    this.fill.style.transform = `scaleX(${Math.min(1, kmh / p.t.rake.maxV)})`;
    const n = Math.round(p.lever * NOTCHES);
    const key = `${n}${p.emergency}`;
    if (key === this.shown) return;
    this.shown = key;
    for (const m of this.marks) {
      const k = +m.dataset.n;
      m.classList.toggle('at', k === n && !p.emergency);
      m.classList.toggle('lit', (n > 0 && k > 0 && k <= n) || (n < 0 && k < 0 && k >= n) || (p.emergency && k < 0));
    }
    this.lever.setAttribute('aria-valuenow', n);
    this.lever.setAttribute('aria-valuetext', named(n));
    this.doing.textContent = p.emergency ? 'Emergency brake' : named(n);
    this.doing.className = p.emergency || n < 0 ? 'b' : n > 0 ? 'p' : '';
  }
  /** a few times a second @param {string} view name of the camera in use @param {boolean} map is the map of nearby trains open */
  slow(p, view, map) {
    const t = p.t;
    const L = Math.round(p.limit);
    const ahead = p.limitAhead;
    const f = t.pax / t.cap;
    this.lim.textContent = `Limit ${L}`;
    this.lim.className = t.v * 3.6 > L + 2 ? 'over' : '';
    this.next.textContent = ahead ? `${ahead.v} in ${away(ahead.d)}` : p.limitWhy;
    this.tick.style.left = `${Math.min(100, (L / t.rake.maxV) * 100)}%`;
    this.load.textContent = p.slip ? 'Wheels slipping' : `${LOAD.find((q) => f < q[0])[1]}, ${t.pax.toLocaleString('en-IN')}`;
    this.sw.doors.hidden = !t.rake.autoDoors;
    const on = { doors: p.doors, lights: p.lights > 0, wipers: p.wiper > 0, auto: !!p.o.auto, map };
    for (const [k, v] of Object.entries(on)) this.sw[k].classList.toggle('on', !!v);
    this.sw.cam.dataset.tip = view || 'Camera';
  }
}
