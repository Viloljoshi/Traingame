// Looks for a free place on the pavement for every stair, lift, entrance and footbridge leg of the stations: off the carriageways, clear of one another and of the
// columns, and as close as possible to where an architect would put it.
import { Clear, columnsInto } from '../../src/world/street/clear.js';
import { bridgesOf } from '../../src/world/stations/via/concourse.js';
import { planOf } from '../../src/world/stations/plan.js';
import { BRIDGE, covers, doorAt, plainFeet } from '../../src/world/stations/ways.js';

const GRAIN = 1.2; // metres between the places that are looked at
const SPARE = 0.35; // metres kept from the kerb
const FAR = 46; // metres of footbridge to a stair, at most
const ASIDE = [0, 2, -2, 3.5, -3.5, 5, -5, 6.5, -6.5, 8, -8, 10, -10]; // metres beside a footbridge at which its legs are tried
const COST = { street: 7, house: 12, wet: 30, beam: 25, out: 0.4, flip: 2, end: 4 };
const range = (a, b, step) => Array.from({ length: Math.floor((b - a) / step + 1e-6) + 1 }, (_, i) => a + i * step);

/** asks what lies under a rectangle in the space of a station */
class Site {
  /** @param {object} o map, streets, house, wet and the boxes already taken, see placeWays */
  constructor(o, plan) {
    Object.assign(this, o, { plan });
  }
  /** Infinity where nothing may stand */
  price([a, b, c, d]) {
    const { frame } = this.plan;
    const [n, m] = [Math.ceil((b - a) / GRAIN), Math.ceil((d - c) / GRAIN)];
    let [street, house, wet] = [0, 0, 0];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const { x, y } = frame.at(a + ((b - a) * i) / n, c + ((d - c) * j) / m);
        if (this.map.deep(x, y, SPARE) > 0 || this.taken.hit(x, y, 0.4)) return Infinity;
        if (this.streets.deep(x, y) > 0) street = COST.street;
        if (this.house(x, y)) house = COST.house;
        if (this.wet(x, y)) wet = COST.wet;
      }
    return street + house + wet;
  }
  /** price of standing under the cross-head that reaches to a column farther out */
  under([a, b, c, d]) {
    const s = Math.sign(c + d);
    const near = Math.min(Math.abs(c), Math.abs(d));
    const { back, legs } = this.plan;
    return legs.some((l) => l.d > a - 1 && l.d < b + 1 && Math.max(l.left * s, l.right * s) > Math.max(back, near)) ? COST.beam : 0;
  }
  /** does a column stand in the footbridge that leads to a stair or lift? */
  cut({ d, s, out }, half) {
    const { frame, back } = this.plan;
    const strip = range(0, out, 1).flatMap((o) => [-half, 0, half].map((e) => frame.at(d + e, s * (back + o))));
    return strip.some(({ x, y }) => this.columns.hit(x, y, 0.3));
  }
  /** the cheapest of many places. @param {string} kind of ways.js, @param {{q: object, cost: number}[]} list */
  pick(kind, list) {
    const half = kind === 'lift' ? 1.2 : 2; // of the footbridge
    let best = null;
    for (const { q, cost } of list.sort((a, b) => a.cost - b.cost)) {
      if (best && cost >= best.cost) break;
      if (q.out && this.cut(q, half)) continue;
      const box = covers[kind](this.plan, q);
      const { back } = this.plan;
      const beam = q.s ? Math.max(this.under(box), q.out ? this.under([q.d - half, q.d + half, q.s * back, q.s * (back + q.out)]) : 0) : 0;
      const all = cost + this.price(box) + beam;
      if (all < (best?.cost ?? Infinity)) best = { q, cost: all };
    }
    if (best) this.take(covers[kind](this.plan, best.q));
    return best?.q || null;
  }
  take([a, b, c, d]) {
    const p = this.plan.frame.at((a + b) / 2, (c + d) / 2);
    this.taken.box(p.x, p.y, p.yaw, (b - a) / 2, (d - c) / 2);
    this.keep({ x: p.x, y: p.y, yaw: p.yaw, w: b - a, d: d - c });
  }
}
const outs = range(0, FAR, 0.5);
/** stairs and lifts of a station in the open */
function open(site, lost) {
  const p = site.plan;
  const [down, lift] = [[], []];
  // each stair may use the door at either end of the hall, but no two the same
  const wish = p.ways.down.map((q) => ({ ...q, end: Math.sign(q.d) }));
  for (const w of wish) {
    const ends = p.low || p.grand ? [w.end] : [w.end, -w.end];
    const list = ends.flatMap((end) =>
      [w.end, -w.end].flatMap((e) => outs.map((out) => ({ q: { d: p.low ? w.d : doorAt(p, end), s: w.s, e: e * w.end * end, out }, cost: out * COST.out + (e === w.end ? 0 : COST.flip) + (end === w.end ? 0 : COST.end) }))),
    ); // prettier-ignore
    const q = site.pick('down', list);
    if (q) down.push(q);
    else lost.push(`stair of ${p.id} on side ${w.s}`);
  }
  // where one side has no room at all, the other gets a second stair
  for (const w of wish) {
    if (down.length > 1) break;
    const d = [1, -1].map((end) => (p.low ? end * Math.abs(w.d) : doorAt(p, end))).find((v) => down.every((q) => q.d !== v || q.s !== -w.s));
    const q = d && site.pick('down', [1, -1].flatMap((e) => outs.map((out) => ({ q: { d, s: -w.s, e, out }, cost: out })))); // prettier-ignore
    if (q) down.push(q);
  }
  for (const w of p.ways.lift) {
    const used = down.filter((q) => q.s === w.s).map((q) => q.d);
    const doors = p.grand ? [w.d, -w.d] : [-(p.C - 4), p.C - 4, 0, -9, 9].filter((d) => used.every((u) => Math.abs(u - d) > 5));
    const q = site.pick('lift', doors.flatMap((d) => outs.map((out) => ({ q: { d, s: w.s, out }, cost: out * COST.out + Math.abs(d - w.d) * 0.05 })))); // prettier-ignore
    if (q) lift.push(q);
    else lost.push(`lift of ${p.id} on side ${w.s}`);
  }
  return { down: down.map((q) => [q.d, q.s, q.e, q.out]), lift: lift.map((q) => [q.d, q.s, q.out]), ...feet(site, lost) };
}
/** legs of the footbridges, moved along the bridge until they are off the road */
function feet(site, lost) {
  const p = site.plan;
  const res = {};
  if (p.low) return res;
  for (const { link, s, d } of bridgesOf(p)) {
    const from = p.frame.at(d, s * (p.back - 0.1));
    const [dx, dy] = [link.x - from.x, link.y - from.y];
    const all = Math.hypot(dx, dy);
    const end = all - BRIDGE.clear - 1.2;
    const at = (u, v) => [from.x + (dx * u - dy * v) / all, from.y + (dy * u + dx * v) / all];
    const free = (u, v) => u > 2 && u <= end && site.map.deep(...at(u, v), 0.8) <= 0 && !site.taken.hit(...at(u, v), 1);
    const list = [];
    for (const [mid] of plainFeet(all)) {
      const places = ASIDE.flatMap((v) => range(0, 14, 0.5).flatMap((a) => [[mid + a, v], [mid - a, v]])); // prettier-ignore
      const leg = places.find(([u, v]) => free(u, v) && u - (list.at(-1)?.[0] ?? -9) > 9);
      if (leg) list.push(leg);
    }
    if (!list.length && end > 40) lost.push(`every leg of the bridge ${p.id} to ${link.stop.id}`);
    for (const q of list) site.taken.box(...at(...q), 0, BRIDGE.leg, BRIDGE.leg);
    res[link.stop.id] = list;
  }
  return Object.keys(res).length ? { feet: res } : {};
}
/** canopies, lift houses and air shafts of a station below ground */
function below(site, lost) {
  const p = site.plan;
  const [ins, by] = [[], []];
  p.ways.in.forEach((w, i) => {
    const [t, s] = [Math.sign(w.d), Math.sign(w.o)];
    const list = range(12, p.L + 45, 2).flatMap((d) =>
      range(5, 46, 1).flatMap((o) => [1, -1].map((e) => ({ q: { d: t * d, o: s * o, e }, cost: Math.abs(d - Math.abs(w.d)) * 0.12 + Math.abs(o - 14.5) * 0.35 + (e === w.e ? 0 : 1) }))),
    ); // prettier-ignore
    const q = site.pick('in', list);
    if (!q) return lost.push(`entrance ${i + 1} of ${p.id}`);
    ins.push([q.d, q.o, q.e]);
    const lift = p.ways.by[i].lift;
    const beside = range(-34, 34, 1).flatMap((d) => range(-14, 14, 1).map((o) => ({ q: { d: q.d + d, o: q.o + o, lift }, cost: Math.hypot(d, o * 1.5) * 0.25 }))); // prettier-ignore
    const b = site.pick('by', beside);
    if (b) by.push([b.d, b.o, lift ? 1 : 0]);
    else lost.push(`${lift ? 'lift' : 'air shaft'} ${i + 1} of ${p.id}`);
  });
  return { in: ins, by };
}
/**
 * @param {object[]} lines, @param {{groups: object[], piers: Record<string, number[]>, ground: (x: number, y: number) => number, map: import('./roadmap.mjs').RoadMap,
 *   streets: import('./roadmap.mjs').RoadMap, house: (x: number, y: number) => boolean, wet: (x: number, y: number) => boolean, keep: (box: object) => void}} o keep: told of every rectangle that is used
 * @returns {{ways: Record<string, object>, lost: string[]}} the contents of ways.json, see readWays, and what found no place
 */
export function placeWays(lines, { groups, piers, ground, ...o }) {
  const [taken, columns] = [new Clear(), new Clear()];
  for (const c of [taken, columns]) columnsInto(Object.fromEntries(lines.map((l) => [l.id, l])), piers, c);
  const [ways, lost] = [{}, []];
  const tidy = (v) =>
    typeof v === 'number' ? Math.round(v * 10) / 10 : Array.isArray(v) ? v.map(tidy) : Object.fromEntries(Object.entries(v).map(([k, q]) => [k, tidy(q)]));
  for (const line of lines)
    for (const stop of line.stops) {
      const plan = planOf(line, stop, { groundAt: ground, groups, piers: piers[line.id] });
      const site = new Site({ ...o, taken, columns }, plan);
      ways[stop.id] = tidy(plan.kind === 'bore' ? below(site, lost) : open(site, lost));
    }
  return { ways, lost };
}
