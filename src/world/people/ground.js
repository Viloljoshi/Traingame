// One platform as the people on it know it: how wide it is, what stands in the way, where the stairs are and where one can wait.
// `d` runs along the platform away from Mumbai, `o` across it from the edge of its first track.
import { rng } from '../../sim/random.js';
import { STEP } from '../platformShape.js';

/** nobody comes nearer to an edge than this, unless they are going through a door */
export const KEEP = 0.42;
const BODY = 0.19; // half the depth of a person, for walls and pillars
const ELBOW = 0.55; // from somebody on a bench to the nearest place to stand
const BRIDGE = 7.52; // from the platform up to the footbridge
const OPEN = /^(SHLU|PDI|KLY|DLV|LWJ|KE|OMB|THS|ATG|BVS|KDV)$/; // stations with a short roof
const BUFFER = /^(CSMT|CCG)$/; // stations left by the end of the platform, not over a bridge
export const CONCOURSE = 14; // metres one can walk on beyond the buffers

/** the roof posts, benches, stalls and boards that stations.js puts on a platform, as boxes [d, o, half length, half width] */
function furniture(isl, code) {
  const { rows, from, to } = isl;
  const half = (to - from) / 2;
  const mid = rows[rows.length >> 1];
  const wide = mid.w > 4.2;
  const cover = OPEN.test(code) ? 0.3 : 0.72;
  const c = (r) => (isl.two ? r.w / 2 : Math.min(r.w - 0.8, 4.6));
  const out = [];
  const seats = [];
  rows.forEach((r, i) => {
    const far = Math.abs(r.d - (from + to) / 2);
    if (i === 1 || i === rows.length - 2) for (const s of [-1.5, 1.5]) out.push([r.d, c(r) + s, 0.1, 0.1]);
    if (far > half * cover) {
      if (i % 6 === 3 && far < half - 6) out.push([r.d, c(r), 0.1, 0.1]);
      return;
    }
    if (i % 2 === 0) out.push([r.d, c(r), 0.16, 0.16]);
    if (wide && i % 8 === 4) {
      out.push([r.d, c(r), 1.3, 0.45]);
      for (const x of [-0.95, -0.32, 0.32, 0.95]) for (const s of [-1, 1]) seats.push({ d: r.d + x, o: c(r) + s * 0.3, s });
    }
    if (wide && (i === 14 || i === rows.length - 17)) out.push([r.d, c(r), 1.72, Math.min(2.2, r.w - 2.6) / 2 + 0.02]);
  });
  for (const reach of [128, 159.5]) for (const s of [-1, 1]) if (s * reach > from && s * reach < to) out.push([s * reach, 0.75, 0.05, 0.05]);
  return { blocks: out, seats };
}
/** the flights of stairs down from the footbridges: where they reach the platform, and which way they rise */
function flights(isl) {
  return (isl.stairs || [])
    .map((top) => {
      const i = isl.rows.findIndex((r) => r.d === top);
      const down = top < 0 ? 1 : -1;
      const end = isl.rows[i + down * 3];
      if (i < 0 || !end) return null;
      const w = Math.min(2.6, isl.rows[i].w - 2.4);
      return w < 1 ? null : { top, foot: end.d, down, half: w / 2 };
    })
    .filter(Boolean);
}
export class Ground {
  /** @param {object} isl platform from platformShape, @param {string} code station */
  constructor(isl, code) {
    this.isl = isl;
    this.rows = isl.rows;
    this.from = isl.from;
    this.to = isl.to;
    this.flights = flights(isl);
    this.concourse = BUFFER.test(code);
    const { blocks, seats: all } = furniture(isl, code);
    // no sitting under the stairs
    const seats = all.filter((s) => !this.flights.some((f) => (s.d - f.top) * (s.d - f.foot - f.down * 0.8) < 0));
    const list = [...(isl.blocks || blocks)];
    for (const f of this.flights) list.push([(f.top + f.foot) / 2, this.width((f.top + f.foot) / 2) / 2, Math.abs(f.top - f.foot) / 2 + 0.25, f.half + 0.1]);
    this.blocks = list;
    this.ways = this.exits();
    const R = rng([...code].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + Math.round(isl.from));
    this.spots = isl.two ? [this.waiting(R, false, seats), this.waiting(R, true, seats)] : [this.waiting(R, false, seats)];
  }
  /** width of the platform at d */
  width(d) {
    const R = this.rows;
    const f = Math.max(0, Math.min(R.length - 1.001, (d - R[0].d) / STEP));
    const i = f | 0;
    return R[i].w + (R[i + 1].w - R[i].w) * (f - i);
  }
  /** map position of (d, o); writes x, y, z and the directions along (tx, ty) and across (rx, ry) into out */
  place(d, o, out) {
    const R = this.rows;
    const g = (d - R[0].d) / STEP;
    const f = Math.max(0, Math.min(R.length - 1.001, g));
    const i = f | 0;
    const k = f - i;
    const a = R[i];
    const b = R[i + 1];
    const over = (g - f) * STEP; // beyond an end the platform goes straight on
    out.rx = a.rx + (b.rx - a.rx) * k;
    out.ry = a.ry + (b.ry - a.ry) * k;
    out.tx = a.tx + (b.tx - a.tx) * k;
    out.ty = a.ty + (b.ty - a.ty) * k;
    out.x = a.x + (b.x - a.x) * k + out.rx * o + (Math.abs(over) > 0.01 ? out.tx * over : 0);
    out.y = a.y + (b.y - a.y) * k + out.ry * o + (Math.abs(over) > 0.01 ? out.ty * over : 0);
    out.z = a.z + (b.z - a.z) * k;
    return out;
  }
  /** how far (d, o) is inside something solid or beyond the edge, metres; nought on open platform */
  inside(d, o) {
    const w = this.width(d);
    const end = this.concourse ? this.from - CONCOURSE : this.from + 0.3;
    let deep = Math.max(0, KEEP - o, o - w + (this.isl.two ? KEEP : 0.3), end - d, d - this.to + 0.3);
    for (const b of this.blocks) {
      const x = b[2] + BODY - Math.abs(d - b[0]);
      if (x <= 0) continue;
      const y = b[3] + BODY - Math.abs(o - b[1]);
      if (y > 0) deep = Math.max(deep, Math.min(x, y));
    }
    return deep;
  }
  /** the ways off the platform: up the stairs, out at the buffers, or down the ramps at its ends */
  exits() {
    const mid = (d) => this.width(d) / 2;
    if (this.concourse) return [{ d: this.from - CONCOURSE + 0.6, o: mid(this.from), flight: null }];
    if (this.flights.length) return this.flights.map((f) => ({ d: f.foot + f.down * 0.7, o: mid(f.foot), flight: f }));
    return [this.from + 1, this.to - 1].map((d) => ({ d, o: mid(d), flight: null }));
  }
  /** height of a flight of stairs over the platform at d */
  rise(f, d) {
    return BRIDGE * Math.max(0, Math.min(1, (f.foot - d) / (f.foot - f.top)));
  }
  /** places to wait for a train at one edge, the likeliest first: a loose grid with gangways, thinning out away from the edge and towards the ends */
  waiting(R, far, seats) {
    const out = [];
    const mid = (this.from + this.to) / 2;
    const half = (this.to - this.from) / 2;
    for (let d = this.from + 5; d < this.to - 5; d += 0.72) {
      const w = this.width(d);
      const deep = this.isl.two ? w / 2 - 0.55 : w - 0.6;
      if ((d - this.from) % 9 < 1.3) continue; // a gangway across the platform
      for (let e = 0.86; e < deep && e < 5; e += 0.66) {
        const [x, y] = [d + (R() - 0.5) * 0.2, e + (R() - 0.5) * 0.16];
        const o = far ? this.width(x) - y : y;
        if (this.inside(x, o) > 0 || seats.some((s) => Math.hypot(s.d - x, s.o - o) < ELBOW)) continue;
        out.push({ d: x, o, sit: 0, key: R() * (0.35 + e * 0.22 + (Math.abs(d - mid) / half) ** 2 * 0.9), taken: false });
      }
    }
    for (const s of seats) if (!this.isl.two || s.s > 0 === far) out.push({ d: s.d, o: s.o, sit: s.s, key: R() * 0.7, taken: false });
    return out.sort((a, b) => a.key - b.key);
  }
}
