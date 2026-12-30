// The enamel band at the top: where the train is going, the next stop in three languages, and the line with its stops as over the doors of a train.
import { h } from './dom.js';
import { away } from './console.js';

export const clock = (t) => [t / 3600, (t / 60) % 60, t % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');
const late = (s) => (Math.abs(s) < 30 ? 'On time' : s > 0 ? `${Math.round(s / 60) || 1} min late` : `${Math.round(-s / 60) || 1} min early`);

const LEAST = 0.6; // smallest share of the size of letters
export class Band {
  constructor() {
    this.el = h(
      'header.band',
      {},
      h('div.badge', {}, (this.no = h('b')), (this.dest = h('span'))),
      h(
        'div.stop',
        { 'aria-live': 'polite' },
        (this.what = h('small')),
        (this.names = h('p', {}, (this.mr = h('b.mr', { lang: 'mr' })), (this.en = h('span')))),
        (this.info = h('em', { 'aria-live': 'off' })),
      ),
      (this.strip = h('div.strip', { 'aria-hidden': 'true' })),
      h('div.time', {}, (this.time = h('b')), (this.late = h('span'))),
    );
  }
  /** @param {object} line, @param {(stop: object) => object[]} changes */
  begin(line, changes) {
    this.line = line;
    document.documentElement.style.setProperty('--line', line.colour);
    const [a, b] = [line.stops[0].s, line.stops.at(-1).s];
    this.place = (s) => Math.max(0, Math.min(1, (s - a) / (b - a)));
    this.dots = line.stops.map((q) => h(`i${changes(q).length ? '.x' : ''}`, { style: { left: `${this.place(q.s) * 100}%` } }));
    this.strip.replaceChildren(h('u', {}, (this.done = h('s'))), ...this.dots, (this.me = h('b')));
    this.key = '';
  }
  live(p) {
    const k = this.place(p.s);
    this.me.style.left = `${k * 100}%`;
    this.me.classList.toggle('back', p.dir < 0);
    this.done.style.transform = p.dir > 0 ? `scaleX(${k})` : `translateX(${k * 100}%) scaleX(${1 - k})`;
  }
  slow(game) {
    const { run, p, t } = game;
    const at = run.phase === 'dwell' || run.phase === 'closing';
    const stop = at ? run.stop : p.target;
    this.time.textContent = clock(t);
    this.late.textContent = stop ? late(at ? Math.max(0, t - run.leave) + run.late : run.behind) : '';
    this.info.textContent = this.note(run, p, t, stop, at);
    const key = `${stop?.id}${at}${p.dir}${run.dest.id}`;
    if (key === this.key) return;
    this.key = key;
    this.no.textContent = stop?.l || this.line.id;
    this.dest.textContent = run.dest.en;
    this.what.textContent = at ? 'Now at' : stop ? 'Next stop' : 'Not in service';
    this.mr.textContent = stop ? stop.mr : 'सेवेत नाही';
    this.en.textContent = stop ? stop.en : 'Changing direction';
    this.fit();
    this.dots.forEach((d, i) => d.classList.toggle('on', this.line.stops[i] === stop));
  }
  /** long names get smaller letters instead of being cut off */
  fit() {
    const { style } = this.names;
    style.setProperty('--fit', 1);
    const { clientWidth, scrollWidth } = this.names;
    if (scrollWidth > clientWidth) style.setProperty('--fit', Math.max(LEAST, (clientWidth / scrollWidth) * 0.98).toFixed(3));
  }
  note(run, p, t, stop, at) {
    if (run.phase === 'walk') return 'Walking to the other cab';
    if (!stop) return 'To the end of the track behind the station';
    if (at) return run.phase === 'closing' ? 'Doors closing' : `Leaves in ${Math.max(0, Math.ceil(run.leave - t))} s`;
    const d = (stop.s - p.s) * p.dir;
    return `${d > 25 ? away(d) : `${Math.abs(d).toFixed(1)} m ${d < 0 ? 'past the mark' : 'to the mark'}`}, doors on the ${p.doorSide(stop)}`;
  }
}
