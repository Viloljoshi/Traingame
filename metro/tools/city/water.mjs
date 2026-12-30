// Rivers, creeks, tanks and drains of the map, cut into the scenery tiles they cross, each point with the height of its water.
const HOP = 22; // metres between points along a river
const RIM = 15; // water this far outside a tile still shapes its banks
const TIDE = 0.1; // height of the sea
const SEA = 0.7; // water found lower than this is tidal

/** widths in metres where the map gives none; the named ones were measured on satellite pictures or follow the mapped banks downstream */
const WIDE = { river: 26, stream: 6, canal: 8, drain: 3.5 };
const KNOWN = {
  204366005: 28, // Waldhuni at Ulhasnagar
  44363584: 85, // Ulhas
  204365993: 260, // Thane Creek
  204366002: 180,
  802274896: 700, // Vasai Creek
  344507469: 60,
  344507509: 55, // Sopara Creek
  204352191: 32, // Mithi
  56672631: 24, // Patalganga at Khopoli
  82511834: 30,
  204352227: 70, // Kalu
  306165659: 75, // Bhatsa
  50910538: 45,
};
export const widthOf = (e) => parseFloat(e.tags.width) || KNOWN[e.id] || WIDE[e.tags.waterway] || 4;

/** points about HOP metres apart */
export function resample(P, hop = HOP) {
  const out = [P[0]];
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / hop));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
/** water never runs uphill: the lowest ground so far, eased, a little below the banks */
export function levels(P, height) {
  const raw = P.map(([x, y]) => height(x, y));
  const soft = raw.map((_, i) => {
    const near = raw.slice(Math.max(0, i - 6), i + 7);
    return near.reduce((a, b) => a + b, 0) / near.length;
  });
  let low = Infinity;
  return soft.map((v, i) => {
    low = Math.min(low, v - 0.6, raw[i] - 0.4);
    return low < SEA ? TIDE : low;
  });
}
/** the part of a polygon inside a box; points may carry more numbers than x and y, which are carried along */
export function clip(P, x0, y0, x1, y1) {
  const cut = (Q, axis, lim, sign) => {
    const out = [];
    for (let i = 0; i < Q.length; i++) {
      const [a, b] = [Q[i], Q[(i + 1) % Q.length]];
      const [da, db] = [(a[axis] - lim) * sign, (b[axis] - lim) * sign];
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) out.push(a.map((v, k) => v + ((b[k] - v) * da) / (da - db)));
    }
    return out;
  };
  return [
    [0, x0, 1],
    [0, x1, -1],
    [1, y0, 1],
    [1, y1, -1],
  ].reduce((Q, [axis, lim, sign]) => (Q.length ? cut(Q, axis, lim, sign) : Q), P);
}
/**
 * @param {{P: number[][], w: number}[]} rivers centre lines, running downhill @param {number[][][]} pools outlines
 * @param {{size: number, height: (x: number, y: number) => number, wet: (x: number, y: number) => boolean}} land
 * @returns {{into: (ix: number, iy: number) => {w: number, P: number[][]}[]}} water of one tile: `w` 0 for an outline, else the width; points [x, y, z]
 */
export function waters(rivers, pools, { size, height, wet }) {
  const runs = rivers.map(({ P, w }) => {
    const Q = resample(P);
    const Z = levels(Q, height);
    return { w, P: Q.map(([x, y], i) => [x, y, Z[i]]) };
  });
  const flow = new Map();
  const cell = (v) => Math.floor(v / 300);
  for (const r of runs)
    if (r.w > 5)
      for (const p of r.P) {
        const k = `${cell(p[0])}_${cell(p[1])}`;
        if (!flow.has(k)) flow.set(k, []);
        flow.get(k).push(p);
      }
  const levelAt = (x, y) => {
    let [d, z] = [600, null];
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        for (const p of flow.get(`${cell(x) + i}_${cell(y) + j}`) || []) {
          const q = Math.hypot(p[0] - x, p[1] - y);
          if (q < d) [d, z] = [q, p[2]];
        }
    return z;
  };
  const filled = pools.map((P) => {
    const ground = Math.min(...P.map(([x, y]) => height(x, y))) - 0.4;
    const still = ground < SEA ? TIDE : ground;
    return P.map(([x, y]) => [x, y, levelAt(x, y) ?? still]);
  });
  const boxes = [...runs, ...filled.map((P) => ({ w: 0, P }))].map((r) => {
    const m = r.w / 2 + RIM;
    const [X, Y] = [r.P.map((p) => p[0]), r.P.map((p) => p[1])];
    const low = (V) => V.reduce((a, b) => Math.min(a, b), Infinity) - m;
    const high = (V) => V.reduce((a, b) => Math.max(a, b), -Infinity) + m;
    return { ...r, m, x0: low(X), x1: high(X), y0: low(Y), y1: high(Y) };
  });
  const into = (ix, iy) => {
    const [x0, y0] = [ix * size, iy * size];
    const out = [];
    for (const r of boxes) {
      if (r.x1 < x0 || r.x0 > x0 + size || r.y1 < y0 || r.y0 > y0 + size) continue;
      if (!r.w) {
        const P = clip(r.P, x0 - RIM, y0 - RIM, x0 + size + RIM, y0 + size + RIM);
        if (P.length > 2) out.push({ w: 0, P });
        continue;
      }
      const inBox = ([x, y]) => x > x0 - r.m && x < x0 + size + r.m && y > y0 - r.m && y < y0 + size + r.m;
      const keep = r.P.map((p) => inBox(p) && !(r.w > 5 && wet(p[0], p[1])));
      for (let i = 0; i < r.P.length;) {
        if (!keep[i]) {
          i++;
          continue;
        }
        let j = i;
        while (j + 1 < r.P.length && keep[j + 1]) j++;
        const P = r.P.slice(Math.max(0, i - 1), Math.min(r.P.length, j + 2));
        if (P.length > 1) out.push({ w: r.w, P });
        i = j + 1;
      }
    }
    return out;
  };
  return { into };
}
