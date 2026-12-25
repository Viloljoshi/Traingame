// The departures board: pick a line, a service from the real timetable, a rake and the conditions.
import { h, hm } from './dom.js';
import { RAKES, PLAYABLE } from '../sim/rakes.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ROUTES = {
  SE: { sys: 'CR', name: 'Central: CSMT to Karjat and Khopoli', short: 'CSMT – Khopoli', far: ['KHPI', 'KJT', 'BUD', 'ABH', 'VGI', 'NRL', 'BVS'] },
  NE: { sys: 'CR', name: 'Central: CSMT to Kasara', short: 'CSMT – Kasara', far: ['KSRA', 'ASO', 'TLA', 'ABY'] },
  WR: { sys: 'WR', name: 'Western: Churchgate to Virar', short: 'Churchgate – Virar', far: [] },
};
const PICKS = [
  ['The Khopoli run', 'End to end, 115 km, down the Bhor Ghat foothills', (t) => t.sys === 'CR' && t.s[0][0] === 'CSMT' && t.to === 'KHPI', 960],
  ['Morning crush to CSMT', 'Fast up from Karjat side into the peak', (t) => t.sys === 'CR' && t.to === 'CSMT' && t.f && t.s[0][0] === 'KJT', 460],
  ['Evening on yellows', 'Slow down local, trains stacked signal to signal', (t) => t.sys === 'CR' && t.s[0][0] === 'CSMT' && !t.f && t.to === 'KYN', 1110],
  ['Virar fast', 'The most crowded train in the city', (t) => t.sys === 'WR' && t.s[0][0] === 'CCG' && t.to === 'VR' && t.f, 1125],
  ['Churchgate, all stations', 'Up slow from Borivali, morning', (t) => t.sys === 'WR' && t.to === 'CCG' && !t.f && t.s[0][0] === 'BVI', 510],
];
/** the maps are free to use as long as they are credited where people see it */
const credit = () =>
  h(
    'p.credit',
    {},
    'Map data © ',
    h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap contributors'),
    '. A fan-made game, not connected with Indian Railways.',
  );
export class Menu {
  constructor(root, net, trips, o) {
    this.net = net;
    this.trips = trips.filter((t) => t.k === 'L');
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
  routeOf(t) {
    return t.sys === 'WR'
      ? 'WR'
      : t.l.some((l) => /C_(DS|US)/.test(l[0])) && t.s.some(([c]) => ['SHAD', 'ABY', 'TLA', 'KSRA', 'ASO', 'KDV', 'VSD', 'ATG', 'THS', 'KE', 'OMB'].includes(c))
        ? 'NE'
        : 'SE';
  }
  list() {
    const s = this.st;
    return this.trips
      .filter(
        (t) =>
          ROUTES[s.route].sys === t.sys &&
          t.dir === s.dir &&
          (t.d >> s.day) & 1 &&
          t.s[0][1] >= s.from &&
          (s.route === 'WR' || this.routeOf(t) === s.route) &&
          (s.kind === 'all' || (s.kind === 'fast' ? t.f : s.kind === 'slow' ? !t.f : s.kind === 'ac' ? RAKES[t.r].ac : t.c === 15)),
      )
      .sort((a, b) => a.s[0][1] - b.s[0][1]);
  }
  set(o) {
    Object.assign(this.st, o);
    this.draw();
  }
  choose(t) {
    const r = t.r;
    Object.assign(this.st, { trip: t, rake: r, cars: t.c, startStop: 0 });
    this.draw();
    this.cb.preview(this.st.rake, this.st.cars, t.sys);
  }
  pick(p) {
    const c =
      this.trips.filter((t) => p[2](t) && (t.d >> this.st.day) & 1).sort((a, b) => Math.abs(a.s[0][1] - p[3]) - Math.abs(b.s[0][1] - p[3]))[0] ||
      this.trips.filter(p[2]).sort((a, b) => Math.abs(a.s[0][1] - p[3]) - Math.abs(b.s[0][1] - p[3]))[0];
    if (!c) return;
    if (!((c.d >> this.st.day) & 1)) this.st.day = [0, 1, 2, 3, 4, 5, 6].find((d) => (c.d >> d) & 1);
    Object.assign(this.st, { route: this.routeOf(c), dir: c.dir, from: Math.max(0, c.s[0][1] - 10), kind: 'all' });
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
          s.route === 'WR'
            ? [
                [1, 'From Churchgate'],
                [-1, 'To Churchgate'],
              ]
            : [
                [1, 'From CSMT'],
                [-1, 'To CSMT'],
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
          h('p.big', {}, `${hm(t.s[s.startStop][1])} ${this.name(t.to)}`),
          h('p', {}, `${t.n}, ${t.f ? 'fast' : 'slow'}, ${t.s.length} stops, arrives ${hm(t.s.at(-1)[1])}`),
          h(
            'label.time',
            {},
            h('span.lbl', {}, 'Take over at'),
            h(
              'select',
              { onchange: (e) => this.set({ startStop: +e.target.value }) },
              t.s.slice(0, -1).map(([c, m], i) => h('option', { value: i, selected: i === s.startStop }, `${hm(m)} ${this.name(c)}`)),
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
          h('button.drive', { onclick: () => this.cb.start({ ...s, auto: false }) }, 'Drive'),
          h('button.watch', { onclick: () => this.cb.start({ ...s, auto: true }) }, 'Watch the autopilot'),
        ),
      ],
    );
    this.el.replaceChildren(board, h('div.mid', {}, picks, credit()), side);
    this.el.querySelector('.rows').scrollTop = keep;
  }
  show(v) {
    this.el.hidden = !v;
  }
}
