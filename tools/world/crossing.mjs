// Long bridges over open water: the height map was measured by radar, which took the deck of such a bridge for a ridge of land.
const LEAST = 800; // metres: only a bridge this long is a crossing of a creek
const WIDE = 260; // metres from the bridge within which its echo can lie
const BESIDE = 340; // and how far out the ground is measured instead
const STEP = 20;

/** the stretches of bridge long enough, as points [x, y, along x, along y] */
function crossings(lines) {
  return lines.flatMap((l) => {
    const out = [];
    let run = [];
    for (let s = 0; s <= l.len; s += STEP) {
      if (s < l.len && l.flag(s) === 1) {
        const p = l.at(s, {});
        run.push([p.x, p.y, p.tx, p.ty]);
        continue;
      }
      if (run.length * STEP > LEAST) out.push(...run);
      run = [];
    }
    return out;
  });
}
/**
 * @param {import('../../src/sim/network.js').Line[]} lines
 * @param {(x: number, y: number) => number} elev the height map
 * @returns {(x: number, y: number) => number} the same without the echo of the bridges
 */
export function withoutBridges(lines, elev) {
  const deck = crossings(lines);
  return (x, y) => {
    const z = elev(x, y);
    let near = null;
    for (const p of deck) {
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      if (d < WIDE ** 2 && (!near || d < near.d)) near = { d, p };
    }
    if (!near) return z;
    const [px, py, tx, ty] = near.p;
    const side = (x - px) * ty - (y - py) * tx;
    const [left, right] = [-BESIDE, BESIDE].map((o) => elev(px + ty * o, py - tx * o));
    return Math.min(z, left + ((right - left) * (side + BESIDE)) / (2 * BESIDE));
  };
}
