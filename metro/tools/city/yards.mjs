// Heights of the tracks in the depots: level with the line where they leave it, then down to the ground as steeply as trains can climb.
const HOP = 12;
const FALL = 0.035;
const ON_LINE = 7; // metres from the middle of a line within which a depot track is still beside the running tracks
const BED = 0.75; // rail over the ground
const key = (p) => `${Math.round(p[0])},${Math.round(p[1])}`;

/** @param {number[][][]} tracks in metres, @param {(x: number, y: number) => number} ground, @param {(x: number, y: number) => {d: number, z: number}|null} line nearest running line. @returns {number[][][]} [x, y, z] */
export function yards(tracks, ground, line) {
  const T = tracks.map((d) => d.flatMap((p, i) => step(p, d[i + 1])));
  const Z = T.map((P) =>
    P.map((p) => {
      const l = line(...p);
      const g = ground(...p) + BED;
      return l && l.d < ON_LINE ? Math.max(l.z, g) : g;
    }),
  );
  const nodes = new Map();
  for (let round = 0; round < 40; round++) {
    let moved = false;
    T.forEach((P, t) => {
      const z = Z[t];
      const pull = (i, j) => {
        const low = z[j] - Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) * FALL;
        if (z[i] < low - 0.01) [z[i], moved] = [low, true];
      };
      for (const i of [0, P.length - 1]) z[i] = Math.max(z[i], nodes.get(key(P[i])) ?? -99);
      for (let i = 1; i < z.length; i++) pull(i, i - 1);
      for (let i = z.length - 2; i >= 0; i--) pull(i, i + 1);
      P.forEach((p, i) => nodes.set(key(p), Math.max(nodes.get(key(p)) ?? -99, z[i])));
    });
    if (!moved && round) break;
  }
  return T.map((P, t) => P.map((p, i) => [...p, Z[t][i]]));
}
function step(p, q) {
  if (!q) return [p];
  const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / HOP));
  return Array.from({ length: n }, (_, k) => p.map((v, c) => v + ((q[c] - v) * k) / n));
}
