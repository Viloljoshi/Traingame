// The glazed hall between the road and the tracks: floor, ceiling with lamps, glass sides, ticket gates and counters.
import { BOX, CEIL, LOW, TOP, openingOf } from '../plan.js';
import { flight } from '../stairs.js';
import { bench, bins, fireBox, hanging, lift, panel } from '../furniture.js';

const STEEL = { rough: 0.32, metal: 0.75, grime: 0.06 };
const WALL = '#e4e6e4';
const DOOR = 3.9; // width of an opening in the side wall
/** half width of the hall inside */
export const sideOfHall = (p) => p.back - 0.35;
/** where legs, lifts and bridges leave the hall: middles along the line, for one side */
export const waysOut = (p, s) => [...[...p.ways.down, ...p.ways.lift].filter((q) => q.s === s).map((q) => q.d), ...bridgesOf(p).filter((b) => b.s === s).map((b) => b.d)]; // prettier-ignore
/** the two stations of a footbridge both know of it; the one with the lower line number builds it, unless that has no hall to start from */
const builds = (p, q) => Number(p.line.id) < Number(q.line.id) || q.z - p.ground(q.x, q.y) < LOW;
/** footbridges to the stations of other lines: place in the side wall and the line they lead to */
export const bridgesOf = (p) => {
  const near = p.links.filter((q) => q.far > 34 && q.far < 450 && q.kind !== 'bore' && !q.skip && builds(p, q)).slice(0, 2);
  return near.map((q, i) => ({ link: q, s: Math.sign(q.o) || 1, d: Math.max(-p.C + 9, Math.min(p.C - 9, q.d * 0.5 + (i ? 5 : 0))) }));
};
const holeOf = (f) => {
  const e = Math.sign(f.to - f.d);
  const far = f.d + e * 11.6;
  return [Math.min(f.d, far), Math.max(f.d, far), ...openingOf(f).slice(2)];
};

/** @param {import('../kit.js').Kits} k, @param {object} p plan, @param {object} art */
export function* concourse(k, p, art) {
  yield* floor(k, p);
  yield* ceiling(k, p);
  for (const s of [-1, 1]) yield* glazing(k, p, s);
  for (const e of [-1, 1]) endWall(k, p, e, art);
  yield;
  for (const f of p.flights) {
    flight(k, f, { lit: 1.05, escalators: [f.side], under: '#dfe1df' });
    yield;
  }
  for (const q of p.lifts) lift(k, q.d, q.o, p.hall, TOP + 2.9, art, { car: TOP - 0.05 });
  coats(k, p);
  for (const e of [-1, 1]) yield* ticketLine(k, p, e, art);
  yield* fittings(k, p, art);
}
function* floor(k, p) {
  const { C, hall, bay } = p;
  const W = sideOfHall(p);
  const f = k.floor.look({ lit: 1, rough: 0.25, grime: 0.08 });
  for (const [a, b, hex] of [[-W, -W + 0.9, '#7f7b74'], [-W + 0.9, W - 0.9, '#bdb9b0'], [W - 0.9, W, '#7f7b74']]) f.slab(-C, C, a, b, hall, 1, hex, bay, b - a > 2 ? 3 : 1); // prettier-ignore
  const m = k.main.look({ lit: 0.3, rough: 0.75, grime: 0.45 });
  m.slab(-C, C, -p.back, p.back, hall - 0.42, -1, '#a29f97', bay, 2);
  for (const s of [-1, 1]) {
    m.look({ lit: 0.6, rough: 0.5, grime: 0.25 }).wall(-C, C, s * p.back, hall - 0.55, hall + 0.32, s, p.colour, bay);
    m.slab(-C, C, s * W, s * p.back, hall + 0.32, 1, '#9aa1a5', bay);
    m.end(s * C, -p.back, p.back, hall - 0.55, hall + 0.32, s, p.colour);
  }
  // ribs under the floor
  m.look({ lit: 0.3, rough: 0.75, grime: 0.45 });
  for (let d = -C + bay / 2; d < C; d += bay / 2) m.box(d, 0, hall - 0.72, 0.28, p.back * 2 - 0.4, 0.3, '#97948c', 'b');
  yield;
}
function* ceiling(k, p) {
  const { C, bay } = p;
  const W = sideOfHall(p);
  const m = k.main;
  const paint = () => m.look({ lit: 1, rough: 0.6, grime: 0.03 });
  for (const s of [-1, 1]) {
    const holes = p.flights
      .filter((f) => f.side === s)
      .map(holeOf)
      .sort((a, b) => a[0] - b[0]);
    const [x, y] = holes[0].slice(2);
    paint().slab(-C, C, 0, s * x, CEIL, -1, '#eceeec', bay, 2);
    m.slab(-C, C, s * y, s * W, CEIL, -1, '#eceeec', bay);
    let from = -C;
    for (const [a, b] of [...holes, [C, C]]) {
      m.slab(from, a, s * x, s * y, CEIL, -1, '#eceeec', bay);
      from = b;
    }
    for (const [a, b] of holes) {
      m.wall(a, b, s * x, CEIL, BOX, s, WALL, bay);
      m.wall(a, b, s * y, CEIL, BOX, -s, WALL, bay);
      m.end(a, s * x, s * y, CEIL, BOX, 1, WALL);
      m.end(b, s * x, s * y, CEIL, BOX, -1, WALL);
    }
    for (const o of [1.9, x - 0.9]) for (let d = -C + 1; d < C - 2; d += bay / 2) k.glow.box(d + bay / 4, s * o, CEIL - 0.05, bay / 2 - 0.5, 0.17, 0.05, '#fff6e6', 'b');
    yield;
  }
  // roof of the hall where it looks out from under the platforms, and the closed band above the glass
  for (const s of [-1, 1]) m.look({ lit: 0.4, rough: 0.5, grime: 0.2 }).wall(-C, C, s * p.back, CEIL - 0.15, BOX + 0.3, s, '#d3d7d8', bay);
}
function* glazing(k, p, s) {
  const { C, hall, bay } = p;
  const o = s * (p.back - 0.12);
  const gaps = waysOut(p, s);
  const n = Math.round((2 * C) / (bay / 3));
  const w = (2 * C) / n;
  const m = k.main;
  const top = CEIL - 0.1;
  const mid = hall + 2.35;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-C + i * w, -C + (i + 1) * w];
    if (i % 12 === 11) yield;
    const c = (a + b) / 2;
    const open = gaps.some((g) => Math.abs(g - c) < DOOR / 2);
    k.glass.look({ lit: 0.45, rough: 0.05, grime: 0, clear: 0.24 }).wall(a, b, o, open ? mid : hall + 0.32, top, s, '#b7d0ce', 9);
    m.look({ lit: 0.9, ...STEEL }).box(a, o, hall + 0.3, 0.07, 0.16, top - hall - 0.3, '#c9ced1', '');
    m.box(c, o, mid - 0.04, w, 0.1, 0.08, '#c9ced1');
    if (p.style.side === 'fins')
      m.look({ lit: 0.7, rough: 0.45, metal: 0.2, grime: 0.12 }).box(a, o + s * 0.24, hall + 0.3, 0.05, 0.34, top - hall - 0.3, i % 6 ? '#e6e7e4' : p.colour, '');
  }
  for (const h of [0.45, 0.95]) k.small.look({ lit: 1, ...STEEL }).beam(-C, C, s * (sideOfHall(p) - 0.12), hall + h, 0.04, 0.04, '#c7ccd0', bay);
}
function endWall(k, p, e, art) {
  const { C, hall, back } = p;
  const m = k.main;
  const n = 10;
  const w = (2 * back) / n;
  const d = e * (C - 0.1);
  for (let i = 0; i < n; i++) {
    const o = -back + i * w;
    k.glass.look({ lit: 0.45, rough: 0.05, grime: 0, clear: 0.24 }).end(d, o, o + w, hall + 0.32, CEIL - 0.1, e, '#b7d0ce');
    m.look({ lit: 0.9, ...STEEL }).box(d, o, hall + 0.3, 0.14, 0.08, CEIL - hall - 0.3, '#c9ced1', '');
  }
  m.box(d, 0, hall + 2.3, 0.1, back * 2, 0.08, '#c9ced1');
  m.look({ lit: 0.4, rough: 0.5, grime: 0.2 }).end(e * C, -back, back, CEIL - 0.15, BOX, e, '#d3d7d8');
  k.sign.look({ lit: 1.5, rough: 0.5, grime: 0.05 }).banner(e * (C + 0.03), 0, CEIL - 0.02, 8.6, 1.34, e, art.facade);
}
/** where the gates stand: as far from the columns of the line as the hall allows, so that none comes through the staff room */
const gateLine = (p, e) => {
  const room = (d) => Math.min(...p.legs.map((q) => Math.abs(q.d - d)));
  return [9.5, 8, 11, 12.5, 14].map((x) => e * (p.C - x)).reduce((a, b) => (room(b) > room(a) + 0.5 && room(a) < 3.4 ? b : a));
};
/** a row of ticket gates across the hall with a glass room for the staff beside it */
function* ticketLine(k, p, e, art) {
  const { hall } = p;
  const d = gateLine(p, e);
  const W = sideOfHall(p);
  const m = k.main;
  const step = 0.92;
  const from = 2.6;
  const n = Math.floor((W - 0.4 - from) / step);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const o = s * (from + i * step);
      m.look({ lit: 1, ...STEEL }).box(d, o, hall, 1.7, 0.26, 0.98, '#c3c9cc', '');
      m.look({ lit: 1, rough: 0.3, grime: 0 }).box(d, o, hall + 0.98, 1.74, 0.28, 0.05, '#22282b', 't');
      if (i === n) continue;
      for (const f of [-1, 1]) {
        k.glass
          .look({ lit: 0.8, rough: 0.05, grime: 0, clear: 0.5 })
          .end(d, o + (s * step) / 2 + f * 0.03, o + (s * step) / 2 + f * 0.31, hall + 0.3, hall + 0.95, 1, p.colour);
        k.glow.box(d + f * 0.86, o, hall + 0.72, 0.02, 0.12, 0.12, i % 3 ? '#37d36a' : '#e23a2e');
      }
    }
    yield;
  }
  k.glass.look({ lit: 0.5, rough: 0.05, grime: 0, clear: 0.24 });
  for (const s of [-1, 1]) k.glass.wall(d - 1.9, d + 1.9, s * 2.2, hall + 1, hall + 2.5, s, '#b7d0ce', 9);
  for (const f of [-1, 1]) k.glass.end(d + f * 1.9, -2.2, 2.2, hall + 1, hall + 2.5, f, '#b7d0ce');
  m.look({ lit: 1, rough: 0.4, grime: 0.05 }).box(d, 0, hall, 3.8, 4.4, 1, WALL, 't');
  m.box(d, 0, hall + 2.5, 4, 4.6, 0.34, p.colour);
  for (const s of [-1, 1]) {
    k.sign.look({ lit: 1.6, rough: 0.6, grime: 0 });
    for (const f of [-1, 1]) k.sign.banner(d + f * 0.07, s * (W / 2 + 1), hall + 2.45, 4.6, 0.52, f, f === e ? art.towards : art.exit);
    k.small.look({ lit: 0.5 }).box(d, s * (W / 2 + 1), hall + 2.42, 0.1, 4.7, 0.58, '#23282b');
  }
}
/** the columns of the line come through the hall in a coat of enamel, with a band in the colour of the line */
function coats(k, p) {
  for (const q of p.legs) {
    if (Math.abs(q.d) > p.C - 1) continue;
    const pair = q.left || q.right;
    for (const o of pair ? new Set([q.left, q.right]) : [0]) {
      if (Math.abs(o) > sideOfHall(p) - 1.2) continue;
      const r = (pair ? 0.95 : p.high > 18 ? 1.3 : 1.1) + 0.08;
      const m = k.main.look({ lit: 1, rough: 0.28, metal: 0.1, grime: 0.02 });
      m.tube(q.d, o, p.hall, r, CEIL - p.hall, '#d9dcda', 24);
      m.tube(q.d, o, p.hall, r + 0.02, 0.18, '#3b4145', 24);
      m.tube(q.d, o, p.hall + 2.2, r + 0.015, 0.4, p.colour, 24);
    }
    k.main.look({ lit: 0.9, rough: 0.5, grime: 0.03 }).box(q.d, 0, CEIL - 0.55, 2.8, sideOfHall(p) * 2 - 0.2, 0.56, '#dfe2e0', 'b');
  }
}
/** counters, machines, seats and maps */
function* fittings(k, p, art) {
  const { hall, C } = p;
  const W = sideOfHall(p);
  for (const e of [-1, 1]) {
    const free = -e * (W - 0.5); // the side without a leg
    for (let i = 0; i < 4; i++) {
      const d = e * (C - 1.6 - i * 1.15);
      k.main.look({ lit: 1, rough: 0.35, grime: 0.03 }).box(d, free, hall, 0.86, 0.62, 1.85, i % 2 ? p.colour : '#dfe2e2', 't');
      k.panel.look({ lit: 1.5, rough: 0.5, grime: 0 }).board(d, free + e * 0.325, hall + 1.08, 0.6, 0.42, e, art.panel.up);
    }
    fireBox(k, e * 13, e * (W - 0.1), hall, -e, art);
    bins(k, e * 5.4, -e * (W - 0.6), hall);
    bench(k, e * 3, e * 3.2, hall, e);
    panel(k, e * (C - 5), 0, hall, 2.1, 1.57, art.plan, art.plan);
    hanging(k, e * 6.5, 0, hall + 2.5, 5.2, 0.6, art.name, art.name, CEIL, 1.5);
    if (p.links.length) hanging(k, e * (C - 13.5), 0, hall + 2.5, 4.6, 0.53, art.change, art.change, CEIL, 1.7);
    yield;
  }
}
