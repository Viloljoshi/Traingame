// Station space: d metres along the line from the stop, o metres to the left of it, h metres above the rail.
// Everything is designed as if the line were straight; the frame then bends it along the real track.

const STEP = 2;
const CHORD = 4; // metres each way over which the direction is taken, so that a kink in the survey does not fold the platform

export class Frame {
  /** @param {Float64Array} rows x, y, z, tx, ty, widening for each STEP, @param {number} from place of the first row */
  constructor(rows, from) {
    this.rows = rows;
    this.from = from;
    this.last = rows.length / 6 - 1;
    this.tx = 1;
    this.ty = 0;
  }
  /**
   * @param {import('../../sim/line.js').Line} line, @param {number} s the stop, @param {number} reach metres each way
   * @param {number} half distance of the tracks from the middle that the design counts with
   */
  static along(line, s, reach, half) {
    const n = Math.ceil((2 * reach) / STEP) + 1;
    const rows = new Float64Array(n * 6);
    for (let i = 0; i < n; i++) {
      const u = s - reach + i * STEP;
      const [a, p, b] = [line.at(u - CHORD, 1, 0), line.at(u, 1, 0), line.at(u + CHORD, 1, 0)];
      const m = Math.hypot(b.x - a.x, b.y - a.y);
      const [tx, ty] = m > 0.5 ? [(b.x - a.x) / m, (b.y - a.y) / m] : [p.tx, p.ty];
      rows.set([p.x, p.y, p.z, tx, ty, p.gap / 2 - half], i * 6);
    }
    return new Frame(rows, -reach);
  }
  /** a straight frame that starts at a map point and runs along a heading; heights are those of the map */
  static straight(x, y, z, yaw) {
    const [tx, ty] = [Math.cos(yaw), Math.sin(yaw)];
    return new Frame(Float64Array.from([x, y, z, tx, ty, 0, x + tx * STEP, y + ty * STEP, z, tx, ty, 0]), 0);
  }
  /** writes the map place of (d, o, h) into out and keeps the direction there in tx, ty */
  map(d, o, h, out) {
    const u = (d - this.from) / STEP;
    const i = Math.max(0, Math.min(this.last - 1, Math.floor(u)));
    const f = u - i;
    const g = Math.max(0, Math.min(1, f));
    const { rows } = this;
    const [a, b] = [i * 6, i * 6 + 6];
    const mix = (k, t) => rows[a + k] + (rows[b + k] - rows[a + k]) * t;
    const [tx, ty] = [mix(3, g), mix(4, g)];
    const m = Math.hypot(tx, ty) || 1;
    this.tx = tx / m;
    this.ty = ty / m;
    // where the tracks draw apart the platforms move out with them
    const wide = o + Math.sign(o) * mix(5, g) * Math.min(1, Math.abs(o) / 2);
    out[0] = mix(0, f) - this.ty * wide;
    out[1] = mix(1, f) + this.tx * wide;
    out[2] = mix(2, g) + h;
    return out;
  }
  /** @returns {{x: number, y: number, z: number, yaw: number}} map place of a point, yaw = heading of the line there */
  at(d, o = 0, h = 0) {
    const [x, y, z] = this.map(d, o, h, [0, 0, 0]);
    return { x, y, z, yaw: Math.atan2(this.ty, this.tx) };
  }
  /** the nearest (d, o) to a map point */
  locate(x, y) {
    let best = { off: Infinity, d: 0, o: 0 };
    for (let i = 0; i <= this.last; i++) {
      const r = i * 6;
      const [dx, dy, tx, ty] = [x - this.rows[r], y - this.rows[r + 1], this.rows[r + 3], this.rows[r + 4]];
      const off = Math.hypot(dx, dy);
      if (off < best.off) best = { off, d: this.from + i * STEP + dx * tx + dy * ty, o: dy * tx - dx * ty };
    }
    return best;
  }
}
