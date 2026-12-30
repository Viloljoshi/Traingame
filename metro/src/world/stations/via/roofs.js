// Roofs of the stations in the open. Each is one surface over (d, o), dressed with sheets, clear panels, ribs and purlins.
import { TOP } from '../plan.js';

const WIRE = 7.3; // metres above the rail that the overhead line needs over the tracks
const tri = (x) => 2 * Math.abs(x - Math.floor(x + 0.5)); // zigzag 0..1
const soft = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
/**
 * @typedef {Object} Roof
 * @property {(d: number, o: number) => number} height underside above the rail
 * @property {[number, number][]} spans stretches across that are covered, @property {number} rows pieces across a span
 * @property {(i: number, j: number, rows: number, first: boolean) => boolean} clear where daylight comes through
 */
/** @param {object} p plan, @returns {Roof} */
export function roofOf(p) {
  const w = p.back + 1.1;
  const low = TOP + 3.9;
  const lift = p.grand ? 1.5 : 0;
  const arch = (base, rise) => (d, o) => base + rise * Math.sqrt(Math.max(0, 1 - (o / (w * 1.04)) ** 2));
  const long = Math.PI / (p.bay * 2); // one wave over four bays
  const kinds = {
    arch: { height: arch(TOP + 2.7, 5.4 + lift), spans: [[-w, w]], rows: 18, clear: (i, j, n) => Math.abs(j - (n - 1) / 2) < 1.2 || (i % 6 === 3 && j > 2 && j < n - 3) },
    fold: {
      height: (d, o) => low + 0.2 + (WIRE - low + 0.5 + lift) * soft((w - Math.abs(o)) / (w - 2.2)) + 0.95 * tri(d / (2 * p.bay)),
      spans: [[-w, w]],
      rows: 12,
      clear: (i) => i % 4 === 1,
    },
    wing: {
      height: (d, o) => low + 0.1 + (0.075 + lift * 0.02) * (Math.abs(o) - (p.back - 1.6)) ** 2,
      spans: [
        [-w - 0.9, -3.1],
        [3.1, w + 0.9],
      ],
      rows: 9,
      clear: (i, j, n, first) => (first ? j === n - 2 : j === 1) || (i % 8 === 4 && j > 1 && j < n - 2),
    },
    wave: {
      height: (d, o) => arch(low - 0.5, WIRE - low + 2.2 + lift)(d, o) + 0.6 * Math.sin(d * long + (1.4 * Math.abs(o)) / w),
      spans: [[-w, w]],
      rows: 14,
      clear: (i, j, n) => Math.floor(i / 2) % 4 === 1 && j > 1 && j < n - 2,
    },
    shed: {
      height: (d, o) => (Math.abs(o) < 4.4 ? WIRE + 0.55 + lift : low + 0.35 + 0.05 * (w - Math.abs(o))),
      spans: [
        [-w, -4.4],
        [-4.39, 4.39],
        [4.4, w],
      ],
      rows: 5,
      clear: (i, j) => i % 4 === 2 && j > 0 && j < 4,
      monitor: true,
    },
    tree: {
      height: (d, o) => WIRE + 0.4 + lift - 0.75 * tri(d / (2 * p.bay)) * soft((Math.abs(o) - 2) / 4) - 0.09 * Math.max(0, Math.abs(o) - 6),
      spans: [[-w, w]],
      rows: 14,
      clear: (i, j) => (i + j) % 7 === 0 || (i * 3 + j) % 11 === 5,
    },
  };
  return { kind: p.style.roof, w, ...kinds[p.style.roof] };
}
const measure = (p) => {
  const R = p.L + 1.6;
  const bays = Math.round((2 * R) / p.bay);
  return { R, bays, b: (2 * R) / bays };
};
/** covers the whole length; `coarse` leaves out all but the sheets */
export function* roof(k, p, r, { coarse = false } = {}) {
  const g = measure(p);
  for (const [n, span] of r.spans.entries()) {
    yield* sheets(k, p, r, span, n === 0, g, coarse);
    edges(k, p, r, span, g, coarse);
    yield;
    if (!coarse) yield* ribs(k, p, r, span, g);
  }
  if (r.monitor && coarse)
    for (const s of [-1, 1]) k.main.look({ lit: 0.6, rough: 0.2, grime: 0.05 }).wall(-g.R, g.R, s * 4.4, r.height(0, s * 4.5), r.height(0, 0), s, '#a9bdbc', p.bay * 2);
  else if (r.monitor) clerestory(k, p, r, g);
}
function* sheets(k, p, r, [o0, o1], first, { R, bays, b }, coarse) {
  const m = k.main;
  const { skin, soffit } = p.style;
  const rows = coarse ? Math.ceil(r.rows / 2) : r.rows;
  const piece = 6;
  for (let i = 0; i < bays; i += piece) {
    const n = Math.min(piece, bays - i);
    const nu = coarse ? n : n * 2;
    const at = (up) => (u, v) => {
      const [d, o] = [-R + (i + u * n) * b, o0 + (o1 - o0) * v];
      return [d, o, r.height(d, o) + up];
    };
    const open = (a, j) => r.clear(coarse ? (i + a) * 2 : i * 2 + a, coarse ? j * 2 : j, r.rows, first);
    m.look({ lit: 0, rough: 0.42, metal: 0.35, grime: 0.35 }).sheet(nu, rows, at(0.14), (a, j) => (open(a, j) ? null : skin));
    m.look({ lit: 0, rough: 0.15, metal: 0, grime: 0.2 }).sheet(nu, rows, at(0.14), (a, j) => (open(a, j) ? '#b9cdd0' : null));
    if (!coarse) {
      m.look({ lit: 1, rough: 0.55, grime: 0.06 }).sheet(nu, rows, at(0), (a, j) => (open(a, j) ? null : j % 5 === 2 ? tone(p) : soffit), -1);
      m.look({ lit: 0.8, rough: 0.4, grime: 0.04, clear: 0.95 }).sheet(nu, rows, at(0), (a, j) => (open(a, j) ? '#dcebec' : null), -1);
    }
    yield;
  }
}
const tone = (p) => (p.style.roof === 'tree' ? '#e3cf9d' : '#e2e5e4');
/** gutter boards along the sides and deep ribs in the colour of the line at both ends */
function edges(k, p, r, [o0, o1], { R, bays, b }, coarse) {
  const m = k.main;
  const step = coarse ? 2 : 1;
  for (const o of [o0, o1]) {
    if (r.monitor && Math.abs(o) < 5) continue;
    for (let i = 0; i < bays; i += step) {
      const [x, y] = [-R + i * b, -R + Math.min(bays, i + step) * b];
      m.look({ lit: 0.5, rough: 0.4, metal: 0.2, grime: 0.15 }).bar([x, o, r.height(x, o) + 0.08], [y, o, r.height(y, o) + 0.08], 0.34, p.colour, 0.16);
    }
  }
  const n = coarse ? 6 : 16;
  for (const e of [-1, 1]) {
    const P = Array.from({ length: n + 1 }, (_, i) => o0 + ((o1 - o0) * i) / n).map((o) => [e * (R + 0.05), o, r.height(e * R, o) - 0.06]);
    m.look({ lit: 0.7, rough: 0.35, metal: 0.2, grime: 0.12 });
    for (let i = 0; i < n; i++) m.bar(P[i], P[i + 1], 0.52, p.colour, 0.22);
  }
}
/** steel under the sheets */
function* ribs(k, p, r, [o0, o1], { R, bays, b }) {
  const m = k.main;
  const { steel } = p.style;
  const n = Math.max(6, Math.round((o1 - o0) / 1.7));
  const deep = r.kind === 'wing' || r.kind === 'shed' ? 0.34 : 0.26;
  for (let i = 0; i <= bays; i++) {
    const d = -R + i * b;
    const P = Array.from({ length: n + 1 }, (_, j) => o0 + ((o1 - o0) * j) / n).map((o) => [d, o, r.height(d, o) - deep / 2 - 0.02]);
    m.look({ lit: 1, rough: 0.4, metal: 0.25, grime: 0.08 });
    const heavy = i % 2 === 0;
    for (let j = 0; j < n; j++) m.bar(P[j], P[j + 1], heavy ? deep : 0.14, steel, heavy ? 0.13 : 0.08);
    if (i % 5 === 4) yield;
  }
  const lines = Math.max(2, Math.round((o1 - o0) / 2.9));
  const s = k.small.look({ lit: 1, rough: 0.4, metal: 0.25, grime: 0.08 });
  for (let j = 1; j < lines; j++) {
    const o = o0 + ((o1 - o0) * j) / lines;
    for (let i = 0; i < bays; i++) {
      const [x, y] = [-R + i * b, -R + (i + 1) * b];
      s.bar([x, o, r.height(x, o) - 0.09], [y, o, r.height(y, o) - 0.09], 0.1, steel, 0.07);
    }
  }
  yield;
}
/** the upright glass between the low and the high parts of a roof with a raised middle */
function clerestory(k, p, r, { R, bays, b }) {
  const m = k.main;
  for (const s of [-1, 1])
    for (let i = 0; i < bays; i++) {
      const [x, y] = [-R + i * b, -R + (i + 1) * b];
      const o = s * 4.4;
      const [lo, hi] = [r.height(x, s * 4.5) + 0.1, r.height(x, 0)];
      k.glass.look({ lit: 0.6, rough: 0.05, grime: 0, clear: 0.22 }).wall(x, y, o, lo, hi, -s, '#bcd4d3', 9);
      m.look({ lit: 1, rough: 0.4, metal: 0.25, grime: 0.08 }).box(x, o, lo - 0.3, 0.13, 0.13, hi - lo + 0.4, p.style.steel, '');
      m.bar([x, o, lo - 0.2], [y, o, lo - 0.2], 0.3, p.colour, 0.12);
      m.bar([x, o, hi - 0.05], [y, o, hi - 0.05], 0.22, p.style.steel, 0.12);
      m.bar([x, o, (lo + hi) / 2], [y, o, (lo + hi) / 2], 0.05, p.style.steel);
    }
}
/** columns along the backs of the platforms */
export function* columns(k, p, r) {
  const { R, bays, b } = measure(p);
  for (const s of [-1, 1]) {
    for (let i = 2; i < bays - 1; i += 2) {
      const d = -R + i * b;
      if (Math.abs(d) < p.L - 0.4) column(k, p, r, d, s, b);
    }
    yield;
  }
}
function column(k, p, r, d, s, b) {
  const m = k.main.look({ lit: 1, rough: 0.38, metal: 0.25, grime: 0.1 });
  const { steel, column: kind } = p.style;
  const o = s * (p.back - 0.36);
  const top = (dd, oo) => [d + dd, s * oo, r.height(d + dd, s * oo) - 0.16];
  const foot = [d, o, TOP];
  const inner = p.back - 3.2;
  const over = r.height(d, o);
  m.box(d, o, TOP, 0.52, 0.52, 0.06, '#6d7478', 't');
  if (kind === 'round') {
    m.look({ lit: 1, rough: 0.7, grime: 0.25 }).tube(d, o, TOP, 0.3, over - TOP - 0.1, '#cfccc3', 16);
    m.look({ lit: 1, rough: 0.38, metal: 0.25, grime: 0.1 }).tube(d, o, TOP + 1.2, 0.31, 0.24, p.colour, 16);
    m.bar([d, o, over - 1.2], top(0, inner), 0.16, steel);
  } else if (kind === 'vee') {
    for (const e of [-1, 1]) m.pipe([foot, [d + e * 0.5, o - s * 0.2, TOP + 1.9], top(e * b * 0.52, p.back - 1.9)], 0.13, steel, 8);
    m.pipe([foot, [d, o, over - 0.1]], 0.1, steel, 8);
  } else if (kind === 'lean') {
    const B = top(0, inner + 0.4);
    m.bar(foot, B, 0.42, steel, 0.24);
    m.bar([d, o - s * 0.9, (TOP * 2 + B[2]) / 3], top(0, p.back + 0.6), 0.2, steel, 0.16);
  } else if (kind === 'tree') {
    const h = Math.min(TOP + 2.9, over - 1.6);
    m.tube(d, o, TOP, 0.24, h - TOP, steel, 12, 0.18);
    for (const e of [-1, 1])
      for (const q of [p.back + 0.5, inner - 0.4]) {
        const end = top(e * b * 0.5, q);
        m.pipe([[d, o, h - 0.1], [d + e * 0.7, (o + s * q) / 2, h + (end[2] - h) * 0.62], end], 0.09, steel, 7); // prettier-ignore
      }
  } else {
    m.box(d, o, TOP, 0.26, 0.3, over - TOP - 0.1, steel, '');
    m.bar([d, o, TOP + 2.9], top(0, inner), 0.16, steel);
    m.bar([d, o, TOP + 2.9], top(0, p.back + 0.7), 0.1, steel);
  }
}
/** the beam with the lamps that runs over each platform, hung from the ribs */
export function* lamps(k, p, r) {
  const R = p.L - 1;
  for (const s of [-1, 1]) {
    const o = s * (p.edge + 2.6);
    const h = TOP + 3.2;
    k.main.look({ lit: 0.7, rough: 0.4, metal: 0.3, grime: 0.05 }).beam(-R, R, o, h, 0.26, 0.12, '#d9dddd', p.bay);
    for (let d = -R + 0.2; d < R - 1; d += p.bay / 2) k.glow.box(d + p.bay / 4, o, h - 0.045, p.bay / 2 - 0.55, 0.16, 0.045, '#fff4e0', 'b');
    for (let d = -R + 1; d < R; d += p.bay)
      k.small.look({ lit: 0.8, rough: 0.4 }).box(d, o, h + 0.12, 0.03, 0.03, Math.max(0.05, r.height(d, o) - h - 0.2), '#8b9296', '');
    yield;
  }
}
