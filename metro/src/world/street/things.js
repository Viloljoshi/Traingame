// What stands on a piece of pavement: stalls, shelters, parked vehicles, boxes and banners. Always the same at the same place; nothing here draws.
// Across the pavement y counts from the kerb: below 0 over the edge of the road, where buses leave room, above 0 towards the houses.
import { rng } from '../../kit/random.js';
import { STEP } from './roadside.js';

const ISLAND = -6100; // south of this taxis wait instead of auto rickshaws, as in sim/traffic.js
const POST = 0.58; // the street lamps stand 0.7 m behind the kerb: what stands in front of them ends here
const BUS_EVERY = 430; // metres
const APART = 15; // metres kept from the middle of a junction
const END = 4; // metres kept from the end of a strip

/** length along the pavement, depth from y0 to y1, `back` = stands against the houses, `trade` = has hours, see numbers.js */
export const THINGS = {
  snack: { len: 2.1, y: [-0.36, POST], trade: 'snack' },
  chai: { len: 1.9, y: [-0.3, POST], trade: 'chai' },
  fruit: { len: 2.2, y: [-0.42, POST], trade: 'fruit' },
  veg: { len: 2.2, y: [-0.42, POST], trade: 'veg' },
  juice: { len: 2.3, y: [-0.36, POST], trade: 'juice' },
  coconut: { len: 2.1, y: [-0.4, POST], trade: 'coconut' },
  flowers: { len: 1.6, y: [-0.2, POST], trade: 'flowers' },
  tapri: { len: 1.5, y: [-1.05, -0.05], back: true, trade: 'tapri' },
  spread: { len: 1.8, y: [-1.15, -0.1], back: true, trade: 'veg' },
  shelter: { len: 6.2, y: [-1.32, 0], back: true, trade: 'bus' },
  stop: { len: 0.6, y: [0.1, 0.5], trade: 'bus' },
  bike: { len: 1.9 },
  scooter: { len: 1.75 },
  auto: { len: 2.7, deep: 1.32 },
  taxi: { len: 3.9, deep: 1.62 },
  hatch: { len: 3.8, deep: 1.72 },
  sedan: { len: 4.4, deep: 1.78 },
  suv: { len: 4.4, deep: 1.88 },
  feeder: { len: 1.3, y: [-0.55, -0.05], back: true },
  bins: { len: 1.5, y: [-0.75, -0.05], back: true },
  banner: { len: 3.4, y: [-0.2, -0.05], back: true },
  hoarding: { len: 1.2, y: [-0.7, -0.1], back: true },
  dog: { len: 0.9, y: [-0.75, -0.15], back: true },
  pots: { len: 2.4, y: [-0.42, -0.04], back: true },
  rail: { len: 2, y: [0.12, 0.2] },
  chat: { len: 1.3, y: [-0.6, -0.05], back: true, trade: 'chat' }, // two who stopped to talk
};
const CARTS = ['snack', 'chai', 'fruit', 'veg', 'juice', 'coconut', 'flowers'];
const CARS = ['hatch', 'hatch', 'hatch', 'sedan', 'sedan', 'suv', 'suv'];

/** where across the pavement something stands: [nearest the road, nearest the houses], from the kerb; null if there is no room */
export function bandOf(kind, { wide, room }) {
  const t = THINGS[kind];
  if (t.y) return t.back ? t.y.map((v) => v + wide) : t.y[0] >= -room ? t.y : null;
  const deep = t.deep;
  const out = Math.max(0.05, deep + 0.06 - room);
  return out > POST + 0.06 ? null : [out - deep, out];
}
/** angle to the road at which two-wheelers fit between the buses and the lamp posts, radians; 0 if they do not */
export function slant(room) {
  const s = (room + POST - 0.42) / 1.85;
  return s < 0.4 ? 0 : Math.asin(Math.min(0.93, s));
}
/** how likely each group is. @param {number} s 0..1 nearness of a station */
function mix({ s, room, wide, island, inner }) {
  const w = [
    ['bikes', slant(room) ? 3 + 2.5 * s : 0],
    [island ? 'taxis' : 'autos', bandOf(island ? 'taxi' : 'auto', { room, wide }) && !inner ? 0.7 + 3.6 * s : 0],
    ['cars', bandOf('hatch', { room, wide }) ? 3.4 - 1.4 * s : 0],
    ['carts', 1.9 + 3.4 * s],
    ['tapri', 0.75 + 0.4 * s],
    ['spread', 0.25 + 1.6 * s],
    ['feeder', 0.7],
    ['bins', 0.6],
    ['banner', 0.6],
    ['hoarding', wide > 2 ? 0.4 : 0.1],
    ['dog', 0.5],
    ['pots', 0.55],
    ['chat', 1.1 + 1.2 * s],
    ['rail', 0.5 + 0.9 * s],
  ];
  return w;
}
function choose(list, r) {
  let left = r * list.reduce((a, q) => a + q[1], 0);
  return list.find((q) => (left -= q[1]) < 0)?.[0] || list[0][0];
}
/** the things of a group: [kind, metres to the next one][] */
function group(name, R, s) {
  const many = (kinds, a, b, gap) => Array.from({ length: Math.round(a + R() * (b - a)) }, () => [kinds[Math.floor(R() * kinds.length)], gap()]);
  if (name === 'bikes') return many(['bike', 'bike', 'scooter'], 3, 9 + 7 * s, () => 0);
  if (name === 'autos') return many(['auto'], 1, 2 + 4 * s, () => 0.5 + R() * 0.7);
  if (name === 'taxis') return many(['taxi'], 1, 2 + 3 * s, () => 0.6 + R() * 0.7);
  if (name === 'cars') return many(CARS, 1, 6, () => 0.7 + R() * 0.9);
  if (name === 'carts') return many(CARTS, 1, 1.6 + 2.6 * s, () => 0.9 + R() * 0.9);
  if (name === 'rail') return many(['rail'], 5, 14, () => 0);
  if (name === 'spread') return many(['spread'], 1, 1 + 2 * s, () => 0.4);
  return [[name, 0]];
}
/** fills one piece */
class Row {
  /** @param {import('./roadside.js').Piece} piece, @param {{near: number, blocked: (x: number, y: number, r: number) => boolean}} o */
  constructor(piece, { near, blocked }) {
    Object.assign(this, { piece, blocked, R: rng(piece.key * 7919 + 11), s: Math.exp(-((near / 130) ** 2)), p: {} });
    this.island = piece.y[0] < ISLAND;
    this.lights = piece.road.lights.map(([i]) => piece.road.d[i]);
  }
  /** sample at which metre u of the strip lies when one walks with the houses on the left */
  index([a, b], u) {
    return this.piece.side > 0 ? a + u / STEP : b - u / STEP;
  }
  fits(i, len, [y0, y1]) {
    const { piece, p } = this;
    const half = len / 2 / STEP;
    const d = piece.d[Math.round(Math.max(0, Math.min(piece.n - 1, i)))];
    if (this.lights.some((l) => Math.abs(l - d) < APART + len / 2)) return false;
    for (let k = -1; k <= 1; k += len > 3 ? 0.5 : 1) {
      const j = i + k * half;
      if (j < 0 || j > piece.n - 1 || !piece.ok[Math.floor(j)] || !piece.ok[Math.ceil(j)]) return false;
      for (const y of [Math.max(0.15, y0 + 0.1), y1 - 0.1]) {
        piece.at(j, piece.kerb + y, p);
        if (this.blocked(p.x, p.y, 0.25)) return false;
      }
    }
    return true;
  }
  /** puts something down and leaves the way past it. @returns {object|null} */
  put(kind, i, band, len, turn = 0) {
    const { piece, R } = this;
    if (!band || !this.fits(i, len, band)) return null;
    const y = (band[0] + band[1]) / 2;
    const { x, y: north, z, yaw } = piece.at(i, piece.kerb + y, this.p);
    const t = { kind, i, x, y: north, z, yaw: yaw + turn, tone: R(), own: R(), trade: THINGS[kind].trade };
    piece.things.push(t);
    this.narrow(i, len, band, kind);
    return t;
  }
  narrow(i, len, [y0, y1], kind) {
    const { piece } = this;
    const { back, trade } = THINGS[kind];
    const [a, b] = [Math.floor(i - len / 2 / STEP - 0.3), Math.ceil(i + len / 2 / STEP + 0.3)];
    for (let k = Math.max(0, a); k <= Math.min(piece.n - 1, b); k++) {
      if (back) piece.hi[k] = Math.max(piece.kerb + 0.3, Math.min(piece.hi[k], piece.kerb + y0 - (trade ? 0.6 : 0.3)));
      else piece.lo[k] = Math.max(piece.lo[k], piece.kerb + y1 + (trade ? 0.72 : 0.3));
      if (piece.lo[k] > piece.hi[k]) {
        const only = back ? piece.hi[k] : Math.min(piece.lo[k], piece.kerb + piece.wide + 0.2);
        piece.lo[k] = piece.hi[k] = only;
      }
    }
  }
  /** a bus stop at regular distances, on the side where the buses run beside the pavement */
  buses(strip) {
    const { piece } = this;
    const { road } = piece;
    if (piece.way !== piece.side || road.length < 160) return;
    const shift = ((road.id * 97 + (piece.side > 0 ? 0 : 210)) % BUS_EVERY) + 40;
    for (let i = strip[0]; i <= strip[1]; i++) {
      const d = piece.d[i];
      if (i > strip[0] && Math.floor((d + shift) / BUS_EVERY) === Math.floor((piece.d[i - 1] + shift) / BUS_EVERY)) continue;
      if (i === strip[0]) continue;
      // the first place from here on that is free
      for (let k = 0; k < 20 && i + k <= strip[1]; k += 2) if (this.busStop(i + k)) break;
    }
  }
  busStop(i) {
    const kind = this.piece.wide > 2 ? 'shelter' : 'stop';
    return this.put(kind, i, bandOf(kind, this.piece), THINGS[kind].len) || (kind === 'shelter' && this.put('stop', i, bandOf('stop', this.piece), 0.6));
  }
  taken(i, len) {
    return this.piece.things.some((t) => Math.abs(t.i - i) * STEP < (THINGS[t.kind].len + len) / 2 + 0.6);
  }
  fill(strip) {
    const { R, s, piece, island } = this;
    const long = (strip[1] - strip[0]) * STEP;
    const list = mix({ s, room: piece.room, wide: piece.wide, island, inner: piece.way !== piece.side });
    for (let u = END + R() * 8; u < long - END;) {
      const name = choose(list, R());
      u = this.lay(strip, name, u, long) + 1.5 + R() ** 1.7 * (24 - 15 * s);
    }
  }
  /** lays one group from metre u on. @returns {number} where it ends */
  lay(strip, name, u, long) {
    const { R, piece, s } = this;
    const angle = name === 'bikes' ? slant(piece.room) : 0;
    for (const [kind, gap] of group(name, R, s)) {
      const len = angle ? 0.72 / Math.sin(angle) : THINGS[kind].len;
      if (u + len > long - END) return u;
      const i = this.index(strip, u + len / 2);
      const band = angle ? [-piece.room + 0.05, POST] : bandOf(kind, piece);
      const lean = angle ? angle + (R() - 0.5) * 0.14 : kind === 'dog' ? R() * 6 : (R() - 0.5) * 0.05;
      if (!this.taken(i, len)) this.put(kind, i, band, len, lean);
      u += len + gap;
    }
    return u;
  }
}
/**
 * Puts everything on one surveyed piece of pavement.
 * @param {import('./roadside.js').Piece} piece, @param {{near: number, blocked: (x: number, y: number, r: number) => boolean}} o near: metres to a station;
 *   blocked: something of the town stands within r of a place
 */
export function furnish(piece, o) {
  const row = new Row(piece, o);
  for (const strip of piece.strips) row.buses(strip);
  for (const strip of piece.strips) row.fill(strip);
  return piece.things;
}
