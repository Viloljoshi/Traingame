// The front of a cab car: a skin whose every level slice is a rounded curve from side to side and whose side view leans back by the rake's slope.
import { DOOR_W, EAVE, TIP, crown, doorSpots, halfWidth, roofLine } from './layout.js';
import { KIND, pen, vec } from './shape.js';

const LOW = 0.42; // foot of the front apron
const SILL = 0.8; // foot of the side wall
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

/** quarter of a rounded rectangle, from the middle of the front (c 0, e 1) to the side (c 1, e 0), in even steps of length */
function quarter(n) {
  const k = 2 / n;
  const N = 1500;
  const raw = range(0, Math.PI / 2, N).map((a) => [Math.sin(a) ** k, Math.max(0, Math.cos(a)) ** k]);
  const run = [0];
  for (let i = 1; i <= N; i++) run.push(run[i - 1] + Math.hypot((raw[i][0] - raw[i - 1][0]) * 1.55, (raw[i][1] - raw[i - 1][1]) * 1.4));
  let i = 0;
  return range(0, run[N], 240).map((d) => {
    while (i < N - 1 && run[i + 1] < d) i++;
    const t = clamp((d - run[i]) / (run[i + 1] - run[i]));
    return [mix(raw[i][0], raw[i + 1][0], t), mix(raw[i][1], raw[i + 1][1], t)];
  });
}
const look = (table, t) => {
  const q = clamp(t) * (table.length - 1);
  const i = Math.min(Math.floor(q), table.length - 2);
  return table[i].map((a, k) => mix(a, table[i + 1][k], q - i));
};

export class Nose {
  /** @param {import('../../sim/rakes.js').Rake} rake */
  constructor(rake, design) {
    this.rake = rake;
    this.d = design.nose;
    this.tipX = rake.carL / 2 - TIP;
    const room = this.tipX - (doorSpots(rake).at(-1) + DOOR_W / 2 + 0.22);
    this.len = Math.min(this.d.len, room);
    this.x0 = this.tipX - this.len;
    this.plan = quarter(this.d.n);
    this.section();
    const s = this.d.screen;
    /** the windscreen as a hole in (u, v), see at() */
    this.hole = { u0: -1, u1: 1, v0: 1, v1: 2, ru: s.r / s.zb, rv: s.r / (s.yt - s.yb) };
  }
  /** the outline of the car, from the foot of the apron up the side and over to the middle of the roof, by length along it */
  section() {
    const pts = [...range(LOW, EAVE, 40).map((y) => [y, halfWidth(this.rake, Math.max(y, SILL)) - 0.12 * Math.max(0, SILL - y)]), ...roofLine(this.rake, 24).slice(1)];
    const run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.top = run.at(-1);
    this.outline = range(0, this.top, 300).map((d) => {
      const i = Math.max(
        1,
        run.findIndex((r) => r >= d - 1e-9),
      );
      return pts[i].map((b, k) => mix(pts[i - 1][k], b, clamp((d - run[i - 1]) / (run[i] - run[i - 1]))));
    });
  }
  /** length along the outline at a height below the eave */
  sigma(y) {
    let [a, b] = [0, this.top];
    for (let i = 0; i < 26; i++) {
      const m = (a + b) / 2;
      if (look(this.outline, m / this.top)[0] < y) a = m;
      else b = m;
    }
    return a;
  }
  /** how far the middle of the front stands forward at a height */
  reach(y) {
    const { tip, bow, slope, under } = this.d;
    if (y < tip) return this.len - under * (tip - y) ** 1.6;
    const lean = (h) => (slope * h ** bow) / 1.95 ** (bow - 1);
    const eave = Math.max(0.3, this.len - lean(Math.min(y, EAVE) - tip));
    if (y <= EAVE) return eave;
    const f = (y - EAVE) / (crown(this.rake) - EAVE);
    return Math.max(0.12, eave * (1 - 0.62 * f ** 2.2) - slope * (y - EAVE));
  }
  /** point of the skin: t 0 in the middle of the front to 1 at the side wall, `sg` metres up the outline */
  raw(t, sg) {
    const [y, h] = look(this.outline, sg / this.top);
    const [c, e] = look(this.plan, Math.abs(t));
    return [this.x0 + this.reach(y) * e * (1 - this.d.vee * c), y, Math.sign(t || 1) * h * c];
  }
  /** `{p, n, tag}` of the skin; the tag is the distance across the surface from the middle */
  skin(t, sg) {
    const e = 0.006;
    const up = vec.sub(this.raw(t, Math.min(sg + e, this.top)), this.raw(t, Math.max(sg - e, 0)));
    const side = vec.sub(this.raw(Math.min(1, t + e), sg), this.raw(Math.max(-1, t - e), sg));
    // at the ridge the two halves meet and the slice has no width: the surface looks straight up there
    const n = Math.hypot(...side) < 1e-5 || sg > this.top - 1e-4 ? [0.05, 0.9987, 0] : vec.unit(vec.cross(up, side));
    return { p: this.raw(t, sg), n, tag: [this.across(t, sg), 0] };
  }
  across(t, sg) {
    const N = 20;
    let s = 0;
    let a = this.raw(0, sg);
    for (let i = 1; i <= N; i++) {
      const b = this.raw((Math.abs(t) * i) / N, sg);
      s += Math.hypot(b[0] - a[0], b[2] - a[2]);
      a = b;
    }
    return Math.sign(t) * s;
  }
  /** t at which the skin is z metres from the middle line, at a height */
  tAt(z, y) {
    const h = look(this.outline, this.sigma(y) / this.top)[1];
    let i = this.plan.findIndex(([c]) => c * h >= z);
    if (i < 1) i = i === 0 ? 1 : this.plan.length - 1;
    const [a, b] = [this.plan[i - 1][0] * h, this.plan[i][0] * h];
    return (i - 1 + clamp((z - a) / (b - a || 1))) / (this.plan.length - 1);
  }
  /**
   * The skin by (u, v), in which the windscreen is the square -1..1 by 1..2: u beyond 1 runs on to the side wall at 2,
   * v from 0 at the foot to 3 at the ridge of the roof.
   */
  at(u, v) {
    const { yb, yt, zb, zt, kb, kt } = this.d.screen;
    const w = Math.abs(u);
    const f = clamp(v - 1);
    this.edges ??= range(0, 1, 12).map((q) => [this.tAt(mix(zb, zt, q), mix(yb, yt, q))]);
    const ts = look(this.edges, f)[0];
    const t = w <= 1 ? w * ts : mix(ts, 1, w - 1);
    const q = Math.min(w, 1.6) ** 2;
    const foot = mix(LOW + 0.04, SILL, clamp((t - 0.25) / 0.75) ** 1.5);
    const rows = [this.sigma(foot), this.sigma(yb + kb * q), this.sigma(Math.min(yt - kt * q, EAVE - 0.02)), this.top];
    const i = Math.min(2, Math.floor(v));
    return this.skin(Math.sign(u || 1) * t, mix(rows[i], rows[i + 1], v - i));
  }
  /** `{p, n, tag}` at z metres from the middle line and a height */
  place(z, y) {
    return this.skin(Math.sign(z || 1) * this.tAt(Math.abs(z), y), this.sigma(y));
  }
  /** the same for a distance measured across the surface, as the front is painted */
  painted(s, y) {
    const sg = this.sigma(y);
    let [a, b] = [0, 1];
    for (let i = 0; i < 22; i++) {
      const m = (a + b) / 2;
      if (this.across(m, sg) < Math.abs(s)) a = m;
      else b = m;
    }
    return this.skin(Math.sign(s || 1) * a, sg);
  }
  /** distance across the surface at which the skin is `d` metres ahead of the straight part of the car, at a height */
  sideways(d, y) {
    const sg = this.sigma(y);
    let [a, b] = [0, 1];
    for (let i = 0; i < 22; i++) {
      const m = (a + b) / 2;
      if (this.raw(m, sg)[0] - this.x0 > d) a = m;
      else b = m;
    }
    return this.across(a, sg) - Math.min(0, d);
  }
  /** corners of the windscreen half as [across, height], for the painter */
  screenEdge(n = 14) {
    const side = [...range(0, 1, n).map((u) => [u, 1]), ...range(1, 2, n).map((v) => [1, v]), ...range(1, 0, n).map((u) => [u, 2])];
    return side.map(([u, v]) => {
      const q = this.at(u, v);
      return [Math.abs(q.tag[0]), q.p[1]];
    });
  }
}

const US = [...range(-2, -1, 13), ...range(-1, 1, 22), ...range(1, 2, 13)];
const VS = [...range(0, 1, 9), ...range(1, 2, 11), ...range(2, 3, 13)];

/** outer skin, lining, windscreen, wipers of one cab end */
export function drawNose(nose, rake, { out, inn, glass }, far) {
  const at = (u, v) => nose.at(-u, v); // seen from the front, u runs to the right
  const { hole } = nose;
  const back = lining(nose, -0.045);
  out.use(pen(rake.paint.body, 0.3, 0.2, KIND.nose));
  if (far) {
    out.sheet(at, [...range(-2, -1, 7), -0.5, 0, 0.5, ...range(1, 2, 7)], [0, 0.35, 0.7, 1, 1.5, 2, 2.25, 2.5, 2.7, 2.85, 3], [{ ...hole, ru: 0.001, rv: 0.001 }], 1);
    out.use(pen('#0b0f12', 0.08, 0, KIND.farGlass)).mark();
    out.pane(at, { ...hole, ru: 0.001, rv: 0.001 }, [-0.5, 0, 0.5], [1.5], -0.006, -0.02, -0.02, 1);
    return;
  }
  out.sheet(at, US, VS, [hole], 6);
  // the skin has a thickness at the windscreen and is lined inside, or one would look through the front from behind
  out.use(pen('#0a0b0d', 0.3)).mark();
  out.rim(at, hole, [0, 0], 0, [0.012, 0.012], -0.012, 6);
  inn.use(pen('#25282b', 0.8, 0, KIND.cab, 0.3));
  inn.sheet(back, [...range(-2, -1, 6), 0, ...range(1, 2, 6)], [0, 0.5, 1, 1.25, 1.5, 1.75, 2, 2.3, 2.6, 3], [hole], 3);
  glass.use(pen('#0a1013', 0.04, 0, KIND.screen, 0.6)).mark();
  glass.pane(at, hole, US, VS, -0.01, 0.008, 0.008, 6);
  posts(nose, at, out);
  wipers(nose, out);
  closeFoot(nose, out);
}
/** the same skin seen from the driver's side, `off` metres further in */
const lining = (nose, off) => (u, v) => {
  const { p, n } = nose.at(u, v);
  return { p: vec.along(p, n, off), n: n.map((k) => -k), tag: [0, 0] };
};

/** black posts that part the windscreen into panes and the emergency door */
function posts(nose, at, out) {
  const near = (u, v) => {
    const q = at(u, v);
    return { ...q, p: vec.along(q.p, q.n, 0.004) };
  };
  out.use(pen('#0a0b0d', 0.25)).mark();
  for (const u of nose.d.posts ?? []) out.sheet(near, [u - 0.036, u + 0.036], range(1, 2, 8));
}

/** two arms parked along the foot of the windscreen */
function wipers(nose, out) {
  const lift = (u, v, h) => {
    const q = nose.at(u, v);
    return vec.along(q.p, q.n, h);
  };
  const steel = pen('#15171a', 0.45, 0.3);
  for (const s of [-1, 1]) {
    out.use(steel);
    const pivot = lift(s * 0.16, 0.95, 0.035);
    const reach = lift(s * 0.62, 1.13, 0.04);
    out.tube([lift(s * 0.16, 0.95, -0.01), lift(s * 0.16, 0.95, 0.045)], 0.024, 10);
    out.tube([pivot, lift(s * 0.4, 1.05, 0.05), reach], 0.0085, 5);
    out.use(pen('#0b0c0d', 0.8));
    out.tube([lift(s * 0.24, 1.075, 0.018), lift(s * 0.6, 1.1, 0.02), lift(s * 0.94, 1.18, 0.018)], 0.0075, 4);
  }
}
/** the front is open at the foot: a dark plate closes it above the coupler */
function closeFoot(nose, out) {
  out.use(pen('#17191b', 0.9, 0, KIND.frame, 0.3));
  const edge = range(-1, 1, 24).map((t) => nose.raw(t, nose.sigma(SILL + 0.14)));
  for (let i = 0; i + 1 < edge.length; i++)
    out.poly(
      [edge[i], edge[i + 1], [nose.x0, SILL + 0.14, 0]].map((p) => [p[0] - (p[2] ? 0.03 : 0), p[1], p[2]]),
      [0, -1, 0],
    );
}
