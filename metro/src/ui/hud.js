// Everything over the picture while driving: band, console, announcements as text, notes, lists and the pause card.
import { h } from './dom.js';
import { Band, clock } from './band.js';
import { Console } from './console.js';

const KEYS = [
  ['W / S', 'power, brake'],
  ['X', 'coast'],
  ['A', 'automatic driving on or off'],
  ['D', 'doors'],
  ['E', 'emergency brake'],
  ['Space', 'horn'],
  ['I', 'inch to the stopping mark'],
  ['P', 'train protection on or off'],
  ['T', 'time ×1, ×2, ×4, ×8'],
  ['1 to 9', 'camera; again for the next view'],
  ['C', 'step through all views'],
  ['Drag, wheel', 'look round, zoom'],
  ['L', 'head lamps'],
  ['J', 'all stops'],
  ['M', 'sound off or on'],
  ['U', 'hide the display'],
  ['Esc', 'pause'],
];
const NODOORS = {
  moving: 'Stop the train before opening the doors.',
  'off the mark': 'Not at the stopping mark. Press I to inch to it.',
  'wrong side': 'The platform is on the other side.',
};
const ENDS = {
  crash: ['Collision', 'Your train ran into the one ahead with the protection switched off.'],
  night: ['End of service', 'It is midnight and the trains are going to the depot.'],
};
export class Hud {
  /** @param {HTMLElement} root, @param {{action: (a: string) => void, key: (k: string) => void, notch: (n: number) => void, horn: (on: boolean) => void, mute: () => boolean}} cb */
  constructor(root, cb) {
    this.cb = cb;
    this.band = new Band();
    this.console = new Console(cb);
    this.el = h('div#hud', { hidden: true }, this.band.el, (this.say = h('p.say', { hidden: true })), (this.notes = h('div.notes', { role: 'status' })), (this.cam = h('p.cam')), (this.side = h('aside', { hidden: true })), this.console.el, (this.card = h('div.card', { hidden: true }))); // prettier-ignore
    root.append(this.el);
    this.due = 0;
  }
  begin(game) {
    this.game = game;
    this.band.begin(game.line, (s) => game.world.changes(s));
    this.view(game.cams.name);
    this.side.hidden = this.card.hidden = true;
    this.el.classList.remove('bare');
    this.notes.replaceChildren();
    this.line(null);
    this.note(game.o.watch ? 'The train drives itself. Press A to take over.' : 'Doors are open. When it is time to leave, press D, then hold W for power.', 9);
  }
  show(on) {
    this.el.hidden = !on;
  }
  hide() {
    this.el.classList.toggle('bare');
  }
  view(name) {
    this.cam.textContent = name;
    this.cam.classList.remove('gone');
    clearTimeout(this.camOut);
    this.camOut = setTimeout(() => this.cam.classList.add('gone'), 2600);
  }
  /** words of the announcement now playing; null when it is over @param {{lang: string, text: string}|null} o */
  line(o) {
    this.say.hidden = !o;
    if (!o) return;
    this.say.lang = o.lang;
    this.say.textContent = o.text;
  }
  /** @param {string} text, @param {number} secs, @param {string} kind '' or 'bad' */
  note(text, secs = 5, kind = '') {
    const n = h(`p${kind ? `.${kind}` : ''}`, {}, text);
    this.notes.append(n);
    while (this.notes.children.length > 3) this.notes.firstChild.remove();
    setTimeout(() => n.remove(), secs * 1000);
  }
  /** news from the drive */
  told(event, d, game) {
    const say = {
      ready: () => this.note('Time to leave. Press D to close the doors.', 7),
      closed: () => game.p.mode !== 'ATO' && this.note('Doors shut. Hold W for power.', 4),
      missed: () => this.note(`${d.stop.en} was missed. The train goes on to the next stop.`, 6, 'bad'),
      turn: () => this.note(game.p.mode === 'ATO' ? 'Everybody is off. The train runs to the end of the track to change direction.' : 'Everybody is off. Drive on slowly, 25 km/h, to the end of the track behind the station.', 9),
      walk: () => this.note('Changing ends.', 5),
      reversed: () => this.note(`New trip to ${d.dest.en}. The train crosses to the other platform at ${d.stop.en}.`, 9),
      nodoors: () => this.note(NODOORS[d.why], 5, 'bad'),
      noinch: () => this.note('Inching works at a stand with shut doors, within 15 m of the mark.', 5),
      warp: () => this.note(d.warp > 1 ? `Time runs ${d.warp} times as fast.` : 'Time runs normally.', 3),
      mode: () => this.note({ ATO: 'Automatic driving: the train starts, runs and stops by itself.', ATP: 'You drive. No speed limit: the protection only keeps you off the train ahead and the end of the track.', OFF: 'Protection off: nothing stops you from hitting the train ahead.' }[d.mode], 6, d.mode === 'OFF' ? 'bad' : ''),
      end: () => this.over(d.why),
    }; // prettier-ignore
    say[event]?.();
  }
  update(dt, game) {
    this.console.live(game.p);
    this.band.live(game.p);
    this.due -= dt / game.warp;
    if (this.due > 0) return;
    this.due = 0.2;
    this.console.slow(game.p, { view: game.cams.name, warp: game.warp });
    this.band.slow(game);
    if (!this.side.hidden && this.open === 'stops') this.stops(game);
  }
  toggle(what) {
    if (what === 'map') what = 'stops';
    const same = this.open === what && !this.side.hidden;
    this.side.hidden = same;
    this.open = what;
    if (same) return;
    if (what === 'help')
      this.side.replaceChildren(
        h('h2', {}, 'Keys'),
        h(
          'dl',
          {},
          KEYS.map(([k, t]) => [h('dt', {}, k), h('dd', {}, t)]),
        ),
      );
    else this.stops(this.game);
  }
  stops(game) {
    const { run, p, t } = game;
    const now = run.phase === 'dwell' || run.phase === 'closing' ? run.stop : p.target;
    const at = run.calls.findIndex((c) => c.stop === now);
    const key = `${at}${p.dir}${Math.floor(t / 30)}`;
    if (key === this.listed && this.side.querySelector('ol')) return;
    this.listed = key;
    const row = (c, i) => {
      const x = game.world.changes(c.stop);
      return h(`li${i < at || at < 0 ? '.past' : i === at ? '.now' : ''}`, {}, h('time', {}, clock(run.dep + c.out + run.shift).slice(0, 5)), h('b', {}, c.stop.en), h('span.x', {}, x.map((q) => h('i', { style: { background: q.line.colour }, title: q.line.name }, q.stop.l)))); // prettier-ignore
    };
    this.side.replaceChildren(h('h2', {}, `Train ${run.number} to ${run.dest.en}`), h('ol', { style: { '--line': game.line.colour } }, run.calls.map(row)));
    this.side.querySelector('.now')?.scrollIntoView({ block: 'center' });
  }
  mute() {
    this.note(this.cb.mute() ? 'Sound off.' : 'Sound on.', 2);
  }
  pause(on) {
    this.card.hidden = !on;
    if (!on) return;
    this.sheet('Paused', '', [
      ['resume', 'Carry on'],
      ['restart', 'Start again'],
      ['menu', 'Choose another train'],
    ]);
  }
  over(why) {
    this.card.hidden = false;
    this.sheet(...ENDS[why], [
      ['restart', 'Start again'],
      ['menu', 'Choose another train'],
    ]);
  }
  sheet(title, text, actions) {
    const go = (a) => () => ((this.card.hidden = true), this.cb.action(a));
    this.card.replaceChildren(h('div', { role: 'dialog', 'aria-label': title }, h('h2', {}, title), text && h('p', {}, text), actions.map(([a, label], i) => h(`button${i ? '' : '.first'}`, { onclick: go(a) }, label)))); // prettier-ignore
    this.card.querySelector('button').focus();
  }
}
