// Where a drive is chosen: the network as it lies in the city, a line, a stop, a direction, the hour, the train.
import { h } from './dom.js';
import { NetMap } from './map.js';
import { bustle, OPEN, CLOSE } from '../sim/demand.js';
import { rakesOf } from '../sim/service.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SLOT = 1800;
/** how far each line is in reality; all of them can be driven here */
const STATUS = {
  1: 'Running since 2014',
  2: '2A running, 2B opening in parts',
  3: 'Running, all underground to Aarey',
  4: 'Under construction',
  5: 'Under construction',
  6: 'Under construction',
  7: '7 running, 9 opening in parts, 7A under construction',
  8: 'Planned. Route approximate',
  10: 'Planned',
  11: 'Planned, mostly underground',
  12: 'Under construction',
  13: 'Planned. Route and stops approximate',
  14: 'Planned. Route and stops approximate',
};
const LABEL = { 2: '2A 2B', 4: '4 4A', 7: '7 7A 9' };
const PICKS = [
  ['Aqua to the airport', { line: '3', stop: 'BKC', dir: 1, time: 9.2 }],
  ['Andheri in the peak', { line: '1', stop: 'VER', dir: 1, time: 18.6 }],
  ['Red Line at dusk', { line: '7', stop: 'DE7', dir: -1, time: 18.75 }],
];
const text = (time) => `${String(Math.floor(time / 3600)).padStart(2, '0')}:${String(Math.floor((time / 60) % 60)).padStart(2, '0')}`;
const crowdAt = (b) => (b > 0.75 ? 'packed' : b > 0.5 ? 'busy' : b > 0.3 ? 'steady' : 'quiet');

export class Menu {
  /** @param {HTMLElement} root, @param {Record<string, object>} lines, @param {{start: (o: object) => void, preview: (rake: object) => void}} cb */
  constructor(root, lines, cb) {
    Object.assign(this, { lines, cb });
    const now = new Date();
    this.st = { line: '3', stop: lines[3].stops[0].c, dir: 1, day: (now.getDay() + 6) % 7, time: 9 * 3600, rake: null, wet: false, quality: 'high' };
    this.map = new NetMap(lines, { line: (id) => this.pick(id), stop: (id, q) => this.pick(id, q.c) });
    this.el = h('main#menu', {}, h('section.net', { 'aria-label': 'Network' }, this.map.el, this.legend()), (this.stage = h('section.stage', { 'aria-label': 'Train' })), (this.form = h('section.form', { 'aria-label': 'Your drive' }))); // prettier-ignore
    root.append(this.el);
    this.pick('3');
  }
  get line() {
    return this.lines[this.st.line];
  }
  legend() {
    return h(
      'footer',
      {},
      h('span', {}, h('i.solid'), 'as it runs, is built or was approved'),
      h('span', {}, h('i.dash'), 'planned, route approximate'),
      h('p', {}, 'Map data © ', h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap contributors'), '. Train sound partly from ', h('a', { href: 'https://freesound.org/people/DrSpirograph/sounds/77093/', target: '_blank', rel: 'noopener' }, 'singapore-mrt1 by DrSpirograph'), ', CC BY 3.0, cut and filtered. A fan-made game, not connected with the metro’s operators.'),
    ); // prettier-ignore
  }
  /** takes a line, and a stop on it; a second click on the first stop's far end turns the direction */
  pick(id, code) {
    const line = this.lines[id];
    const st = { ...this.st, line: id, stop: code || (id === this.st.line ? this.st.stop : line.stops[0].c) };
    const i = line.stops.findIndex((q) => q.c === st.stop);
    if (i === 0) st.dir = 1;
    if (i === line.stops.length - 1) st.dir = -1;
    const rakes = rakesOf(line);
    if (!rakes.includes(st.rake)) st.rake = rakes[0];
    this.set(st);
  }
  set(o) {
    const rake = this.st.rake;
    this.st = { ...this.st, ...o };
    if (this.st.rake !== rake) this.cb.preview(this.st.rake);
    this.map.choose(this.st.line, this.line.stops.find((q) => q.c === this.st.stop), this.st.dir); // prettier-ignore
    this.draw();
  }
  draw() {
    const { st, line } = this;
    const at = document.activeElement?.id;
    document.documentElement.style.setProperty('--line', line.colour);
    this.stage.replaceChildren(this.title(), this.train());
    this.form.replaceChildren(this.chips(), this.route(), this.hour(), this.options(), this.go());
    if (at) document.getElementById(at)?.focus();
    this.form.dataset.line = st.line;
  }
  title() {
    return h(
      'header',
      {},
      h('p.mr', { lang: 'mr' }, 'मुंबई मेट्रो'),
      h('h1', {}, 'Mumbai Metro'),
      h('a.swap', { href: './index.html#locals' }, 'Play Mumbai Locals instead'),
    );
  }
  train() {
    const { st, line } = this;
    const r = st.rake;
    const all = rakesOf(line);
    return h(
      'div.train',
      {},
      h('h2', {}, r.name),
      h('p', {}, !r.expected ? `${r.maker}. ` : r.maker === 'not chosen yet' ? 'Not chosen in reality yet, drawn for this game. ' : `${r.maker}. Ordered but not shown yet, drawn for this game. `, `${r.cars} cars, ${r.maxV} km/h, ${(r.cars * r.crush).toLocaleString('en-IN')} people, ${r.mode === 'auto' ? 'driverless with a console' : 'driver’s cab'}`),
      all.length > 1 && h('div.seg', { role: 'group', 'aria-label': 'Train' }, all.map((q) => h('button', { 'aria-pressed': String(q === r), onclick: () => this.set({ rake: q }) }, `Line ${q.line}`))),
    ); // prettier-ignore
  }
  chips() {
    return h(
      'nav.lines',
      { 'aria-label': 'Lines' },
      Object.values(this.lines).map((l) => h('button', { id: `line${l.id}`, style: { '--c': l.colour }, 'aria-pressed': String(l.id === this.st.line), 'aria-label': `${l.name}, line ${LABEL[l.id] || l.id}`, onclick: () => this.pick(l.id) }, LABEL[l.id] || l.id)),
    ); // prettier-ignore
  }
  route() {
    const { st, line } = this;
    const [a, b] = [line.stops[0], line.stops.at(-1)];
    const km = (b.s - a.s) / 1000;
    const way = (dir, q) => h('button', { id: `way${dir}`, 'aria-pressed': String(st.dir === dir), disabled: q.c === st.stop, onclick: () => this.set({ dir }) }, h('small', {}, 'towards'), q.en); // prettier-ignore
    return h(
      'div.route',
      {},
      h('h2', {}, line.name, h('small', {}, `${km.toFixed(1)} km, ${line.stops.length} stations. ${STATUS[line.id]}`)),
      h('label', {}, h('span', {}, 'Start at'), h('select', { id: 'from', onchange: (e) => this.pick(line.id, e.target.value) }, line.stops.map((q) => h('option', { value: q.c, selected: q.c === st.stop }, `${q.en}  ${q.mr}`)))),
      h('div.ways', { role: 'group', 'aria-label': 'Direction' }, way(1, b), way(-1, a)),
    ); // prettier-ignore
  }
  /** how busy the day is, half hour by half hour, with the hour to start at */
  hour() {
    const { st } = this;
    const [a, b] = [Math.ceil(OPEN / SLOT), Math.floor(CLOSE / SLOT)];
    const bars = Array.from({ length: b - a + 1 }, (_, i) => (a + i) * SLOT);
    return h(
      'div.hour',
      {},
      h('div.head', {}, h('h3', {}, (this.said = h('b', {}, text(st.time))), (this.busy = h('span', {}, ` ${crowdAt(bustle(st.day, st.time))}`))), h('div.seg', { role: 'group', 'aria-label': 'Day' }, DAYS.map((d, i) => h('button', { id: `day${i}`, 'aria-pressed': String(i === st.day), onclick: () => this.set({ day: i }) }, d)))),
      (this.bars = h('div.bars', { 'aria-hidden': 'true' }, bars.map((t) => h(`i${Math.abs(t - st.time) < SLOT / 2 ? '.on' : ''}`, { style: { height: `${8 + bustle(st.day, t) * 88}%` }, onclick: () => this.set({ time: t }) })))),
      h('input', { id: 'time', type: 'range', min: a * SLOT, max: b * SLOT, step: 300, value: st.time, 'aria-label': 'Time of day', 'aria-valuetext': text(st.time), oninput: (e) => this.slide(e.target), onchange: (e) => this.set({ time: +e.target.value }) }),
    ); // prettier-ignore
  }
  /** while the slider is held only what it says changes: drawing the form anew would take it out of the hand */
  slide(input) {
    const time = +input.value;
    this.st = { ...this.st, time };
    input.setAttribute('aria-valuetext', text(time));
    this.said.textContent = text(time);
    this.busy.textContent = ` ${crowdAt(bustle(this.st.day, time))}`;
    const first = Math.ceil(OPEN / SLOT);
    [...this.bars.children].forEach((b, i) => b.classList.toggle('on', Math.abs((first + i) * SLOT - time) < SLOT / 2));
  }
  options() {
    const { st } = this;
    const seg = (label, key, list) => h('div.seg', { role: 'group', 'aria-label': label }, list.map(([v, t], i) => h('button', { id: `${key}${i}`, 'aria-pressed': String(st[key] === v), onclick: () => this.set({ [key]: v }) }, t))); // prettier-ignore
    return h('div.options', {}, seg('Weather', 'wet', [[false, 'Clear'], [true, 'Monsoon']]), seg('Graphics', 'quality', [['high', 'Full detail'], ['low', 'Faster']])); // prettier-ignore
  }
  go() {
    const start = (watch) => () => this.cb.start({ ...this.st, watch });
    return h(
      'div.go',
      {},
      h('button.drive', { onclick: start(false) }, 'Drive'),
      h('button.ride', { onclick: start(true) }, 'Let it drive itself'),
      h('p', {}, 'Or try ', PICKS.map(([t, o], i) => [i ? ', ' : '', h('button', { onclick: () => this.take(o) }, t)])),
    ); // prettier-ignore
  }
  take({ line, stop, dir, time }) {
    const q = this.lines[line].stops.find((x) => x.c === stop) || this.lines[line].stops[0];
    this.pick(line, q.c);
    // no train starts from the last stop of its way
    const end = this.lines[line].stops.at(dir > 0 ? -1 : 0);
    this.set({ dir: q === end ? -dir : dir, time: time * 3600 });
  }
  /** @param {string} text why a drive did not start */
  alert(text) {
    this.form.prepend(h('p.alert', { role: 'alert' }, text));
  }
  show(on) {
    this.el.hidden = !on;
  }
}
