// Lines, geometry sampling, signals, speed limits, train paths
import { curveLimit } from './physics.js';
import { fouls } from './junctions.js';
import { nodesOf } from './nodes.js';
import { lendTrack } from './lent.js';
import { nameYards, twinLine, yardData } from './yardRoads.js';
export const HALF12 = 140,
  HALF15 = 168;
const BIG = new Set(
  'CSMT PR KHPI BY DR CLA GC BND MLND TNA DI KYN VLDI ULNR ABH BUD VGI SHLU NRL BVS KJT CCG MMCT DDR BA ADH BVI DIC MIRA BYR NIG BSR NSP VR GMN KILE MDD'.split(' '),
);
/** half the length of an ordinary platform at a station */
export const platHalf = (c) => (BIG.has(c) ? HALF15 : HALF12);
/** metres of platform behind and ahead of the place where a train of this line stops, as measured on the map */
export const platEnds = (c, line) => line?.ends[c] ?? [platHalf(c), platHalf(c)];
// km/h on the Harbour lines; beyond Tilak Nagar it was raised in June 2024
const HARBOUR_SPEED = 80;
const HARBOUR_FAST = 95;
const USED = 335; // metres beyond the stopping place up to which platforms are used by trains; only those drawn from end to end as on the map are longer
const GHAT_BLOCK = 950; // metres between signals on the lines to Pune
const LEAD = 130; // metres of a platform loop kept beyond each end of its platform; the turnouts do the rest
/** a platform track of its own, as seen by trains running in direction dir */
export function loopData(loop, dir) {
  const [back, front] = loop.ends || [platHalf(loop.code), platHalf(loop.code)];
  const last = loop.n - 1;
  const [before, after] = loop.lead || [LEAD, LEAD];
  const from = loop.bay < 0 ? 0 : Math.max(0, Math.floor((loop.s - back - before) / 20));
  const to = loop.bay > 0 ? last : Math.min(last, Math.ceil((loop.s + front + after) / 20));
  const n = to - from + 1;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const k = dir > 0 ? from + i : to - i;
    pts.push(...loop.pts.slice(k * 3, k * 3 + 3));
  }
  const s = loop.s - from * 20;
  const [lead, rest] = dir > 0 ? [from, last - to] : [last - to, from];
  const place = (i) => (dir > 0 ? from + i : to - i);
  const run = (start, step, count) => Array.from({ length: count + 1 }, (_, i) => place(start + i * step)).flatMap((k) => loop.pts.slice(k * 3, k * 3 + 3));
  return {
    before: run(0, -1, lead),
    after: run(n - 1, 1, rest),
    sys: loop.sys,
    dir,
    n,
    pts,
    fl: '0'.repeat(n),
    st: { [loop.code]: dir > 0 ? s : (n - 1) * 20 - s },
    pf: [loop.code],
    ends: { [loop.code]: dir > 0 ? [back, front] : [front, back] },
    long: !!loop.lead,
    loop: true,
    bay: loop.bay * dir,
    no: loop.no,
  };
}
/** the rail beyond the end of a line, up to where it runs into another one: points 20 m apart, going away from the line */
class Beyond {
  constructor(points) {
    this.p = points.map((v) => v / 100);
    this.n = points.length / 3;
    const at = (i) => Math.max(0, Math.min(this.n - 1, i)) * 3;
    this.t = Array.from({ length: this.n }, (_, i) => {
      const [dx, dy] = [0, 1].map((k) => this.p[at(i + 1) + k] - this.p[at(i - 1) + k]);
      const m = Math.hypot(dx, dy) || 1;
      return [dx / m, dy / m];
    });
  }
  /** place `d` metres out; `way` is -1 where the line runs towards its own end (the rail before its beginning) */
  at(d, way, o) {
    const f = Math.min(this.n - 1.0001, d / 20);
    const i = f | 0;
    const t = f - i;
    const [a, b] = [this.t[i], this.t[i + 1]];
    const [h00, h10, h01, h11] = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, 3 * t * t - 2 * t ** 3, t ** 3 - t * t];
    const [x, y] = [0, 1].map((k) => h00 * this.p[i * 3 + k] + 20 * h10 * a[k] + h01 * this.p[i * 3 + 3 + k] + 20 * h11 * b[k]);
    const [tx, ty] = [0, 1].map((k) => a[k] + (b[k] - a[k]) * t);
    const m = Math.hypot(tx, ty) || 1;
    const more = Math.max(0, d - (this.n - 1) * 20);
    o.x = x + (tx / m) * more;
    o.y = y + (ty / m) * more;
    o.z = this.p[i * 3 + 2] + (this.p[i * 3 + 5] - this.p[i * 3 + 2]) * t;
    o.tx = (way * tx) / m;
    o.ty = (way * ty) / m;
    return o;
  }
}
const beyond = (points) => (points?.length > 3 ? new Beyond(points) : null);
const TERMINUS = 1500; // metres of track beyond a station at which a line is taken to end there
const STRAIGHT = 25; // km/h faster over points set straight than over points set to turn off
export class Line {
  constructor(id, d) {
    this.id = id;
    this.loop = !!d.loop;
    this.yard = !!d.yard; // a siding without a platform
    this.out = !!d.out; // of a siding: trains leave for service this way
    this.bay = d.bay || 0; // which end stops at a buffer: -1 behind a train running this way, 1 ahead of it
    this.no = d.no;
    this.sys = d.sys;
    this.dir = d.dir;
    this.n = d.n;
    this.len = (d.n - 1) * 20;
    this.st = d.st;
    this.edge = d.edge || {}; // a place that is no station here, only where trains come onto the map or leave it
    this.ends = d.ends || {}; // how far each platform reaches behind and ahead of the stopping place, where the map shows it
    this.from = d.from; // the line it branches off at its beginning, and the one it runs into at its end
    this.into = d.into;
    this.change = d.change; // where trains change between the two, when they share rails for a while
    this.posts = d.posts || []; // signals that no station accounts for
    this.long = !!d.long; // a platform loop that can be entered and left at more than one place
    this.pf = new Set(d.pf || []);
    this.before = beyond(d.before);
    this.after = beyond(d.after);
    this.fl = d.fl;
    const p = (this.p = new Float32Array(d.n * 3));
    for (let i = 0; i < d.n * 3; i++) p[i] = d.pts[i] / 100;
    this.tx = new Float32Array(d.n);
    this.ty = new Float32Array(d.n);
    this.k = new Float32Array(d.n);
    this.gr = new Float32Array(d.n);
    for (let i = 0; i < d.n; i++) {
      const a = Math.max(0, i - 1),
        b = Math.min(d.n - 1, i + 1),
        dx = p[b * 3] - p[a * 3],
        dy = p[b * 3 + 1] - p[a * 3 + 1],
        m = Math.hypot(dx, dy) || 1;
      this.tx[i] = dx / m;
      this.ty[i] = dy / m;
      const e = Math.max(0, i - 5),
        f = Math.min(d.n - 1, i + 5);
      this.gr[i] = (p[f * 3 + 2] - p[e * 3 + 2]) / ((f - e) * 20);
    }
    for (let i = 0; i < d.n; i++) {
      const a = Math.max(0, i - 3),
        b = Math.min(d.n - 1, i + 3);
      const s = this.tx[a] * this.ty[b] - this.ty[a] * this.tx[b];
      this.k[i] = Math.asin(Math.max(-1, Math.min(1, s))) / ((b - a) * 20);
    }
    // superelevation (roll, radians, positive = leaning left into a left-hand curve), ramped over about 100 m
    this.cant = new Float32Array(d.n);
    for (let i = 0; i < d.n; i++) {
      let m = 0,
        q = 0;
      for (let j = Math.max(0, i - 3); j <= Math.min(d.n - 1, i + 3); j++) {
        m += this.k[j];
        q++;
      }
      m /= q;
      const v = Math.min(22, Math.max(6, curveLimit(1 / Math.max(1e-6, Math.abs(m))) / 3.6));
      this.cant[i] = Math.max(-0.085, Math.min(0.085, ((m * v * v) / 9.81) * 0.6));
    }
    this.stations = Object.entries(this.st).sort((a, b) => a[1] - b[1]);
    this.buildLimits();
    this.buildSignals();
  }
  /** position: x east, y north, z up, tangent */
  at(s, o = {}) {
    if (s > this.len && this.after) return this.after.at(s - this.len, 1, o);
    if (s < 0 && this.before) return this.before.at(-s, -1, o);
    const f = Math.max(0, Math.min(this.n - 1.0001, s / 20)),
      i = f | 0,
      t = f - i,
      p = this.p,
      a = i * 3,
      h = 20;
    const t2 = t * t,
      t3 = t2 * t,
      h00 = 2 * t3 - 3 * t2 + 1,
      h10 = t3 - 2 * t2 + t,
      h01 = 3 * t2 - 2 * t3,
      h11 = t3 - t2;
    o.x = h00 * p[a] + h10 * h * this.tx[i] + h01 * p[a + 3] + h11 * h * this.tx[i + 1];
    o.y = h00 * p[a + 1] + h10 * h * this.ty[i] + h01 * p[a + 4] + h11 * h * this.ty[i + 1];
    o.z = p[a + 2] + (p[a + 5] - p[a + 2]) * t;
    const tx = this.tx[i] + (this.tx[i + 1] - this.tx[i]) * t,
      ty = this.ty[i] + (this.ty[i + 1] - this.ty[i]) * t,
      m = Math.hypot(tx, ty) || 1;
    o.tx = tx / m;
    o.ty = ty / m;
    if (s > this.len) {
      o.x += o.tx * (s - this.len);
      o.y += o.ty * (s - this.len);
    } else if (s < 0) {
      o.x += o.tx * s;
      o.y += o.ty * s;
    }
    return o;
  }
  grade(s) {
    return this.gr[Math.max(0, Math.min(this.n - 1, Math.round(s / 20)))];
  }
  curv(s) {
    return this.k[Math.max(0, Math.min(this.n - 1, Math.round(s / 20)))];
  }
  roll(s) {
    const f = Math.max(0, Math.min(this.n - 1.001, s / 20)),
      i = f | 0;
    return this.cant[i] + (this.cant[i + 1] - this.cant[i]) * (f - i);
  }
  flag(s) {
    return +this.fl[Math.max(0, Math.min(this.n - 1, Math.round(s / 20)))];
  }
  /** the place on the line nearest to x, y, and how far off the rails that is */
  project(x, y, hint) {
    let b = 1e18,
      bi = 0,
      lo = 0,
      hi = this.n - 1;
    if (hint !== undefined) {
      lo = Math.max(0, ((hint / 20) | 0) - 60);
      hi = Math.min(this.n - 1, lo + 120);
    }
    const st = hint === undefined ? 5 : 1;
    const p = this.p;
    const scan = (l, h, q) => {
      for (let i = l; i <= h; i += q) {
        const d = (p[i * 3] - x) ** 2 + (p[i * 3 + 1] - y) ** 2;
        if (d < b) {
          b = d;
          bi = i;
        }
      }
    };
    scan(lo, hi, st);
    if (st > 1) scan(Math.max(0, bi - 6), Math.min(this.n - 1, bi + 6), 1);
    const [dx, dy] = [x - p[bi * 3], y - p[bi * 3 + 1]];
    const along = bi * 20 + dx * this.tx[bi] + dy * this.ty[bi];
    const s = Math.max(0, Math.min(this.len, along));
    return { s, d: Math.hypot(dx * this.ty[bi] - dy * this.tx[bi], along - s) };
  }
  buildLimits() {
    if (this.loop) {
      this.vlim = new Float32Array([30]);
      this.vseg = 1e6;
      return;
    }
    const base = this.sys === 'HB' ? HARBOUR_SPEED : /[DU][56]$/.test(this.id) ? 110 : /F$/.test(this.id) ? 100 : 80;
    const seg = 200,
      N = Math.ceil(this.len / seg) + 1;
    const v = new Float32Array(N).fill(base);
    const term = this.st.CSMT ?? this.st.CCG;
    for (let j = 0; j < N; j++) {
      const ks = [];
      for (let s = j * seg; s < (j + 1) * seg; s += 20) ks.push(Math.abs(this.curv(s)));
      ks.sort((a, b) => b - a);
      const R = 1 / Math.max(1e-6, ks[3] || 1e-6);
      const dk = this.kKyn;
      v[j] = Math.min(v[j], Math.max(30, Math.floor(curveLimit(R) / 5) * 5));
      const s = (j + 0.5) * seg;
      if (term !== undefined) {
        const d = Math.abs(s - term);
        if (d < 450) v[j] = Math.min(v[j], 30);
        else if (d < 1400) v[j] = Math.min(v[j], 50);
      }
      if (this.st.TKNG !== undefined && this.dir * (s - this.st.TKNG) > 0) v[j] = Math.min(v[j] === HARBOUR_SPEED ? HARBOUR_FAST : v[j], HARBOUR_FAST);
      if (this.sys === 'CR' && this.st.KYN !== undefined && this.dir * (s - this.st.KYN) > 600) v[j] = Math.min(this.dir * 0 + v[j] === 80 ? 95 : v[j], 100);
    }
    if (this.sys === 'CR' && this.st.KJT !== undefined) for (let j = 0; j < N; j++) if (this.dir * (j * seg - this.st.KJT) > 300) v[j] = Math.min(v[j], 60); // Khopoli branch
    const nodes = nodesOf(this.sys);
    for (const [c, s] of Object.entries(this.st))
      if (nodes[c] && !/[56]$/.test(this.id)) {
        // straight over the points either side of a big station; whoever turns off there is held to 30 by its own path
        const { throat } = nodes[c];
        const ends = Math.min(s, this.len - s) < TERMINUS;
        const slow = ends ? Math.max(throat, 30) : throat + STRAIGHT;
        for (let j = 0; j < N; j++) {
          const d = Math.abs((j + 0.5) * seg - s);
          if (d > 150 && d < (throat <= 30 ? 620 : 420)) v[j] = Math.min(v[j], slow + (d > 420 ? 15 : 0));
        }
      }
    for (let j = 1; j < N - 1; j++) if (v[j] > v[j - 1] && v[j] > v[j + 1]) v[j] = Math.max(v[j - 1], v[j + 1]); // no 200 m islands of high speed
    this.vlim = v;
    this.vseg = seg;
  }
  limit(s) {
    return this.vlim[Math.max(0, Math.min(this.vlim.length - 1, (s / this.vseg) | 0))];
  }
  /** signals are never put up inside a tunnel: the driver must see them from far off, so they stand short of its mouth */
  beforeTunnel(s) {
    const dark = (x) => [-60, -30, 0, 30, 60].some((d) => this.flag(x + d) === 2);
    let at = s;
    while (at > 60 && dark(at)) at -= 20;
    return at;
  }
  buildSignals() {
    const S = [];
    const sts = [...this.stations];
    const add = (at, kind, name) => {
      const s = this.beforeTunnel(at);
      if (s !== at && S.some((g) => Math.abs(g.s - s) < 250)) return;
      if (s > 30 && s < this.len - 5) S.push({ s, kind, name, asp: 3, fail: false });
    };
    const spacing = (s) => {
      if (this.sys === 'HB') return this.st.TNA !== undefined ? 1000 : this.st.VSH !== undefined && this.dir * (s - this.st.VSH) > 300 ? 900 : 620;
      const kj = this.st.KJT,
        ky = this.st.KYN,
        bv = this.st.BVI;
      if (this.edge.LNL !== undefined) return GHAT_BLOCK;
      if (kj !== undefined && this.dir * (s - kj) > 300) return 2600;
      if (ky !== undefined && this.dir * (s - ky) > 300) return 1000;
      if (bv !== undefined && this.dir * (s - bv) > 300) return 800;
      return 560;
    };
    if (this.loop) {
      const used = !this.yard || this.out;
      if (this.bay <= 0 && used) add(sts[0][1] + platEnds(sts[0][0], this)[1] + 14, 'S', sts[0][0]);
      sts.length = 0;
    }
    for (let i = 0; i < sts.length; i++) {
      const [c, s] = sts[i],
        [back, front] = platEnds(c, this);
      const prevEnd = i ? sts[i - 1][1] + platEnds(sts[i - 1][0], this)[1] + 14 : 0;
      const home = s - back - 190;
      const gap = home - prevEnd;
      if (i || home > 60) {
        if (gap > 260) {
          const n = Math.max(0, Math.round(gap / spacing(s)) - 1);
          for (let k = 1; k <= n; k++) add(prevEnd + (gap * k) / (n + 1), 'A');
          add(home, 'H', c);
        } else if (gap > 60) add(home, 'H', c);
      }
      add(s + front + 14, 'S', c);
    }
    for (const s of this.posts) add(s, 'A');
    S.sort((a, b) => a.s - b.s);
    let num = 0;
    const pre = this.id[2] === 'D' ? 1 : 2;
    S.forEach((g, i) => {
      g.i = i;
      g.no = (this.id[2] === 'D' ? 'S' : 'N') + '-' + (100 * pre + ++num);
    });
    this.sig = S;
    this.occ = new Uint8Array(S.length + 1);
    this.hold = new Uint8Array(S.length + 1);
  }
  block(s) {
    const S = this.sig;
    let a = 0,
      b = S.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (S[m].s <= s) a = m + 1;
      else b = m;
    }
    return a;
  } // 0 = before first signal; k = beyond signal k-1
}
const tmpA = {},
  tmpB = {};
/** metres of points needed to move this far sideways */
const turnouts = (aside) => Math.max(90, Math.min(480, 13 * aside + 30));
/** A train's route: consecutive pieces of real lines, with turnout blends between them */
export class Path {
  constructor(net, legs, stopCodes, endCode, startCode) {
    this.pc = [];
    this.net = net;
    const start = startCode || stopCodes[0];
    const L = net.lines;
    const use = legs.filter((l) => l[0]);
    let p = 0;
    for (let i = 0; i < use.length; i++) {
      const line = L[use[i][0]];
      const a = this.pc[i - 1];
      const [s0, bl] = a ? this.join(a, line, use[i]) : [this.sFor(line, start) - 400, 0];
      const s1 = use[i + 1] ? this.leaveAt(line, L[use[i + 1][0]], use[i + 1], s0 + bl) : Math.min(line.len, this.sFor(line, endCode) + 900);
      this.pc.push({ line, s0, s1, p0: p, bl });
      p += s1 - s0;
    }
    this.len = p;
    this.start = 400;
    const lim = (this.lim = []);
    let last = -1;
    for (const c of this.pc) {
      const clear = c.s0 + c.bl + 20; // where the points are behind
      const at = [];
      for (let s = c.s0; s < c.s1; s += 100) at.push(s);
      if (c.bl && clear < c.s1) at.push(clear);
      for (const s of at.sort((a, b) => a - b)) {
        let v = c.line.limit(s);
        if (c.bl && s < clear) v = Math.min(v, 30);
        if (v !== last) {
          lim.push({ p: c.p0 + s - c.s0, v: v / 3.6, sw: c.bl && s < clear });
          last = v;
        }
      }
    }
    this.sig = [];
    for (const c of this.pc)
      for (const g of c.line.sig) if (g.s > c.s0 + (c.bl ? c.bl * 0.6 : -1) && g.s <= c.s1 + 0.01) this.sig.push({ p: c.p0 + g.s - c.s0, g, line: c.line, j: null });
    this.jn = [];
    const shunts = this.pc.some((c) => c.line.yard);
    for (let i = 1; i < this.pc.length; i++) {
      const c = this.pc[i],
        a = this.pc[i - 1];
      const sg = this.sig.filter((x) => x.p < c.p0 - 5 && x.line === a.line).at(-1);
      const j = net.junction(a.line, a.s1, c.line, c.s0, c.bl);
      if (c.p0 < this.len) j.used = true; // some routes are written down further than their train goes
      const o = { j, p: c.p0, end: c.p0 + c.bl + 25, sig: sg, line0: () => a.line };
      if (sg) sg.j = o;
      else if (shunts && i > 1) this.lead(this.jn.at(-1), o, a);
      this.jn.push(o);
    }
  }
  /** between a siding and its platform there may be no signal before the second points: then the one before the first keeps the train until both are set */
  lead(first, o, between) {
    if (!first.sig) return;
    const { j } = first.sig;
    j.also = [...(j.also || []), o];
    Object.assign(o, { sig: first.sig, from: between.s0 });
  }
  /** where on `line` the switch for the next leg lies. A leg is [line, station, after]: change before that station, or after it if `after` is set */
  leaveAt(line, next, [, code, after], from) {
    const sc = this.sFor(line, code);
    const [back, front] = platEnds(code, line);
    const drawn = this.net.drawnEnds(code, line, next);
    const clear = Math.max(front, drawn[1]) + 20;
    let s1;
    if (line.into === next.id) return Math.max(line.change ?? line.len - 1, from + 1);
    if (next.from === line.id) {
      const p = next.at(next.change ?? 0, tmpA);
      return Math.max(line.project(p.x, p.y).s, from + 1);
    }
    if (next.loop && !line.loop) {
      const p = next.at(next.long ? this.entry(line, next, code) : 4, tmpA);
      s1 = line.project(p.x, p.y).s;
    } else if (line.long) s1 = this.exit(line, next, sc + clear);
    else if (line.loop) s1 = Math.max(sc + clear, line.len - 40);
    else if (after) s1 = sc + clear;
    else {
      const prev = line.stations.filter((x) => x[1] < sc - 50).at(-1);
      const gap = prev ? sc - prev[1] : 2000;
      s1 = sc - Math.max(back + 160, Math.min(560, gap * 0.42));
      if (drawn[1]) s1 = Math.min(s1, sc - Math.max(back, drawn[0]) - this.across(line, next, s1) - 20);
    }
    return Math.max(s1, from + 1);
  }
  /** metres of points from one line to another at a place */
  across(line, next, s) {
    const p = line.at(s, tmpA);
    return turnouts(next.project(p.x, p.y).d);
  }
  /** the last place where a train off `line` can still reach a long platform loop before its platform */
  entry(line, loop, code) {
    const door = loop.st[code] - Math.max(platEnds(code, loop)[0], this.net.drawnEnds(code, line, loop)[0]) - 8;
    let at = 4;
    for (let s = 4; s < door - 60; s += 20) {
      const p = loop.at(s, tmpA);
      if (turnouts(line.project(p.x, p.y).d) <= door - s) at = s;
    }
    return at;
  }
  /** the place to leave a long platform loop that gets a train onto `next` soonest */
  exit(loop, next, from) {
    let best = [Infinity, from];
    for (let s = from; s < Math.max(from + 1, loop.len - 40); s += 20) {
      const p = loop.at(s, tmpA);
      const done = s + turnouts(next.project(p.x, p.y).d);
      if (done < best[0] - 1) best = [done, s];
    }
    return best[1];
  }
  /** where the next line is joined, and how long the turnouts are */
  join(a, line, [, code]) {
    a.line.at(a.s1, tmpA);
    const s0 = line.project(tmpA.x, tmpA.y).s;
    const q = line.at(s0, tmpB);
    const long = turnouts(Math.hypot(q.x - tmpA.x, q.y - tmpA.y));
    return [s0, line.loop ? Math.min(long, Math.max(60, line.st[code] - platEnds(code, line)[0] - 8 - s0)) : long];
  }
  sFor(line, c) {
    const at = line.st[c] ?? line.edge[c];
    if (at !== undefined) return at;
    const s = this.net.stations[c];
    return line.project(s.x, s.y).s;
  }
  pOf(code) {
    for (const c of [...this.pc].reverse()) {
      const s = c.line.st[code] ?? c.line.edge[code];
      if (s !== undefined && s >= c.s0 - 1 && s <= c.s1 + 1) return c.p0 + s - c.s0;
    }
    const s = this.net.stations[code];
    let b = null;
    for (const c of this.pc) {
      const q = c.line.project(s.x, s.y);
      if (q.s >= c.s0 - 1 && q.s <= c.s1 + 1 && (!b || q.d < b.d)) b = { d: q.d, p: c.p0 + q.s - c.s0 };
    }
    return b ? b.p : null;
  }
  piece(p) {
    const c = this.pc;
    let i = c.length - 1;
    while (i > 0 && c[i].p0 > p) i--;
    return c[i];
  }
  at(p, o = {}) {
    const c = this.piece(p),
      s = c.s0 + p - c.p0;
    c.line.at(s, o);
    o.roll = c.line.roll(s);
    const d = p - c.p0;
    if (c.bl && d < c.bl) {
      const a = this.pc[this.pc.indexOf(c) - 1];
      const q = a.line.at(a.s1 + d, tmpB);
      const u = d / c.bl,
        w = u * u * (3 - 2 * u);
      o.x = q.x + (o.x - q.x) * w;
      o.y = q.y + (o.y - q.y) * w;
      o.z = q.z + (o.z - q.z) * w;
      const roll = a.line.roll(a.s1 + d);
      o.roll = roll + (o.roll - roll) * w;
    }
    o.line = c.line;
    o.s = s;
    return o;
  }
  grade(p) {
    const c = this.piece(p);
    return c.line.grade(c.s0 + p - c.p0);
  }
  curv(p) {
    const c = this.piece(p);
    const d = p - c.p0;
    return c.bl && d < c.bl ? 1 / 300 : c.line.curv(c.s0 + p - c.p0);
  }
  flag(p) {
    const c = this.piece(p);
    return c.line.flag(c.s0 + p - c.p0);
  }
}
export class Network {
  constructor(d) {
    this.stations = d.stations;
    this.plats = d.plats;
    this.order = d.order;
    this.routes = d.routes;
    this.lines = {};
    for (const [k, l] of Object.entries(d.lines)) this.lines[k] = new Line(k, l);
    this.pf = d.pf || {};
    this.addLoops((d.loops || []).filter((l) => l.own));
    this.lent = [];
    if (this.lines.C_UF?.st.KYN) lendTrack(this, { code: 'KYN', no: '5', on: 'C_UF' });
    this.addYards(d.roads || [], d.yards || []);
    this.jns = new Map();
    this.shared = new Map();
    this.single = { holder: 0, trains: new Set() };
  }
  /** both ways of looking at one platform loop */
  addLoops(loops) {
    for (const l of loops) this.addTwins((dir) => new Line(twinLine(l, dir), loopData(l, dir)));
  }
  /** the sidings that trains run out of and into */
  addYards(roads, yards) {
    this.sidings = roads;
    for (const r of roads) this.addTwins((dir) => Object.assign(new Line(twinLine(r, dir), yardData(r, dir)), { siding: r.id }));
    nameYards(this.stations, yards);
  }
  addTwins(make) {
    const [d, u] = [make(1), make(-1)];
    Object.assign(d, { twin: u });
    Object.assign(u, { twin: d });
    this.lines[d.id] = d;
    this.lines[u.id] = u;
  }
  /** every line that runs on the same rails as this one at a station: a loop seen the other way, or the other direction of a single track */
  roads(line, code) {
    const key = `${line.id} ${code}`;
    if (!this.shared.has(key)) this.shared.set(key, this.findRoads(line, code));
    return this.shared.get(key);
  }
  findRoads(line, code) {
    if (line.over) return this.roads(line.over, code);
    if (line.loop) return line.twin ? [line, line.twin] : [line];
    const lent = this.lent.filter((l) => l.over === line && l.st[code] !== undefined);
    if (line.st[code] === undefined) return [line];
    const p = line.at(line.st[code], {});
    const same = (l) => {
      const q = l.at(l.project(p.x, p.y).s, {});
      return Math.hypot(q.x - p.x, q.y - p.y) < 1;
    };
    return [line, ...Object.values(this.lines).filter((l) => l !== line && !l.loop && l.sys === line.sys && l.pf.has(code) && same(l)), ...lent];
  }
  /**
   * How far the platforms beside two lines reach behind and ahead of the stopping place where they are drawn longer than trains use them (Kalyan): nobody may change tracks there.
   * @returns {[number, number]} metres, [0, 0] at all other stations
   */
  drawnEnds(code, ...lines) {
    const ids = new Set(lines.flatMap((l) => [l, l.twin, l.over]).filter(Boolean).map((l) => l.id)); // prettier-ignore
    const long = this.plats.filter((p) => p[0] === code && p.length > 7 && Math.max(p[7], p[8]) > USED);
    if (!long.length) return [0, 0];
    const [towards, away] = [7, 8].map((k) => Math.max(0, ...long.filter((p) => ids.has(p[1]) || ids.has(p[2])).map((p) => p[k])));
    return lines[0].dir > 0 ? [towards, away] : [away, towards];
  }
  /** platform number of a line at a station, as painted on the boards */
  platform(line, code) {
    return line.no || this.pf[code]?.[line.id] || '';
  }
  junction(A, sA, B, sB, bl) {
    const key = `${A.id}>${B.id}@${Math.round(sA / 50)}`;
    let j = this.jns.get(key);
    if (j) return j;
    j = { key, foul: fouls(this, { A, sA, B, sB, bl }), owner: null, want: null, since: 0, A, sA, B, sB, bl };
    this.jns.set(key, j);
    return j;
  }
}
