// Under the ground: one bored tube for each track, open cuttings at the portals, and the wider hall in which trains change direction.
import { BED, lit } from './track.js';
import { LAMPS } from './guidemats.js';

export const RADIUS = 2.75;
export const AXIS = 1.75; // middle of the tube above the rail
const SIDES = 18;
const EVERY = LAMPS;
const GREY = '#ffffff';

/** both tubes with everything that is fixed inside them */
export function bore(m, S, line) {
  for (const k of [1, -1]) {
    tube(m, S, k);
    inside(m, S, k);
  }
  things(m, S, line);
}
/** remembers for the painted light where along the row of lamps the new points are */
const mark = (q, from, S, per) => {
  q.along ??= [];
  for (let i = q.along.length; i < from; i++) q.along[i] = 0.5;
  for (let i = from; i < q.p.length / 3; i++) q.along[i] = S[Math.floor((i - from) / 2) % per].d / EVERY;
};
function tube(m, S, k) {
  const ring = Array.from({ length: SIDES + 1 }, (_, i) => {
    const a = (i / SIDES) * 2 * Math.PI - Math.PI / 2;
    return [k, Math.cos(a) * RADIUS, AXIS + Math.sin(a) * RADIUS];
  });
  const from = m.lining.p.length / 3;
  m.lining.loft(S, ring, GREY, { u: ring.map((_, i) => i / SIDES), v: LAMPS });
  mark(m.lining, from, S, S.length);
}
const shape = (m, S, k, pts, hex) => {
  const from = m.inner.p.length / 3;
  m.inner.loft(S, pts.map(([c, h]) => [k, c, h]), hex); // prettier-ignore
  mark(m.inner, from, S, S.length);
};
function inside(m, S, k) {
  const inner = -k; // the evacuation path runs on the side of the other tube, where the cross passages are
  shape(m, S, k, [[-1.62, BED], [1.62, BED]], '#77766f'); // prettier-ignore
  shape(m, S, k, [[inner * 1.72, BED], [inner * 1.72, 0.92], [inner * 2.66, 0.92]], ['#8a8982', '#9b9a92']); // prettier-ignore
  shape(m, S, k, [[inner * 2.5, 1.95], [inner * 2.5, 2.0]], '#d7b13a'); // prettier-ignore
  for (const h of [0.75, 1.15, 1.55, 2.6]) shape(m, S, k, [[-inner * 2.5, h], [-inner * 2.32, h], [-inner * 2.32, h + 0.12]], '#33363a'); // prettier-ignore
  shape(m, S, k, [[-inner * 2.42, 2.1], [-inner * 2.36, 2.16]], '#7d2f25'); // prettier-ignore
  // rigid contact rail under the crown
  shape(m, S, k, [[-0.05, 4.18], [-0.05, 4.05], [0.05, 4.05], [0.05, 4.18], [-0.05, 4.18]], '#a7a9a6'); // prettier-ignore
}
/** lamps, brackets, signs, passages */
function things(m, S, line) {
  const [a, b] = [S[0].d, S.at(-1).d];
  for (let n = Math.ceil(a / 6); n * 6 < b; n++) {
    const s = n * 6;
    for (const k of [1, -1]) {
      const p = line.at(s, 1, k);
      const yaw = Math.atan2(p.ty, p.tx);
      const at = (c) => [p.x - p.ty * c, p.y + p.tx * c];
      const inner = -k;
      if (n % 2 === 1) m.glow.box(...at(inner * 2.05), p.z + 3.42, 1.25, 0.1, 0.09, yaw, '#fff6dc');
      const from = m.inner.p.length / 3;
      m.inner.box(...at(0), p.z + 4.12, 0.1, 0.5, 0.3, yaw, '#6d6f70');
      if (n % 10 === 5) m.inner.box(...at(-inner * 2.36), p.z + 0.2, 0.7, 0.3, 1.5, yaw, '#8b2f24');
      lit(m.inner, from, s / EVERY);
      if (n % 10 === 0) m.glow.box(...at(inner * 2.52), p.z + 2.3, 0.62, 0.05, 0.24, yaw, '#1fae5b');
      if (n % 16 === 8) m.glow.box(...at(-inner * 2.45), p.z + 2.95, 0.2, 0.06, 0.12, yaw, '#3aa0ff');
      if (n % 42 === 21) door(m, at, p, yaw, inner, s);
    }
  }
}
function door(m, at, p, yaw, inner, s) {
  const from = m.inner.p.length / 3;
  m.inner.box(...at(inner * 2.6), p.z + 0.92, 1.5, 0.12, 2.1, yaw, '#6f8a93');
  lit(m.inner, from, s / EVERY);
  m.glow.box(...at(inner * 2.5), p.z + 3.05, 1.0, 0.05, 0.2, yaw, '#1fae5b');
}
/** the hall is a little wider than the trackways of the station: its walls turn in to meet theirs */
function jambs(m, s, w) {
  for (const k of [1, -1]) {
    const o = k * (s.half + w - 0.35);
    m.solid.box(s.x - s.ty * o, s.y + s.tx * o, s.z + BED, 0.3, 1.1, 4.7 - BED, Math.atan2(s.ty, s.tx), '#6f6f69');
  }
}
/** rectangular hall behind an underground terminus, wide enough for both tracks and the crossover */
export function cavern(m, S) {
  const from = m.inner.p.length / 3;
  const w = 3.1;
  m.inner.loft(
    S,
    [
      [1, w, BED],
      [1, w, 4.7],
      [-1, -w, 4.7],
      [-1, -w, BED],
      [1, w, BED],
    ],
    ['#a3a39c', '#96968f', '#a3a39c', '#77766f'],
  );
  mark(m.inner, from, S, S.length);
  jambs(m, S[0], w);
  jambs(m, S.at(-1), w);
  for (const s of S) {
    if (Math.floor(s.d / 6.25) % 2) continue;
    const yaw = Math.atan2(s.ty, s.tx);
    m.glow.box(s.x, s.y, s.z + 4.55, 1.3, 0.16, 0.08, yaw, '#fff6dc');
  }
}
/** open cutting between walls; its rim covers the edge of the hole in the ground. Ends at a portal where the tubes begin */
export function trough(m, S) {
  const w = 3.0;
  const rim = (s, h) => (h > 50 ? s.ground - s.z + 0.9 : h > 40 ? s.ground - s.z + 0.12 : h);
  m.solid.loft(
    S,
    [
      [1, w + 9, 45],
      [1, w + 0.35, 45],
      [1, w + 0.35, 60],
      [1, w, 60],
      [1, w, BED],
      [-1, -w, BED],
      [-1, -w, 60],
      [-1, -w - 0.35, 60],
      [-1, -w - 0.35, 45],
      [-1, -w - 9, 45],
    ].reverse(),
    ['#7b776b', '#aeaba2', '#b8b5ac', '#a19f97', '#88867f', '#a19f97', '#b8b5ac', '#aeaba2', '#7b776b'],
    { high: rim },
  );
  for (const [s, dir] of [
    [S[0], -1],
    [S.at(-1), 1],
  ])
    if (s.z - s.ground < -5.2) portal(m, s, dir);
}
/** wall with two round openings */
function portal(m, s, dir) {
  const yaw = Math.atan2(s.ty, s.tx);
  const top = s.ground - s.z + 1.4;
  const n = 20;
  for (const k of [1, -1]) {
    const mid = k * s.half;
    const [lo, hi] = k > 0 ? [0, s.half + 3.4] : [-s.half - 3.4, 0];
    const at = (c, h) => [s.x - s.ty * c, s.y + s.tx * c, s.z + h];
    for (let i = 0; i < n; i++) {
      const p = [i, i + 1].map((q) => {
        const a = (q / n) * 2 * Math.PI;
        const [c, h] = [Math.cos(a), Math.sin(a)];
        const far = Math.min(c > 0 ? (hi - mid) / c : c < 0 ? (lo - mid) / c : 1e9, h > 0 ? (top - AXIS) / h : h < 0 ? (AXIS - BED) / -h : 1e9);
        return [at(mid + c * RADIUS, AXIS + h * RADIUS), at(mid + c * Math.max(far, RADIUS), AXIS + h * Math.max(far, RADIUS))];
      });
      const quad = [p[0][0], p[0][1], p[1][1], p[1][0]];
      m.solid.quad(...(dir > 0 ? quad.toReversed() : quad), '#b1aea5');
    }
  }
  m.solid.box(s.x, s.y, s.z + top, 0.5, s.half * 2 + 6.8, 0.35, yaw, '#c4c1b7');
}
