// In-game readouts and controls: the driving bar, signal ahead, stations ahead, traffic, messages and reports.
import { h, hm } from './dom.js';
import { nextService } from '../sim/turnaround.js';
import { changeAhead } from '../world/routeLights.js';
import { isEmpty } from '../sim/empties.js';
import { alongside } from '../world/alongside.js';
import { DriveBar } from './driveBar.js';

const KEYS = [
  ['W / S', 'One notch more power / more brake. Hold to run through'],
  ['X', 'Handle to neutral'],
  ['Space', 'Horn'],
  ['E', 'Emergency brake'],
  ['D', 'Doors (AC and closed-door rakes)'],
  ['V', 'Wipers: off, slow, fast'],
  ['L', 'Headlights'],
  ['B', 'Bell to the guard'],
  ['C', 'Next camera'],
  ['1 to 5', 'Cab, train, last coach, close-up, middle coach'],
  ['6 to 9', 'Trackside, overhead, free camera, other trains'],
  ['[ and ]', 'Follow another train (view 9)'],
  ['Mouse', 'Drag to look, wheel to zoom'],
  ['I', 'Which train is that? In outside views, or click it; I again hides it'],
  ['Q', 'Acknowledge the signal buzzer, if automatic braking is on'],
  ['A', 'Autopilot on or off'],
  ['T', 'Time ×1, ×2, ×4, ×8 (autopilot only)'],
  ['J', 'All stops and times'],
  ['N', 'Map of the trains around you'],
  ['H', 'Hide or show the panels'],
  ['M', 'Mute'],
  ['K', 'Save the game'],
  ['Esc', 'Pause, and silence everything'],
];
const ASP = ['Red', 'Yellow', 'Double yellow', 'Green'];
const LAMPS = [[3], [2], [0, 2], [1]];
const SHOWN = 6;
const away = (d) => (d > 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(d / 10) * 10)} m`);

/** the button that goes on with the same rake as its next train, where that needs no other */
function onwards(trip, net) {
  if (trip.at) return [['Change ends and go on', 'onward']];
  return trip.k === 'E' && trip.nx ? [[`Drive the ${hm(trip.as[1])} to ${net.stations[trip.as[0]].n}`, 'onward']] : [];
}
/** what happens at the doors: from a jammed platform only a few get into a train that is full already */
const FEW = 400;
const boarding = ({ lastX: x, pax, cap }) => {
  if (!x?.left || pax <= cap) return 'Boarding';
  return x.on > FEW ? 'Jammed full' : `Jammed, only ${x.on} got in`;
};

export class Hud {
  constructor(root, cb) {
    this.cb = cb;
    this.t = 0;
    this.el = h(
      'div#hud',
      { hidden: true },
      this.top(),
      (this.bar = new DriveBar(cb)).el,
      (this.strip = h('canvas.strip', { width: 760, height: 132, hidden: true, 'aria-label': 'Trains around you' })),
      (this.log = h('div.log', { 'aria-live': 'polite' })),
      (this.aws = h('button.aws', { hidden: true, onclick: () => cb.key('q') }, 'Press Q')),
      (this.list = h('div.stops', { hidden: true })),
    );
    this.panel = h('div#panel', { hidden: true });
    root.append(this.el, this.panel);
  }
  top() {
    return [
      h(
        'div.next',
        {},
        (this.nLbl = h('p.lbl', {}, 'Next station')),
        (this.nName = h('p.stn')),
        (this.nMr = h('p.mrn', { lang: 'mr' })),
        (this.nInfo = h('p.inf')),
        (this.line = h('ol.line', { 'aria-label': 'Stations ahead' })),
      ),
      h(
        'div.sig',
        {},
        (this.lamps = h(
          'div.head',
          { role: 'img' },
          [0, 1, 2, 3].map(() => h('i')),
        )),
        h('div', {}, (this.sName = h('b')), (this.sInfo = h('p')), (this.sWay = h('p.way', { hidden: true }))),
      ),
      h('div.clock', {}, (this.clock = h('b')), (this.delay = h('span')), (this.warp = h('span.warp'))),
    ];
  }
  /** the map of nearby trains */
  toggleMap() {
    this.strip.hidden = !this.strip.hidden;
    this.beat = 0;
  }
  /** take everything off the screen but messages */
  toggleBare() {
    this.el.classList.toggle('bare');
  }
  message(m) {
    const e = h(`p.${m.kind || 'info'}`, {}, m.text);
    this.log.prepend(e);
    while (this.log.children.length > 3) this.log.lastChild.remove();
    setTimeout(() => e.classList.add('old'), 7000);
    setTimeout(() => e.remove(), 9000);
  }
  route(points, net) {
    this.points = points;
    this.net = net;
    this.lineKey = '';
  }

  update(dt, p, sim, net, warp, lines, cam) {
    this.t -= dt;
    this.bar.live(p);
    this.aws.hidden = !p.awsWarn;
    if (this.t > 0) return;
    this.t = 0.12;
    this.station(p, net);
    this.signal(p, sim);
    this.time(p, sim, warp);
    this.bar.slow(p, cam, !this.strip.hidden);
    this.beat = (this.beat || 0) + 1;
    if (this.beat % 5 === 1 && !this.strip.hidden) this.traffic(p.t, sim, lines);
    if (this.beat % 8 === 1) this.ahead(p);
    if (!this.list.hidden && this.beat % 8 === 1) this.stops(p, net);
  }
  station(p, net) {
    const n = p.next;
    if (!n) return;
    const t = p.t;
    const s = net.stations[n.c];
    const last = t.si === t.stops.length - 1;
    const dwell = t.state === 'dwell';
    this.nLbl.textContent = dwell ? 'At' : last ? 'Last station' : 'Next station';
    this.nName.textContent = s.n;
    this.nMr.textContent = s.mr;
    this.nInfo.textContent = dwell
      ? p.ready && !last
        ? 'Two bells. Right away when the signal clears.'
        : t.doorWait
          ? 'Press D to open the doors'
          : last
            ? isEmpty(t.trip)
              ? 'The rake is in'
              : t.pax > 0
                ? `Everyone gets off here: ${t.pax.toLocaleString('en-IN')} still on board`
                : 'All passengers are off'
            : `${isEmpty(t.trip) ? 'Empty rake' : boarding(t)}, due out ${hm(n.d / 60)}`
      : `${away(n.p - t.p)}, due ${hm(n.a / 60)}${n.pf ? `, platform ${n.pf}` : ''}`;
  }
  /** the line ahead: solid dots are halts, hollow ones are run through */
  ahead(p) {
    if (!this.points) return;
    const at = p.t.state === 'dwell' ? p.next.p - 5 : p.t.p;
    const i = this.points.findIndex((q) => q.p > at);
    const key = `${i}`;
    if (key === this.lineKey) return;
    this.lineKey = key;
    const kind = isEmpty(p.t.trip) ? 'Empty' : p.t.trip.f ? 'Fast' : 'Slow';
    this.line.replaceChildren(
      h(`li.kind${kind === 'Fast' ? '.f' : '.s'}`, {}, kind),
      ...(i < 0
        ? []
        : this.points.slice(i, i + SHOWN).map((q) => h(q.halt ? 'li.halt' : 'li.skip', {}, this.net.stations[q.c].n, q.halt ? '' : h('small', {}, 'no stop')))),
    );
  }
  /** tells of the next change of track, before the signal and while the train is on the points */
  way(t, clear) {
    const c = changeAhead(t);
    this.sWay.hidden = !c;
    if (!c) return;
    const side = c.side > 0 ? 'right' : 'left';
    this.sWay.dataset.side = side;
    const set = c.past || (c.here && clear);
    this.sWay.classList.toggle('set', set);
    this.sWay.textContent = set ? `Changing track, ${side} to ${c.to}` : `Track change in ${away(c.d)}, ${side} to ${c.to}`;
  }
  signal(p, sim) {
    const s = p.signal;
    this.way(p.t, s?.asp > 0);
    if (!s) return void ((this.sName.textContent = ''), (this.sInfo.textContent = ''));
    [...this.lamps.children].forEach((e, i) => (e.className = LAMPS[s.asp].includes(i) ? ['y', 'g', 'y', 'r'][i] : ''));
    const side = s.asp > 0 ? s.div : 0;
    this.lamps.dataset.route = side > 0 ? 'right' : side < 0 ? 'left' : '';
    this.lamps.setAttribute('aria-label', ASP[s.asp] + (side ? `, route set to the ${this.lamps.dataset.route}` : ''));
    this.sName.textContent = ASP[s.asp];
    const held = p.t.heldFor && p.t.heldFor.until > sim.t && s.asp === 0;
    this.sInfo.textContent = `${s.no}, ${away(s.d)}${held ? `, ${p.t.heldFor.why}` : ''}`;
  }
  time(p, sim, warp) {
    const t = p.t;
    const n = p.next;
    const waits = isEmpty(t.trip) && t.state === 'dwell' && t.si === 0; // on the siding since long before it is due to leave
    const late = waits ? Math.max(0, sim.t - n.d) : t.state === 'dwell' ? t.delay : n ? sim.t + Math.max(0, (n.p - t.p) / 13) - n.a : 0;
    const m = Math.round(late / 60);
    this.clock.textContent = `${hm(sim.t / 60)}:${String(Math.floor(sim.t % 60)).padStart(2, '0')}`;
    this.delay.textContent = m > 0 ? `${m} min late` : m < -1 ? 'early' : 'on time';
    this.delay.className = m > 3 ? 'late' : '';
    this.warp.textContent = warp > 1 ? `×${warp}` : '';
  }
  traffic(t, sim, lines) {
    const c = this.strip,
      g = c.getContext('2d'),
      W = c.width,
      H = c.height,
      pc = t.path.piece(t.p),
      line = pc.line,
      s = pc.s0 + t.p - pc.p0,
      al = alongside(lines, line, Math.min(line.len - 5, Math.max(5, s)), 90);
    g.clearRect(0, 0, W, H);
    const R = 3200,
      X = (d) => W * 0.36 + (d / R) * W * 0.62,
      rows = new Map(al.map((q, i) => [q.line, 24 + ((H - 40) * i) / Math.max(1, al.length - 1)]));
    g.font = '600 15px "Barlow Condensed"';
    g.textBaseline = 'middle';
    const near = (l) => al.find((q) => q.line === l);
    for (const [l, y] of rows) {
      g.strokeStyle = 'rgba(255,255,255,.28)';
      g.lineWidth = l === line ? 3 : 1.5;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      const same = l.dir === line.dir,
        q = near(l);
      for (const e of l.sig) {
        const d = (e.s - q.s) * (same ? 1 : -1),
          x = X(d);
        if (x < 0 || x > W) continue;
        g.fillStyle = ['#ff3b26', '#ffb21c', '#ffd668', '#35e08a'][e.asp];
        g.globalAlpha = same ? 1 : 0.45;
        g.beginPath();
        g.arc(x, y - (same ? 7 : -7), 2.6, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
    }
    g.fillStyle = 'rgba(255,255,255,.6)';
    for (const [code, q] of line.stations) {
      const x = X(q - s);
      if (x > 20 && x < W - 20) {
        g.fillRect(x - 0.5, 12, 1, H - 24);
        g.textAlign = 'center';
        g.fillText(code, x, 7);
      }
    }
    for (const [l, y] of rows) {
      const q = near(l),
        sg = l.dir === line.dir ? 1 : -1;
      for (const e of l.tr || []) {
        const a = X((e.a - q.s) * sg),
          b = X((e.b - q.s) * sg),
          x0 = Math.min(a, b),
          w = Math.max(5, Math.abs(b - a));
        if (x0 > W || x0 + w < 0) continue;
        g.fillStyle = e.t === t ? '#f2c114' : e.t.express ? '#ff6a4d' : e.t.trip.f ? '#8fd3ff' : '#e9e6da';
        g.beginPath();
        g.roundRect(x0, y - 5, w, 10, 4);
        g.fill();
        if (e.t.express && w > 30) {
          g.fillStyle = '#fff';
          g.textAlign = 'left';
          g.fillText(e.t.trip.nm?.slice(0, 22) || e.t.id, x0 + w + 5, y);
        }
      }
    }
  }
  stops(p, net) {
    const t = p.t;
    this.list.replaceChildren(
      h('p.lbl', {}, `${t.id} ${t.trip.f ? 'fast' : 'slow'}`),
      ...(this.points || []).map((q) => {
        const s = q.stop;
        const i = s ? t.stops.indexOf(s) : -1;
        const cls = i === t.si ? '.on' : q.p < t.p - 5 ? '.past' : s ? '' : '.skip';
        return h(
          `p${cls}`,
          {},
          h('b', {}, s ? hm(s.d / 60) : 'no stop'),
          net.stations[q.c].n,
          s?.pf ? h('i', {}, `PF ${s.pf}`) : '',
          s && s.late > 60 ? h('small', {}, `+${Math.round(s.late / 60)}`) : '',
        );
      }),
    );
  }
  toggleStops(p, net) {
    this.list.hidden = !this.list.hidden;
    if (this.list.hidden) return;
    this.stops(p, net);
    this.list.querySelector('.on')?.scrollIntoView({ block: 'center' });
  }
  show(v) {
    this.el.hidden = !v;
  }
  pause() {
    this.dialog(
      'Paused',
      [
        h(
          'dl.keys',
          {},
          KEYS.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]),
        ),
      ],
      [
        ['Continue', 'resume'],
        ['Save the game', 'save'],
        ['Restart', 'restart'],
        ['Leave the train', 'menu'],
      ],
    );
  }
  /** saves, and says on the button itself how it went */
  saved(button) {
    const { ok, text } = this.cb.action('save');
    button.textContent = text;
    button.classList.toggle('done', ok);
    button.setAttribute('role', 'status');
  }
  dialog(title, body, acts) {
    this.panel.replaceChildren(
      h(
        'div.card',
        { role: 'dialog', 'aria-label': title },
        h('h2', {}, title),
        body,
        h(
          'div.acts',
          {},
          acts.map(([t, a], i) =>
            h(
              i ? 'button' : 'button.drive',
              {
                onclick: (e) => {
                  if (a === 'save') return this.saved(e.currentTarget);
                  this.panel.hidden = true;
                  this.cb.action(a);
                },
              },
              t,
            ),
          ),
        ),
      ),
    );
    this.panel.hidden = false;
    this.panel.querySelector('button')?.focus();
  }
  row(k, v) {
    return h('p.kv', {}, h('span', {}, k), h('b', {}, v));
  }
  /** what the rake does after its last stop */
  after(t, sim, net) {
    if (t.trip.y || (isEmpty(t.trip) && !t.trip.nx)) return [this.row('This rake', 'goes to the sidings')];
    const next = nextService(sim, t);
    if (isEmpty(next)) return [this.row('This rake', `goes empty to ${net.stations[next.to].n}`)];
    return next ? [this.row('This rake next forms', `${hm(next.s[0][1])} to ${net.stations[next.to]?.n || next.to}`)] : [];
  }
  report(p, net) {
    const r = p.report();
    this.dialog(
      `${net.stations[p.next.c].n}: end of the run`,
      [
        h('p.pts', {}, String(r.pts), h('small', {}, ' / 100')),
        this.row('Arrived', r.late < 1 ? 'on time' : `${Math.round(r.late)} min late`),
        this.row('Stops made', `${r.stops}, missed ${r.missed}`),
        this.row('Average stopping error', `${r.acc.toFixed(1)} m`),
        this.row('Signals passed at danger', String(r.spad)),
        this.row('Automatic brake applications', String(r.aws)),
        this.row('Time over the limit', `${Math.round(r.over)} s`),
        this.row('Passenger comfort', `${r.comfort}%`),
        this.row('Distance', `${r.km.toFixed(1)} km`),
        ...this.after(p.t, p.sim, net),
      ],
      [...onwards(p.t.trip, net), ['Drive another', 'menu'], ['Again', 'restart']],
    );
  }
  crash(c, p) {
    this.dialog(
      c.severity[0].toUpperCase() + c.severity.slice(1),
      [
        h('p', {}, `${c.what}.`),
        this.row('Closing speed', `${c.closing.toFixed(0)} km/h`),
        this.row('Energy absorbed', `${c.energy.toFixed(1)} MJ`),
        this.row('Structure crushed', `${c.crush.toFixed(1)} m`),
        this.row('Average deceleration', `${c.g.toFixed(1)} g`),
        this.row('Signals passed at danger', String(p.score.spad)),
      ],
      [
        ['Try again', 'restart'],
        ['Leave', 'menu'],
      ],
    );
  }
}
