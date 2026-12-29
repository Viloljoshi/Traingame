// The departures board: pick a line, a service from the real timetable, a rake and the conditions.
import { h, hm } from './dom.js';
import { RAKES, PLAYABLE } from '../sim/rakes.js';
import { isEmpty, leavesAt } from '../sim/empties.js';
import { AUTO } from '../game/saves.js';
import { PICKS, ROUTES, routeOf } from './routes.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** the maps are free to use as long as they are credited where people see it */
const credit = () =>
  h(
    'p.credit',
    {},
    'Map data © ',
    h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap contributors'),
    '. A fan-made game, not connected with Indian Railways.',
  );
const saidWhen = (at) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
export class Menu {
  constructor(root, net, trips, o) {
    this.net = net;
    this.trips = trips.filter((t) => t.k === 'L');
    this.empties = trips.filter((t) => isEmpty(t) && t.nx);
    this.cb = o;
    const now = new Date();
    this.st = {
      route: 'SE',
      dir: 1,
      day: (now.getDay() + 6) % 7,
      from: 1080,
      kind: 'all',
      trip: null,
      rake: 'siemens',
      cars: 12,
      wet: false,
      chaos: 1,
      auto: false,
      aws: false,
      feel: 'quick',
      startStop: 0,
      quality: 'high',
    };
    this.el = h('div#menu');
    root.append(this.el);
    this.draw();
    const p = this.list()[0];
    if (p) this.choose(p);
  }
  name(c) {
    return this.net.stations[c]?.n || c;
  }
  /** the run that brings the rake of a train from the sidings, if it has one */
  bringing(t) {
    return this.empties.find((q) => q.nx === t.n && q.sys === t.sys && (q.d >> this.st.day) & 1);
  }
  /** @returns {object} what was chosen, ready to start: with the empty run in place of the train where the player takes over on the sidings */
  chosen(auto) {
    const s = { ...this.st, auto };
    return s.startStop < 0 ? { ...s, trip: this.bringing(s.trip), startStop: 0 } : s;
  }
  /** the places where the player can take over, the sidings first */
  places(t) {
    const e = this.bringing(t);
    const stops = t.s.slice(0, -1).map(([c, m], i) => [i, `${hm(m)} ${this.name(c)}`]);
    return e ? [[-1, `${hm(leavesAt(e) / 60)} ${this.name(e.s[0][0])}, empty to ${this.name(e.to)}`], ...stops] : stops;
  }
  list() {
    const s = this.st;
    return this.trips
      .filter(
        (t) =>
          routeOf(t) === s.route &&
          t.dir === s.dir &&
          (t.d >> s.day) & 1 &&
          t.s[0][1] >= s.from &&
          (s.kind === 'all' || (s.kind === 'fast' ? t.f : s.kind === 'slow' ? !t.f : s.kind === 'ac' ? RAKES[t.r].ac : t.c === 15)),
      )
      .sort((a, b) => a.s[0][1] - b.s[0][1]);
  }
  /** a number can stand for another train on another day, such as an AC one from Monday to Saturday only: takes over the one of the day */
  ofTheDay() {
    const { trip, day, rake } = this.st;
    if (!trip || (trip.d >> day) & 1) return;
    const twin = this.trips.find((t) => t.n === trip.n && t.sys === trip.sys && (t.d >> day) & 1);
    if (!twin) return;
    Object.assign(this.st, { trip: twin, rake: rake === trip.r ? twin.r : rake });
    this.cb.preview(this.st.rake, this.st.cars, twin.sys);
  }
  set(o) {
    Object.assign(this.st, o);
    this.ofTheDay();
    if (this.st.startStop < 0 && !this.bringing(this.st.trip)) this.st.startStop = 0; // not on this day
    this.draw();
  }
  choose(t) {
    const r = t.r;
    Object.assign(this.st, { trip: t, rake: r, cars: t.c, startStop: this.bringing(t) ? -1 : 0 });
    this.draw();
    this.cb.preview(this.st.rake, this.st.cars, t.sys);
  }
  pick(p) {
    const c =
      this.trips.filter((t) => p[2](t) && (t.d >> this.st.day) & 1).sort((a, b) => Math.abs(a.s[0][1] - p[3]) - Math.abs(b.s[0][1] - p[3]))[0] ||
      this.trips.filter(p[2]).sort((a, b) => Math.abs(a.s[0][1] - p[3]) - Math.abs(b.s[0][1] - p[3]))[0];
    if (!c) return;
    if (!((c.d >> this.st.day) & 1)) this.st.day = [0, 1, 2, 3, 4, 5, 6].find((d) => (c.d >> d) & 1);
    Object.assign(this.st, { route: routeOf(c), dir: c.dir, from: Math.max(0, c.s[0][1] - 10), kind: 'all' });
    this.choose(c);
  }
  draw() {
    const s = this.st,
      L = this.list(),
      keep = this.el.querySelector('.rows')?.scrollTop || 0,
      seg = (label, opts, cur, f) =>
        h(
          'div.seg',
          { role: 'group', 'aria-label': label },
          h('span.lbl', {}, label),
          h(
            'div',
            {},
            opts.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === cur), onclick: () => f(v) }, t)),
          ),
        );
    const t = s.trip,
      r = RAKES[s.rake];
    const board = h(
      'section.board',
      { 'aria-label': 'Choose a service' },
      h('header.name', {}, h('span.mr', { lang: 'mr' }, 'मुंबई लोकल'), h('h1', {}, 'MUMBAI LOCAL')),
      h(
        'div.routes',
        { role: 'tablist' },
        Object.entries(ROUTES).map(([k, v]) => h('button', { role: 'tab', 'aria-selected': String(k === s.route), onclick: () => this.set({ route: k }) }, v.short)),
      ),
      h(
        'div.filters',
        {},
        seg(
          'Direction',
          [
            [1, `From ${ROUTES[s.route].home}`],
            [-1, `To ${ROUTES[s.route].home}`],
          ],
          s.dir,
          (dir) => this.set({ dir }),
        ),
        seg(
          'Type',
          [
            ['all', 'All'],
            ['fast', 'Fast'],
            ['slow', 'Slow'],
            ['ac', 'AC'],
            ['15', '15-car'],
          ],
          s.kind,
          (kind) => this.set({ kind }),
        ),
        h(
          'label.time',
          {},
          h('span.lbl', {}, 'From'),
          h('input', {
            type: 'time',
            value: hm(s.from),
            onchange: (e) => {
              const [a, b] = e.target.value.split(':').map(Number);
              if (Number.isFinite(a)) this.set({ from: a * 60 + b });
            },
          }),
        ),
        h(
          'label.time',
          {},
          h('span.lbl', {}, 'Day'),
          h(
            'select',
            { onchange: (e) => this.set({ day: +e.target.value }) },
            DAYS.map((d, i) => h('option', { value: i, selected: i === s.day }, d)),
          ),
        ),
      ),
      h(
        'div.rows',
        { role: 'listbox', 'aria-label': 'Trains' },
        L.length
          ? L.slice(0, 140).map((x) =>
              h(
                'button.row',
                { role: 'option', 'aria-selected': String(x === t), onclick: () => this.choose(x) },
                h('b', {}, hm(x.s[0][1])),
                h('span.to', {}, this.name(x.to), h('small', {}, `from ${this.name(x.s[0][0])} · ${x.n}`)),
                h(x.f ? 'i.f' : 'i.s', {}, x.f ? 'F' : 'S'),
                h('span.cars', {}, RAKES[x.r].ac ? 'AC' : '', ` ${x.c}`),
              ),
            )
          : h('p.none', {}, 'No trains match. Try an earlier time or another type.'),
      ),
    );
    const picks = h(
      'nav.picks',
      { 'aria-label': 'Good places to start' },
      PICKS.map((p) => h('button', { onclick: () => this.pick(p) }, h('b', {}, p[0]), h('span', {}, p[1]))),
    );
    const side = h(
      'section.setup',
      { 'aria-label': 'Rake and conditions' },
      t && [
        h(
          'div.svc',
          {},
          h('p.big', {}, `${hm(t.s[Math.max(0, s.startStop)][1])} ${this.name(t.to)}`),
          h('p', {}, `${t.n}, ${t.f ? 'fast' : 'slow'}, ${t.s.length} stops, ${t.at ? `changes direction at ${this.name(t.at)}` : 'arrives'} ${hm(t.s.at(-1)[1])}`),
          h(
            'label.time',
            {},
            h('span.lbl', {}, 'Take over at'),
            h(
              'select',
              { onchange: (e) => this.set({ startStop: +e.target.value }) },
              this.places(t).map(([i, text]) => h('option', { value: i, selected: i === s.startStop }, text)),
            ),
          ),
        ),
        h(
          'div.rakes',
          { role: 'listbox', 'aria-label': 'Rake' },
          PLAYABLE.map((id) => {
            const k = RAKES[id];
            return h(
              'button',
              {
                role: 'option',
                'aria-selected': String(id === s.rake),
                onclick: () => {
                  const cars = k.cars.includes(s.cars) ? s.cars : k.cars.at(-1);
                  Object.assign(this.st, { rake: id, cars });
                  this.draw();
                  this.cb.preview(id, cars, t.sys);
                },
              },
              h('b', {}, k.name),
              h('small', {}, `${k.short} · ${k.year}`),
            );
          }),
        ),
        h(
          'p.desc',
          {},
          r.desc,
          ' ',
          h(
            'span.fig',
            {},
            `${s.cars} cars, ${Math.round(r.tarePerCar * s.cars)} t empty, ${((r.powerPerCar * s.cars) / 1000).toFixed(1)} MW, ${r.maxV} km/h, up to ${(r.crush * s.cars).toLocaleString('en-IN')} people`,
          ),
        ),
        h(
          'div.opts',
          {},
          seg(
            'Cars',
            r.cars.map((c) => [c, String(c)]),
            s.cars,
            (cars) => {
              this.set({ cars });
              this.cb.preview(s.rake, cars, t.sys);
            },
          ),
          seg(
            'Weather',
            [
              [false, 'Clear'],
              [true, 'Monsoon'],
            ],
            s.wet,
            (wet) => this.set({ wet }),
          ),
          seg(
            'Disruption',
            [
              [0, 'None'],
              [1, 'Normal'],
              [2, 'Chaos'],
            ],
            s.chaos,
            (chaos) => this.set({ chaos }),
          ),
          seg(
            'Response',
            [
              ['quick', 'Quick'],
              ['real', 'True to life'],
            ],
            s.feel,
            (feel) => this.set({ feel }),
          ),
          seg(
            'Automatic braking at signals',
            [
              [false, 'Off'],
              [true, 'On'],
            ],
            s.aws,
            (aws) => this.set({ aws }),
          ),
          seg(
            'Graphics',
            [
              ['high', 'High'],
              ['low', 'Low'],
            ],
            s.quality,
            (quality) => this.set({ quality }),
          ),
        ),
        h(
          'div.go',
          {},
          h('button.drive', { onclick: () => this.cb.start(this.chosen(false)) }, 'Drive'),
          h('button.watch', { onclick: () => this.cb.start(this.chosen(true)) }, 'Watch the autopilot'),
        ),
      ],
    );
    this.el.replaceChildren(board, h('div.mid', {}, this.saved(), picks, credit()), side);
    this.el.querySelector('.rows').scrollTop = keep;
  }
  /** the games that can be gone on with, or nothing */
  saved() {
    const all = this.cb.saves.list();
    if (!all.length) return null;
    const remove = (id) => {
      this.cb.saves.remove(id);
      this.draw();
    };
    return h(
      'section.saves',
      { 'aria-label': 'Saved games' },
      h('h2', {}, 'Go on with'),
      all.map((s) =>
        h(
          'div',
          {},
          h(
            'button.on',
            { type: 'button', onclick: () => this.cb.resume(s.id) },
            h('b', {}, s.title),
            h('span', {}, s.where, h('small', {}, s.id === AUTO ? 'last run' : `saved ${saidWhen(s.at)}`)),
          ),
          h('button.off', { type: 'button', 'aria-label': `Remove ${s.title}`, title: 'Remove', onclick: () => remove(s.id) }, '×'),
        ),
      ),
    );
  }
  show(v) {
    if (v) this.draw();
    this.el.hidden = !v;
  }
}
