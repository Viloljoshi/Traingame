// Side platforms in the open: a closed box beside the girder with granite on top, openings for the stairs, a wall behind and everything that stands on it.
import { BOX, TOP, openingOf } from '../plan.js';
import { lowLegs } from '../ways.js';
import { bench, bins, clock, display, fireBox, hanging } from '../furniture.js';
import { tactile } from '../bore/hall.js';

const DECK = 4.78; // outside of the girder; nearer to the track the platform is only a thin lip over its parapet
const STEEL = { rough: 0.32, metal: 0.8, grime: 0.05 };
const FLOOR = '#a8a49b';

/** @param {import('../kit.js').Kits} k, @param {object} p plan, @param {object} art, @param {(k: object, p: object, side: number, dir: number, art: object) => Generator} gates */
export function* platforms(k, p, art, gates) {
  for (const side of [1, -1]) {
    const flights = p.flights.filter((f) => f.side === side);
    const holes = flights.map(openingOf);
    yield* deck(k, p, side, holes);
    yield* backWall(k, p, side, art);
    flights.forEach((f, i) => railing(k, side, holes[i], f.d));
    if (p.gates) yield* gates(k, p, side, side > 0 ? 0 : 1, art);
    yield* furnish(k, p, side, flights, holes, art);
  }
}
/** pieces of the back strip between the openings */
const clear = (L, holes) => {
  const out = [];
  let from = -L;
  for (const [a, b] of holes.toSorted((p, q) => p[0] - q[0])) {
    out.push([from, a]);
    from = b;
  }
  return [...out, [from, L]];
};
function* deck(k, p, s, holes) {
  const { L, edge, back } = p;
  const inner = holes[0]?.[2] ?? back - 3;
  const outer = holes[0]?.[3] ?? back - 1;
  const f = k.floor.look({ lit: 1, rough: 0.28, grime: 0.12 });
  f.slab(-L, L, s * edge, s * (edge + 0.5), TOP, 1, '#6b6863', p.bay);
  f.slab(-L, L, s * (edge + 0.5), s * inner, TOP, 1, FLOOR, p.bay, 2);
  yield;
  for (const [a, b] of clear(L, holes)) f.slab(a, b, s * inner, s * outer, TOP, 1, FLOOR, p.bay);
  f.slab(-L, L, s * outer, s * back, TOP, 1, '#8b8780', p.bay);
  yield;
  tactile(k, -L + 0.6, L - 0.6, s * (edge + (p.gates ? 0.72 : 0.95)));
  const m = k.main;
  if (!p.gates) m.look({ lit: 1, rough: 0.6, grime: 0.15 }).slab(-L, L, s * (edge + 0.04), s * (edge + 0.16), TOP + 0.005, 1, '#e8e6de', p.bay);
  // lip over the parapet, then the deep box
  m.look({ lit: 0.7, rough: 0.7, grime: 0.4 });
  m.wall(-L, L, s * edge, TOP - 0.19, TOP, -s, '#c4c1b8', p.bay);
  m.slab(-L, L, s * edge, s * DECK, TOP - 0.19, -1, '#8b8983', p.bay);
  m.wall(-L, L, s * DECK, BOX, TOP - 0.19, -s, '#9a978f', p.bay);
  yield;
  for (const [a, b] of clear(L, holes)) m.slab(a, b, s * inner, s * outer, BOX, -1, '#a5a29a', p.bay);
  m.slab(-L, L, s * DECK, s * inner, BOX, -1, '#a5a29a', p.bay);
  m.slab(-L, L, s * outer, s * back, BOX, -1, '#a5a29a', p.bay);
  for (const e of [-1, 1]) {
    m.end(e * L, s * DECK, s * back, BOX, TOP, e, '#b7b4ab');
    m.end(e * L, s * edge, s * DECK, TOP - 0.19, TOP, e, '#b7b4ab');
  }
  for (const [a, b, x, y] of holes) {
    m.look({ lit: 0.9, rough: 0.5, grime: 0.05 });
    m.wall(a, b, s * x, BOX, TOP, s, '#dcdedd');
    m.wall(a, b, s * y, BOX, TOP, -s, '#dcdedd');
    m.end(a, s * x, s * y, BOX, TOP, 1, '#dcdedd');
    m.end(b, s * x, s * y, BOX, TOP, -1, '#dcdedd');
  }
  yield;
}
/** glass round an opening; the end where the stair begins stays free */
function railing(k, s, [a, b, x, y], top) {
  const far = Math.abs(a - top) < 0.1 ? b : a;
  const g = k.glass.look({ lit: 0.5, rough: 0.04, grime: 0, clear: 0.16 });
  g.wall(a, b, s * x, TOP + 0.08, TOP + 1.08, -s, '#c4dcda', 2.2);
  g.wall(a, b, s * y, TOP + 0.08, TOP + 1.08, -s, '#c4dcda', 2.2);
  g.end(far, s * x, s * y, TOP + 0.08, TOP + 1.08, 1, '#c4dcda');
  const m = k.small.look({ lit: 1, ...STEEL });
  for (const o of [s * x, s * y]) {
    m.pipe([[a, o, TOP + 1.12], [b, o, TOP + 1.12]], 0.03, '#c7ccd0'); // prettier-ignore
    for (let d = a; d < b + 0.1; d += (b - a) / 4) m.box(d, o, TOP, 0.05, 0.05, 1.1, '#c7ccd0', '');
  }
  m.pipe([[far, s * x, TOP + 1.12], [far, s * y, TOP + 1.12]], 0.03, '#c7ccd0'); // prettier-ignore
}
/** the wall behind the platform: panels below, glass above, boards and posters on it */
function* backWall(k, p, s, art) {
  const { L, back, bay } = p;
  const o = s * (back - 0.14);
  const m = k.main;
  const ways = p.low ? lowLegs(p) : [];
  const n = Math.round((2 * L) / bay);
  const w = (2 * L) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-L + i * w, -L + (i + 1) * w];
    const mid = (a + b) / 2;
    if (ways.some((d) => d > a && d <= b)) continue;
    m.look({ lit: 1, rough: 0.42, grime: 0.12 }).wall(a, b, o - s * 0.03, TOP, TOP + 1.05, -s, i % 4 ? '#dfe1df' : p.colour, w);
    m.wall(a, b, o - s * 0.04, TOP, TOP + 0.14, -s, '#4a4e51', w);
    m.look({ lit: 1, ...STEEL }).box(mid, o, TOP + 1.05, w, 0.1, 0.08, '#aab1b5');
    m.box(a, o, TOP, 0.09, 0.12, 2.45, '#aab1b5', '');
    k.glass.look({ lit: 0.4, rough: 0.05, grime: 0, clear: 0.2 }).wall(a + 0.05, b - 0.05, o, TOP + 1.13, TOP + 2.4, -s, '#bfd6d3', 9);
    m.look({ lit: 1, ...STEEL }).box(mid, o, TOP + 2.4, w, 0.12, 0.09, '#aab1b5');
    if (i % 6 === 5) yield;
    if (Math.abs(mid) > L - 4) continue;
    const kind = i % 4;
    const pic = k.sign.look({ lit: kind ? 1.25 : 1.45, rough: 0.45, grime: 0.03 });
    if (kind === 1) pic.board(mid, o - s * 0.06, TOP + 1.2, 4.4, 1.1, -s, art.name);
    else if (kind === 3) pic.board(mid, o - s * 0.06, TOP + 0.95, 2.7, 1.35, -s, art.ads[(i + (s > 0 ? 0 : 3)) % 8]);
    else if (kind === 2 && i % 8 === 2) pic.board(mid, o - s * 0.06, TOP + 0.85, 1.75, 1.31, -s, art.plan);
    else if (kind === 2) pic.board(mid, o - s * 0.06, TOP + 1.0, 2.4, 0.96, -s, art.notice);
  }
  yield;
}
/** benches and bins against the wall, boards and displays from the lamp beam */
function* furnish(k, p, s, flights, holes, art) {
  const { L, back, edge, bay } = p;
  const busy = (d, r) => holes.some(([a, b]) => d > a - r && d < b + r) || (!p.low && Math.abs(d) < 3) || (p.low && lowLegs(p).some((x) => Math.abs(d - x) < 4.5));
  const hang = TOP + 3.2;
  const lane = s * (edge + 2.15);
  const n = Math.floor((L - 5) / bay);
  const plat = s > 0 ? art.platUp : art.platDown;
  for (let i = -n; i <= n; i++) {
    const d = i * bay;
    const kind = ((i % 6) + 6) % 6;
    if (kind === 1) display(k, d, lane, TOP + 2.45, art, s > 0 ? 'up' : 'down', hang, { w: 1.7 });
    if (kind === 4) hanging(k, d, lane, TOP + 2.55, 3.3, 0.38, plat, plat, hang, 1.5);
    if (kind === 5 && i % 12 === 5) clock(k, d, lane, TOP + 2.5, art, hang);
    if (kind === 3 && p.links.length) hanging(k, d + 2, lane, TOP + 2.5, 3.6, 0.415, art.change, art.change, hang, 1.5);
    const wall = d + bay / 2;
    if (!busy(wall, 2)) {
      if (kind % 2) bench(k, wall, s * (back - 0.62), TOP, -s, 1, '#b4bbbf');
      else if (kind === 2) bins(k, wall, s * (back - 0.5), TOP);
      else if (kind === 0) fireBox(k, wall, s * (back - 0.2), TOP, -s, art);
    }
    if (i % 5 === 0) yield;
  }
  for (const f of flights) {
    const e = Math.sign(f.to - f.d);
    hanging(k, f.d + e * 0.4, f.o, TOP + 2.5, 3.1, 0.36, e > 0 ? art.towards : art.exit, e > 0 ? art.exit : art.towards, hang, 1.7);
  }
  yield;
}
