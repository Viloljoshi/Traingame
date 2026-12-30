// Houses for the plots the map leaves empty, lined up with the nearest road. What is built where follows the character of each part of the city; the single houses are not surveyed.
const T = { HUT: 0, HUT2: 1, CHAWL: 2, SOCIETY: 3, SHOP: 4, TOWER: 5, SHED: 6 };
/** shares of slum, chawl, housing society, shops, towers, sheds by place: [x, y, radius in km, shares] on the map of the game */
const PARTS = [
  [-17, -17, 5, [0, 0.4, 0.3, 0.25, 0.05, 0]], // old town
  [-17.5, -10.5, 4, [0.12, 0.3, 0.22, 0.1, 0.24, 0.02]], // Worli, Prabhadevi, Dadar
  [-15.5, -6, 2.6, [0.62, 0.08, 0.14, 0.1, 0.04, 0.02]], // Dharavi, Mahim
  [-13, -4, 2.5, [0.2, 0.02, 0.2, 0.08, 0.45, 0.05]], // Bandra Kurla Complex
  [-13, 1.5, 3.5, [0.4, 0.05, 0.35, 0.1, 0.08, 0.02]], // Santacruz, Kurla
  [-14, 3, 4, [0.3, 0.03, 0.4, 0.1, 0.12, 0.05]], // Andheri, Ghatkopar
  [-9, -5.5, 4, [0.5, 0.05, 0.28, 0.08, 0.06, 0.03]], // Chembur, Mankhurd
  [-9, 3.5, 3.5, [0.36, 0.02, 0.3, 0.05, 0.2, 0.07]], // Vikhroli, Powai
  [-16, 10, 6, [0.26, 0.04, 0.46, 0.1, 0.13, 0.01]], // Goregaon to Dahisar
  [-2, 14, 5, [0.16, 0.04, 0.42, 0.1, 0.27, 0.01]], // Thane, Ghodbunder Road
  [-14, 20, 5, [0.08, 0.02, 0.7, 0.12, 0.08, 0]], // Mira Road, Bhayander
  [7, 20, 5, [0.2, 0.06, 0.3, 0.08, 0.02, 0.34]], // Bhiwandi
];
const ELSEWHERE = [0.12, 0.05, 0.56, 0.1, 0.12, 0.05];
const KINDS = ['slum', 'chawl', 'soc', 'shop', 'tower', 'shed'];
const PLANS = {
  slum: [],
  chawl: [
    [24, 11, 'CHAWL', 1.4],
    [15, 10, 'CHAWL', 1],
  ],
  soc: [
    [24, 15, 'SOCIETY', 2.4],
    [17, 13, 'SOCIETY', 1.8],
    [12, 11, 'SOCIETY', 1.2],
  ],
  shop: [
    [12, 14, 'SHOP', 0.2],
    [9, 11, 'SHOP', 0.2],
  ],
  tower: [
    [26, 24, 'TOWER', 5],
    [22, 19, 'TOWER', 3],
    [18, 14, 'SOCIETY', 2],
  ],
  shed: [
    [34, 22, 'SHED', 2],
    [20, 14, 'SHED', 1.5],
  ],
};
const HUTS = [
  [6.2, 5.6, 'HUT2', 0.25],
  [4.4, 4.4, 'HUT', 0.2],
];
const FRONT = 24; // metres from a road within which houses face it as shops
const PLOT = 95; // metres of ground with one character
const STEEP = 7.5;

export const hash = (a, b, c = 0) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function shares(x, y) {
  let best = 1;
  let res = ELSEWHERE;
  for (const [a, b, r, s] of PARTS) {
    const d = Math.hypot(x / 1000 - a, y / 1000 - b) / r;
    if (d < best) [best, res] = [d, s];
  }
  return res;
}
const kindAt = (mix, pick) => {
  let left = pick;
  return KINDS[mix.findIndex((v) => (left -= v) < 0)] || 'soc';
};
function height(type, r, r2, tone) {
  if (type === 'HUT') return 2.7 + r * 0.9;
  if (type === 'HUT2') return 5 + r * 1.6;
  const floors = { CHAWL: 3 + r * 2.2, SOCIETY: tone < 0.3 ? 7.5 + r * 1.5 : 4 + tone * 2.5 + r * 0.8, SHOP: 2 + r2 * 2.4, TOWER: 9 + r * r * 13, SHED: 2 }[type];
  return Math.floor(floors) * 3.1;
}
/**
 * @param {{taken: import('./raster.mjs').Raster, near: (x: number, y: number) => {d: number, an: number}|null, urban: (x: number, y: number) => number, away: (x: number, y: number) => number, ground: (x: number, y: number) => number}} o
 * @returns {number[][]} houses as [type, x, y, width, depth, height, angle, seed]
 */
export function fill([ix, iy], { taken, near, urban, away, ground }) {
  const res = [];
  const slope = (x, y) => Math.abs(ground(x + 9, y) - ground(x - 9, y)) + Math.abs(ground(x, y + 9) - ground(x, y - 9));
  for (let x = ix * 1000 + 3; x < ix * 1000 + 1000; x += 6)
    for (let y = iy * 1000 + 3; y < iy * 1000 + 1000; y += 6) {
      if (taken.get(x, y) || away(x, y) > 420) continue;
      const U = urban(x, y);
      const road = U > 0.05 ? near(x, y) : null;
      if (!road) continue;
      const [bx, by] = [Math.floor(x / PLOT), Math.floor(y / PLOT)];
      const [r, r2, tone] = [hash(x, y, 1), hash(x, y, 5), hash(bx, by, 7)];
      if (r > U * 1.5 || ground(x, y) < 1.4 || slope(x, y) > STEEP) continue;
      const kind = kindAt(shares(x, y), hash(bx, by, 3));
      const front = road.d < FRONT;
      const plans = [
        ...(front && r2 < 0.45 && kind !== 'tower' ? [[11, 12, 'SHOP', 0.2]] : []),
        ...PLANS[kind],
        ...(front && r2 < 0.5 ? [[8.5, 9, 'SHOP', 0.4]] : []),
        ...(kind === 'slum' ? HUTS : []),
      ];
      for (const [w0, d0, type, pad] of plans) {
        const [w, d] = [w0 * (0.88 + r * 0.24), d0 * (0.9 + r2 * 0.2)];
        const [c, s] = [Math.cos(road.an), Math.sin(road.an)];
        if (!taken.rect(x, y, w, d, c, s, pad)) continue;
        taken.fill(x, y, w, d, c, s);
        res.push([T[type], x, y, w, d, height(type, r, r2, tone), road.an, (tone + (r - 0.5) * 0.25 + 1) % 1]);
        break;
      }
    }
  return res;
}
