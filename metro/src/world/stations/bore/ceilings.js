// The ceilings of the halls: a height for every place (d, o) between the side soffits, and what is hung or drawn on it.
import { TOP } from '../plan.js';

export const MID = 2.125; // half-width of the openings for the stairs
export const SIDE = 4.25; // from here to the platform doors the ceiling is flat and low
export const LOW = TOP + 3.3;
const mod = (a, n) => ((a % n) + n) % n;
const tri = (x) => Math.abs(mod(x, 2) - 1); // zigzag between 0 and 1, 1 at whole even numbers

/**
 * @typedef {Object} Ceiling
 * @property {(d: number, o: number) => number} height, @property {number} rows pieces across, @property {number} step metres of a piece along
 * @property {(i: number, j: number, d: number, o: number) => string} colour
 * @property {number[]} lamps distances of the lines of light from the middle
 */
/** @param {object} p plan of the hall, @returns {Ceiling} */
export function ceilingOf(p) {
  const [first, second] = p.theme.colours;
  const H = TOP + 4.3;
  const white = '#e7e8e6';
  const kinds = {
    lines: { height: () => H, rows: 6, step: 1.4, colour: (i, j) => (j === 2 || j === 3 ? '#cfd2d2' : i % 4 ? white : '#dcdedd'), lamps: [1.75, 4.95] },
    coffer: {
      // folded triangles between the columns, their faces in two tones
      height: (d, o) => H + 0.75 * tri(d / (p.pitch / 4)) * tri(o / 2.125),
      rows: 4,
      step: p.pitch / 4,
      colour: (i, j) => ((i + j) % 2 ? white : (i * 7 + j * 3) % 5 ? '#c9ced0' : second),
      lamps: [3.6, 4.95],
    },
    vault: {
      height: (d, o) => H + 1.0 * Math.sqrt(Math.max(0, 1 - (o / (SIDE + 0.05)) ** 2)),
      rows: 12,
      step: 2.8,
      colour: (i) => (i % 2 ? white : '#dfe0db'),
      lamps: [3.9, 4.95],
    },
    arches: {
      height: (d, o) => H - 0.2 + 1.3 * Math.sqrt(Math.max(0, 1 - (o / (SIDE + 0.05)) ** 2)),
      rows: 12,
      step: 2.8,
      colour: () => '#e6dcc6',
      lamps: [3.7, 4.95],
    },
    wave: { height: (d, o) => H + 0.35 + 0.42 * Math.sin(d * 0.28 + o * 0.35), rows: 6, step: 1.4, colour: () => white, lamps: [4.0, 4.95] },
    flare: { height: () => H + 0.5, rows: 4, step: 2.8, colour: () => '#f0eee8', lamps: [0.9, 4.95] },
  };
  return { kind: p.theme.ceiling, first, second, ...kinds[p.theme.ceiling] };
}
/** the ceiling surface between the side soffits; `holes` are stretches [from, to] where the stairs go up through its middle */
export function* ceilingSheet(k, p, c, holes) {
  const n = Math.ceil(p.L / c.step);
  const m = k.main.look({ lit: 1, rough: 0.5, grime: 0 });
  const hole = (i) => holes.some(([x, y]) => (i + 0.5) * c.step > x && (i + 0.5) * c.step < y);
  const bound = (i) => Math.max(-p.L, Math.min(p.L, i * c.step));
  for (let i = -n; i < n;) {
    let j = i + 1;
    while (j < n && hole(j) === hole(i) && j - i < 12) j++;
    const wide = hole(i) ? [[-SIDE, -MID], [MID, SIDE]] : [[-SIDE, SIDE]]; // prettier-ignore
    for (const [o0, o1] of wide) piece(m, c, i, j, bound, o0, o1);
    i = j;
    yield;
  }
}
function piece(m, c, i, j, bound, o0, o1) {
  const rows = Math.max(1, Math.round((c.rows * (o1 - o0)) / (2 * SIDE)));
  const first = Math.round((c.rows * (o0 + SIDE)) / (2 * SIDE));
  const at = (d, o) => [d, o, c.height(d, o)];
  if (c.kind === 'coffer') {
    for (let u = i; u < j; u++)
      for (let v = 0; v < rows; v++) {
        const [a, b, x, y] = [bound(u), bound(u + 1), o0 + ((o1 - o0) * v) / rows, o0 + ((o1 - o0) * (v + 1)) / rows];
        const [A, B, C, D] = [at(a, x), at(a, y), at(b, y), at(b, x)];
        // two flat triangles, so the folds stay sharp
        m.quad(A, B, C, C, c.colour(u, v + first));
        m.quad(A, C, D, D, c.colour(u + 1, v + first + 1));
      }
    return;
  }
  m.sheet(j - i, rows, (u, v) => at(bound(i) + (bound(j) - bound(i)) * u, o0 + (o1 - o0) * v), (a, b) => c.colour(a + i + 1000, b + first), -1); // prettier-ignore
}
/** what hangs below or runs along the ceiling over the clear stretch from a to b */
export function dress(k, p, c, a, b, holes) {
  const open = (d) => holes.some(([x, y]) => d > x - 0.3 && d < y + 0.3);
  const m = k.main;
  const inner = (d) => (open(d) ? MID : 0);
  if (c.kind === 'wave' || c.kind === 'lines') {
    // slats across
    const gap = c.kind === 'wave' ? 0.7 : p.pitch / 4;
    for (let d = a + gap / 2; d < b; d += gap)
      for (const s of [-1, 1]) {
        m.look({ lit: 0.85, rough: 0.5, grime: 0 });
        const [x, y] = [inner(d), SIDE];
        const n = c.kind === 'wave' ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const [p0, p1] = [x + ((y - x) * i) / n, x + ((y - x) * (i + 1)) / n];
          const drop = c.kind === 'wave' ? 0.16 : 0.03;
          m.bar(
            [d, s * p0, c.height(d, s * p0) - drop],
            [d, s * p1, c.height(d, s * p1) - drop],
            c.kind === 'wave' ? 0.24 : 0.04,
            c.kind === 'wave' ? (Math.floor(d / 6.3) % 3 ? '#f1f0ea' : c.second) : '#8f9596',
            0.07,
          );
        }
      }
  }
  if (c.kind === 'vault' || c.kind === 'arches') {
    const stone = c.kind === 'arches';
    const gap = stone ? p.pitch : p.pitch / 2;
    for (let d = Math.ceil((a - p.pitch / 2) / gap) * gap + p.pitch / 2; d < b; d += gap) {
      if (d < a || open(d)) continue;
      m.look({ lit: 0.95, rough: 0.6, grime: stone ? 0.1 : 0 });
      const N = 12;
      const P = Array.from({ length: N + 1 }, (_, i) => -Math.cos((i / N) * Math.PI) * SIDE).map((o) => [d, o, c.height(d, o) - 0.1]);
      for (let i = 0; i < N; i++) m.bar(P[i], P[i + 1], stone ? 0.34 : 0.14, stone ? '#cdb78f' : c.second, stone ? 0.6 : 0.16);
    }
  }
}
