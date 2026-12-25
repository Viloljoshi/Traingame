// The sidings of public/data/yards.json as tracks the scenery can be built from. No drawing here, so it can be tested on its own.

/** @typedef {{x: number, y: number, z: number, tx: number, ty: number, d: number}} Point map metres, direction of the track, metres from its start */
/** @typedef {{id: string, code: string, holds: string, source: string, from: string, to: string, stand: number[]|null, cars: number, clear: number[], len: number, P: Point[]}} Siding */

const HOP = 60; // pieces of the lookup longer than this would be missed by it

/** @returns {Siding[]} */
export function sidings(data) {
  return data.yards.flatMap((yard) => yard.tracks.map((t) => ({ ...t, code: yard.code, source: yard.source, ...points(t.p) })));
}
function points(p) {
  const Q = [];
  for (let i = 0; i < p.length; i += 3) Q.push([p[i] / 10, p[i + 1] / 10, p[i + 2] / 10]);
  let d = 0;
  const P = Q.map(([x, y, z], i) => {
    if (i) d += Math.hypot(x - Q[i - 1][0], y - Q[i - 1][1]);
    const [a, b] = [Q[Math.max(0, i - 1)], Q[Math.min(Q.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x, y, z, tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, d };
  });
  return { P, len: d };
}
/** place on a siding, `s` metres from its first point */
export function placeOn({ P }, s) {
  let i = 0;
  while (i < P.length - 2 && P[i + 1].d < s) i++;
  const [a, b] = [P[i], P[i + 1]];
  const f = (s - a.d) / (b.d - a.d || 1);
  const mix = (k) => a[k] + (b[k] - a[k]) * f;
  return { x: mix('x'), y: mix('y'), z: mix('z'), tx: mix('tx'), ty: mix('ty'), d: s };
}
/** tells the lookup of tracks about the sidings, so that banks, masts and plants keep off them as they do off the running lines */
export function enter(index, list) {
  const found = [];
  for (const t of list)
    for (let i = 1; i < t.P.length; i++) {
      const [a, b] = [t.P[i - 1], t.P[i]];
      if (b.d - a.d > HOP) continue;
      let near = { d: 14, flag: 0 };
      index.near((a.x + b.x) / 2, (a.y + b.y) / 2, 14, (d, z, q) => {
        if (d < near.d && q.flag < 2) near = { d, flag: q.flag };
      });
      a.over = near.flag === 1; // beside a bridge a siding is carried over as well
      found.push([a, b, near.flag]);
    }
  for (const [a, b, flag] of found) index.add(a, b, flag, null, 0);
}
/** middle and heading of every vehicle standing on a siding: [{x, y, z, dx, dy, dz}] */
export function standing(t, carLen) {
  if (!t.stand) return [];
  const n = Math.min(t.cars, Math.floor((t.stand[1] - t.stand[0] + 6) / carLen));
  return Array.from({ length: n }, (_, i) => {
    const s = t.stand[0] + (i + 0.5) * carLen;
    const [a, b] = [placeOn(t, s - carLen / 2 + 3), placeOn(t, s + carLen / 2 - 3)];
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l, dz: (b.z - a.z) / l };
  });
}
