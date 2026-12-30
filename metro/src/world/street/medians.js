// Planters and railings between the columns of a viaduct that stands on the median of a road.
const SPAN = [14, 45]; // metres between two columns with room for planters
export const BED = { len: 5.6, half: 0.95 };

/**
 * @param {object} line, @param {number[]} legs triples of decimetres: along the line, left, right column; 0, 0 = one column on the median
 * @param {{index: import('./roadside.js').RoadIndex, ground: (x: number, y: number) => number}} o
 * @returns {{kind: 'planter', x: number, y: number, z: number, yaw: number, tone: number}[]} beds within r metres of a place
 */
export function planters(line, legs, { index, ground }, x, y, r) {
  const out = [];
  const p = {};
  for (let i = 0; i + 5 < legs.length; i += 3) {
    if (legs[i + 1] || legs[i + 2] || legs[i + 4] || legs[i + 5]) continue;
    const [a, b] = [legs[i] / 10, legs[i + 3] / 10];
    if (b - a < SPAN[0] || b - a > SPAN[1]) continue;
    line.at((a + b) / 2, 1, 0, p);
    if (Math.hypot(p.x - x, p.y - y) > r) continue;
    const n = Math.floor((b - a - 5) / (BED.len + 0.5));
    for (let k = 0; k < n; k++) {
      line.at((a + b) / 2 + (k - (n - 1) / 2) * (BED.len + 0.5), 1, 0, p);
      if (!onMedian(index, p)) continue;
      out.push({ kind: 'planter', x: p.x, y: p.y, z: ground(p.x, p.y) + 0.1, yaw: Math.atan2(p.ty, p.tx), tone: ((i * 7 + k * 13) % 29) / 29 });
    }
  }
  return out;
}
/** beside a carriageway, but not on one: crossings stay free */
function onMedian(index, p) {
  for (const u of [-BED.len / 2, 0, BED.len / 2])
    for (const v of [-BED.half, BED.half]) {
      const [x, y] = [p.x + p.tx * u - p.ty * v, p.y + p.ty * u + p.tx * v];
      const road = index.at(x, y, 0.2);
      if (road && (!inMiddle(road, p) || index.at(x, y, 0.2, road))) return false;
    }
  return [-9, 9].some((v) => index.at(p.x - p.ty * v, p.y + p.tx * v, 2));
}
/** a two-way road that carries the viaduct keeps 1.5 m free on both sides of its middle */
function inMiddle(road, p) {
  if (!road.pier || road.one) return false;
  for (let i = 0; i + 1 < road.x.length; i++) {
    const [dx, dy] = [road.x[i + 1] - road.x[i], road.y[i + 1] - road.y[i]];
    const l = Math.hypot(dx, dy) || 1;
    const u = ((p.x - road.x[i]) * dx + (p.y - road.y[i]) * dy) / l;
    if (u < -1 || u > l + 1) continue;
    const v = Math.abs((p.y - road.y[i]) * dx - (p.x - road.x[i]) * dy) / l;
    if (v < 0.5) return true;
  }
  return false;
}
