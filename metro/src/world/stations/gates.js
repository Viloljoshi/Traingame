// Doors between platform and train: glass from floor to ceiling below ground, gates of half height in the open.
// The leaves are meshes of their own; each vertex knows how far it slides, so all doors of a platform open with one number.
import { TOP } from './plan.js';
import { LOW } from './bore/ceilings.js';

const LEAF = 1.0; // a door opening is two leaves wide
const TRAVEL = 0.97;
const ALU = { rough: 0.35, metal: 0.8, grime: 0 };
const GLASS = { lit: 0.25, rough: 0.04, grime: 0, clear: 0.1 };

/** sets how far the next leaf slides, on the platform of direction +1 (0) or -1 (1) */
const slide = (k, by, side) => {
  for (const kit of [k.leaf, k.pane]) Object.assign(kit, { slide: by, side });
};
/** stretches between the openings, for a run of doors that starts and ends at the end of the platform */
function* bays(doors, L) {
  for (let i = 0; i <= doors.length; i++) yield [i ? doors[i - 1] + LEAF : -L, i < doors.length ? doors[i] - LEAF : L, i];
}
/** full screen between the hall and one trackway. side = side of the centre line, dir = index of the direction (0 or 1) */
export function* screen(k, p, side, dir, art) {
  const o = side * (p.edge - 0.13);
  const door = TOP + 2.15;
  const m = k.main;
  const post = (d, w = 0.12) => m.look({ lit: 1, ...ALU }).box(d, o, TOP, w, 0.16, door - TOP, '#c3c8cb', '');
  for (const [a, b, i] of bays(p.doors, p.L)) {
    post(a + (i ? 0.06 : 0.1));
    post(b - 0.06);
    const n = Math.max(1, Math.round((b - a) / 1.8));
    for (let j = 0; j < n; j++) {
      const [x, y] = [a + ((b - a) * j) / n, a + ((b - a) * (j + 1)) / n];
      if (j) post(x, 0.07);
      k.glass.look(GLASS).wall(x, y, o, TOP + 0.12, door, side, '#c8dede', 9);
      m.look({ lit: 0.9, ...ALU }).box((x + y) / 2, o, TOP + 1.02, y - x, 0.1, 0.05, '#c3c8cb'); // bar of the emergency door
      k.sign.look({ lit: 0.9, rough: 0.6, grime: 0 }).board((x + y) / 2, o - side * 0.012, TOP + 1.42, 0.2, 0.2, -side, art.icon[(i + j) % 3 ? 'smoke' : 'gap']);
      k.sign.board((x + y) / 2, o - side * 0.012, TOP + 1.3, y - x - 0.12, 0.05, -side, art.plain, p.colour);
    }
    m.look({ lit: 1, ...ALU }).box((a + b) / 2, o, TOP, b - a, 0.16, 0.12, '#aeb4b8', 't');
    if (i % 4 === 3) yield;
  }
  for (const mid of p.doors) leaves(k, p, o, side, dir, mid, door, art);
  yield;
  yield* header(k, p, o, side, door, art);
}
function leaves(k, p, o, side, dir, mid, door, art) {
  for (const e of [-1, 1]) {
    slide(k, e * TRAVEL, dir);
    const c = mid + (e * LEAF) / 2;
    const q = o + side * 0.0;
    const f = k.leaf.look({ lit: 1, ...ALU });
    for (const s of [-1, 1]) f.box(c + s * (LEAF / 2 - 0.045), q, TOP + 0.02, 0.085, 0.055, door - TOP - 0.02, '#d2d6d8', '');
    f.box(c, q, TOP + 0.02, LEAF, 0.055, 0.16, '#d2d6d8', 't');
    f.box(c, q, door - 0.1, LEAF, 0.055, 0.1, '#d2d6d8', 'b');
    f.box(c - e * 0.06 - (e * LEAF) / 2 + e * 0.09, q - side * 0.05, TOP + 0.95, 0.03, 0.05, 0.34, '#24282b');
    k.pane.look(GLASS).wall(c - LEAF / 2 + 0.08, c + LEAF / 2 - 0.08, q, TOP + 0.18, door - 0.1, side, '#c8dede', 9);
  }
  k.leaf.slide = k.pane.slide = 0;
  // the sill, and arrows on the floor: out in the middle, in at the sides
  k.main.look({ lit: 1, ...ALU }).box(mid, o, TOP, 2 * LEAF, 0.2, 0.015, '#9da3a7', 't');
  floorMarks(k, side * p.edge, -side, mid, art);
}
/** arrows on the floor before a door; inward = the way from the edge over the platform */
export function floorMarks(k, edge, inward, mid, art, lit = 1) {
  const s = k.sign.look({ lit, rough: 0.5, grime: 0.1 });
  const h = TOP + 0.014;
  const mark = (d, w, o0, o1, cell) => {
    const [a, b] = [edge + inward * o0, edge + inward * o1];
    s.quad([d + (inward * w) / 2, b, h], [d - (inward * w) / 2, b, h], [d - (inward * w) / 2, a, h], [d + (inward * w) / 2, a, h], '#ffffff', cell); // the top of the picture lies at the edge
  };
  mark(mid, 0.8, 0.98, 1.95, art.icon.out);
  for (const e of [-1, 1]) mark(mid + e * 1.15, 0.62, 0.98, 1.95, art.icon.in);
}
/** the box over the doors: line map and destination on the platform side, name of the station on the track side */
function* header(k, p, o, side, door, art) {
  const [a, b] = [-p.L, p.L];
  const m = k.main;
  const q = o - side * 0.12;
  const top = door + 0.62;
  m.look({ lit: 1, rough: 0.4, grime: 0 });
  m.wall(a, b, q - side * 0.1, door, top, -side, '#eef0f0', p.bay);
  m.slab(a, b, q - side * 0.1, o + side * 0.1, door, -1, '#8d9498', p.bay);
  m.wall(a, b, o + side * 0.1, door, LOW + 0.3, side, '#a9afb2', p.bay);
  k.main.look({ lit: 1, rough: 0.4 }).wall(a, b, q, top, LOW, -side, '#dfe1e0', p.bay);
  m.slab(a, b, q - side * 0.1, q, top, 1, '#dfe1e0', p.bay);
  const face = q - side * 0.112;
  k.glow.beam(a, b, face + side * 0.005, door + 0.005, 0.02, 0.03, p.colour, p.bay);
  yield;
  const s = k.sign;
  for (const [i, mid] of p.doors.entries()) {
    s.look({ lit: 2.0, rough: 0.6, grime: 0 });
    s.board(mid, face, door + 0.08, 1.85, 0.46, -side, side > 0 ? art.doorUp : art.doorDown);
    const next = p.doors[i + 1];
    if (next === undefined) continue;
    const w = Math.min(3.7, next - mid - 2.05); // across a coupling the doors lie further apart; the map keeps its shape
    s.board((mid + next) / 2, face, door + 0.08, w, 0.46, -side, art[side > 0 ? 'mapUp' : 'mapDown']);
    s.look({ lit: 1.1, rough: 0.6, grime: 0 });
    if (i % 2) s.board((mid + next) / 2, o + side * 0.115, door + 0.1, 3.4, 0.5, side, art.strip);
    if (i % 6 === 5) yield;
  }
  for (const mid of p.doors) k.glow.box(mid, face - side * 0.02, door + 0.03, 0.3, 0.03, 0.03, '#ffb52e');
}

/** gates of half height along one platform in the open */
export function* gates(k, p, side, dir, art) {
  const o = side * (p.edge + 0.2);
  const H = 1.42;
  const reach = p.doors.at(-1) + p.bay / 2;
  for (const [a, b, i] of bays(p.doors, reach)) {
    const m = k.main;
    // the cases into which the leaves slide, with a pane between them
    const w = Math.min(1.12, (b - a) / 2 - 0.05);
    for (const [c, on] of [
      [a + w / 2, i > 0],
      [b - w / 2, i < p.doors.length],
    ]) {
      // prettier-ignore
      if (!on) continue;
      m.look({ lit: 1, rough: 0.35, metal: 0.15, grime: 0.08 }).box(c, o, TOP, w, 0.24, H, '#d5d9db', 't');
      m.look({ lit: 1, rough: 0.4, grime: 0.1 });
      m.board(c, o + side * 0.123, TOP + 0.16, w - 0.12, 0.18, side, undefined, p.colour);
      m.board(c, o - side * 0.123, TOP + 0.16, w - 0.12, 0.3, -side, undefined, p.colour);
      k.sign.look({ lit: 1, rough: 0.5, grime: 0.05 }).board(c, o + side * 0.125, TOP + 0.62, 0.42, 0.42, side, art.icon[i % 2 ? 'gap' : 'smoke']);
    }
    const [x, y] = [i ? a + w : a, i < p.doors.length ? b - w : b];
    if (y - x > 0.2) {
      const glass = k.glass.look({ lit: 0.3, rough: 0.05, grime: 0, clear: 0.16 });
      glass.wall(x, y, o, TOP + 0.14, TOP + H - 0.1, side, '#bfd6d3', 9);
      m.look({ lit: 1, ...ALU });
      m.box((x + y) / 2, o, TOP + H - 0.1, y - x, 0.1, 0.07, '#c5cacd');
      m.box((x + y) / 2, o, TOP + 0.06, y - x, 0.1, 0.08, '#c5cacd');
    }
    if (i % 4 === 3) yield;
  }
  for (const mid of p.doors) {
    for (const e of [-1, 1]) {
      slide(k, e * TRAVEL, dir);
      const c = mid + e * 0.49;
      const f = k.leaf.look({ lit: 1, ...ALU, grime: 0.05 });
      for (const s of [-1, 1]) f.box(c + s * 0.455, o, TOP + 0.05, 0.07, 0.06, H - 0.12, '#cdd2d4', 't');
      for (const h of [0.05, H - 0.17]) f.box(c, o, TOP + h, 0.98, 0.06, 0.1, '#cdd2d4');
      k.pane.look({ lit: 0.3, rough: 0.05, grime: 0, clear: 0.2 }).wall(c - 0.42, c + 0.42, o, TOP + 0.15, TOP + H - 0.17, side, '#bfd6d3', 9);
    }
    k.leaf.slide = k.pane.slide = 0;
    k.glow.box(mid - 1.1, o, TOP + H, 0.12, 0.12, 0.06, '#ffb52e');
    floorMarks(k, side * p.edge, side, mid, art);
  }
  yield;
  // a railing with a staff gate from the last door to the end of the platform
  for (const e of [-1, 1]) {
    const m = k.small.look({ lit: 1, ...ALU });
    for (const h of [0.35, 0.7, 1.08]) m.bar([e * reach, o, TOP + h], [e * p.L, o, TOP + h], 0.045, '#c5cacd');
    for (let d = reach; d < p.L + 0.1; d += (p.L - reach) / 2 - 0.01) m.box(e * d, o, TOP, 0.05, 0.05, 1.1, '#c5cacd', 't');
  }
}
