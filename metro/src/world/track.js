// Rails on concrete plinths, crossovers and buffer stops.
export const GAUGE = 0.755; // from the middle of the track to the middle of a rail
const HEADW = 0.036;
const RAIL = 0.17;
export const BED = -0.42; // top of the slab under the rail head
const PLINTH = 0.36;
const STEEL = ['#4a3527', '#b9bcc0', '#4a3527'];

/** both rails of a track; `track` is the offset of its middle as [k, c] */
function pair(m, S, [k, c], dark) {
  const bed = dark ? m.bedDark : m.bed;
  const from = bed.p.length / 3;
  for (const e of [-GAUGE, GAUGE]) {
    const o = c + e;
    const high = (s, h) => (h === BED ? h : h - (s.cant || 0) * e); // the outer rail of a curve stands higher
    m.steel.loft(
      S,
      [
        [k, o + HEADW, -RAIL],
        [k, o + HEADW, 0],
        [k, o - HEADW, 0],
        [k, o - HEADW, -RAIL],
      ].reverse(),
      STEEL,
      { high },
    );
    bed.loft(S, [[k, o - PLINTH, -RAIL - 0.02], [k, o + PLINTH, -RAIL - 0.02]], '#ffffff', { u: [0, 1], v: 1.3, high }); // prettier-ignore
    const side = [
      [k, o + PLINTH, -RAIL - 0.02],
      [k, o + PLINTH, BED],
    ];
    bed.loft(S, side, '#c9c7bf', { u: [0, 0.1], v: 1.3, high });
    bed.loft(S, side.map(([a, , h]) => [a, o - PLINTH, h]).reverse(), '#c9c7bf', { u: [0, 0.1], v: 1.3, high });
  }
  if (dark) lit(bed, from);
}
/** tells the hand-painted light how far each new point is from a lamp */
export function lit(q, from, d = null) {
  q.along ??= [];
  const n = q.p.length / 3;
  for (let i = q.along.length; i < from; i++) q.along[i] = 0.5;
  for (let i = from; i < n; i++) q.along[i] = d ?? (q.u[i * 2 + 1] * 1.3) / 12;
}
export function rails(m, S, kind) {
  for (const k of [1, -1]) pair(m, S, [k, 0], kind === 'bore');
}
/** two tracks crossing one another behind the last station, so that a train can come back on the other side */
export function crossover(m, line, end, a, b) {
  const { from, to } = line.turnback(end);
  const [lo, hi] = [Math.min(from, to), Math.max(from, to)];
  if (hi < a || lo > b) return;
  const [s0, s1] = [Math.max(a, lo), Math.min(b, hi)];
  const n = Math.max(2, Math.round((s1 - s0) / 3));
  for (const way of [1, -1]) {
    const S = Array.from({ length: n + 1 }, (_, i) => {
      const s = s0 + ((s1 - s0) * i) / n;
      const p = line.at(s, 1, line.crossing(end, s) * way);
      return { ...p, half: 0, cant: 0, d: s, z: p.z + 0.002 * way };
    });
    pair(m, S.map((p, i) => turned(S, p, i)), [0, 0], line.kindAt(from) === 'bore'); // prettier-ignore
  }
}
const turned = (S, p, i) => {
  const [a, b] = [S[Math.max(0, i - 1)], S[Math.min(S.length - 1, i + 1)]];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { ...p, tx: (b.x - a.x) / l, ty: (b.y - a.y) / l };
};
export function buffers(m, line, end, a, b) {
  const s = end > 0 ? line.length - 3 : 3;
  if (s < a || s > b) return;
  for (const side of [1, -1]) {
    const p = line.at(s, 1, side);
    const yaw = Math.atan2(p.ty, p.tx);
    m.solid.box(p.x, p.y, p.z - 0.4, 1.4, 2.4, 1.1, yaw, '#8d8a83');
    m.solid.box(p.x - p.tx * end * 0.8, p.y - p.ty * end * 0.8, p.z + 0.55, 0.3, 2.3, 0.45, yaw, '#c62f25');
    m.glow.box(p.x - p.tx * end * 0.97, p.y - p.ty * end * 0.97, p.z + 1.15, 0.08, 0.22, 0.22, yaw, '#ff2a1a');
  }
}
