// Sandhurst Road: the Harbour platforms on the viaduct of 1921, a storey above those of the main line. Each storey is planned as a station of its own.
import { round } from '../station_plan.mjs';

const RUN = 18.4; // metres a stair needs to come down to the street
const WIDE = 2.6;
const DOWN = 0.75; // metres from the rails down to the street

/** is there room for a stair between the tracks below, and no pillar of the platform in it */
function room(below, x, y) {
  return below.clearance(x, y, -99, 999) > 2.6;
}
/** the stairs from the back of a platform down to the street, one towards each end where the main line leaves room */
function stairs(deck, below, level, colour) {
  const place = (d, way) => {
    const [r, e] = [deck.row(d), deck.row(d + way * RUN)];
    const o = r.w + WIDE / 2 + 0.3;
    const [a, b] = [deck.point(d, o), deck.point(d + way * RUN, e.w + WIDE / 2 + 0.3)];
    for (let i = 0; i <= 12; i++)
      for (const s of [-1.5, 0, 1.5]) {
        const [x, y] = [a[0] + ((b[0] - a[0]) * i) / 12 + r.rx * s, a[1] + ((b[1] - a[1]) * i) / 12 + r.ry * s];
        if (!room(below, x, y)) return null;
      }
    return { g: [...a, ...b].map((v) => round(v)), w: WIDE, z: round(r.z), y: round(level(...b) - DOWN), c: colour, r: 1 };
  };
  const from = (list, way) => list.map((d) => place(d, way)).find(Boolean);
  const half = Array.from({ length: 20 }, (_, i) => 6 + i * 5);
  return [from(half.map((d) => -d), -1), from(half, 1)].filter(Boolean); // prettier-ignore
}
/** pillars in pairs under a platform, where no train below is in the way */
function legs(deck, below) {
  const out = [];
  for (let d = deck.from + 3; d < deck.to - 1; d += 1.5) {
    if (out.length && d - out.at(-1).d < 9) continue;
    const pair = [0.8, deck.row(d).w - 0.8].map((o) => deck.point(d, o));
    if (pair.every(([x, y]) => below.clearance(x, y, -99, 999) > 2.75)) out.push({ d, p: pair.flat() });
  }
  return out.flatMap((v) => v.p.map((e) => round(e)));
}
/**
 * The upper storey as an entry of public/data/station_looks.json.
 * @param {object} q the site as tools/build_station_looks.mjs sees it
 * @param {import('../../src/world/trackIndex.js').TrackIndex} below the tracks of the main line
 */
export function highLevel(q, below) {
  const level = (x, y) => {
    let best = null;
    below.near(x, y, 90, (d, z) => (best = !best || d < best.d ? { d, z } : best));
    return best?.z ?? q.rail0 - 7.3;
  };
  const decks = q.decks.filter(Boolean);
  const down = decks.flatMap((deck) => stairs(deck, below, level, '#8d6650'));
  const site = down.flatMap((s) => {
    const [a, b, c, d] = s.g;
    return [round((a + c) / 2, 10), round((b + d) / 2, 10), round(Math.atan2(d - b, c - a), 1e3), 21, s.w + 1.6, 0, round(s.y + DOWN, 10)];
  });
  return {
    at: [round(q.s.x, 10), round(q.s.y, 10), round(level(q.s.x, q.s.y))],
    look: q.style,
    harbour: true,
    high: q.decks.map((deck) => (deck ? legs(deck, below) : [])),
    others: [],
    roofs: [],
    halls: [],
    bridges: [],
    stairs: down,
    lifts: [],
    builds: [],
    site,
  };
}
