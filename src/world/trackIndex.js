// Where every metre of track lies, so that nothing is ever built, planted or left standing on it.
import { bores } from './bores.js';

const STEP = 8; // metres between points; distances are measured to the straight pieces between them
const CELL = 50;
const BEHIND = 3.5; // metres inside a tunnel's end where that hill begins, so that none of it sticks out through the portal
const BESIDE = 7.5; // metres beyond the wall of a tunnel up to which the hill over it is whole: more than the ground's own mesh is wide

/** quick lookup of the tracks around a place on the map */
export class TrackIndex {
  /** @param {import('../sim/network.js').Line[]} lines @param {{A: object, sA: number, B: object, sB: number, bl: number}[]} [turnouts] */
  constructor(lines, turnouts = []) {
    this.cells = new Map();
    this.hills = new Map();
    for (const b of bores(lines)) this.hill(b);
    for (const l of lines) {
      if ((l.loop && l.dir < 0) || l.yard) continue; // the same rails as its twin; the sidings are entered with the other yards
      let a = l.at(0, {});
      for (let s = STEP; a; s += STEP) {
        const at = Math.min(s, l.len);
        const b = l.at(at, {});
        this.add(a, b, l.flag(at - STEP / 2), l, at - STEP);
        a = at < l.len ? b : null;
      }
    }
    for (const j of turnouts) this.turnout(j);
  }
  /** the curve a train takes from one line to the other */
  turnout({ A, sA, B, sB, bl }) {
    let last = null;
    for (let d = 0; d <= bl; d += 6) {
      const [a, b, u] = [A.at(sA + d, {}), B.at(sB + d, {}), d / bl];
      const w = u * u * (3 - 2 * u);
      const p = { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w };
      if (last) this.add(last, p, 0, null, 0);
      last = p;
    }
  }
  hill(b) {
    const len = b.rows.at(-1).d;
    b.rows.forEach((r) => {
      const reach = Math.max(-r.a, r.b) + BESIDE + 3;
      for (let p = Math.floor((r.x - reach) / CELL); p <= Math.floor((r.x + reach) / CELL); p++)
        for (let q = Math.floor((r.y - reach) / CELL); q <= Math.floor((r.y + reach) / CELL); q++) {
          const key = `${p}_${q}`;
          if (!this.hills.has(key)) this.hills.set(key, []);
          this.hills.get(key).push({ r, len });
        }
    });
  }
  /** height of the rails in the tunnel under or right beside a place; null where there is none */
  bore(x, y) {
    for (const { r, len } of this.hills.get(`${Math.floor(x / CELL)}_${Math.floor(y / CELL)}`) || []) {
      const [u, o] = [(x - r.x) * r.tx + (y - r.y) * r.ty, (x - r.x) * r.ty - (y - r.y) * r.tx];
      const wall = Math.max(0, r.a - o, o - r.b);
      if (wall > BESIDE || Math.abs(u) > 4 || r.d + u < BEHIND || r.d + u > len - BEHIND) continue;
      return r.z;
    }
    return null;
  }
  add(a, b, flag, line, s) {
    const piece = { ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, flag, line, s };
    const key = `${Math.floor((a.x + b.x) / 2 / CELL)}_${Math.floor((a.y + b.y) / 2 / CELL)}`;
    if (!this.cells.has(key)) this.cells.set(key, []);
    this.cells.get(key).push(piece);
  }
  /** calls back with (distance, rail height there, piece) for every piece of track within r metres */
  near(x, y, r, visit) {
    const reach = r + STEP / 2;
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++)
      for (let j = Math.floor((y - reach) / CELL); j <= Math.floor((y + reach) / CELL); j++)
        for (const q of this.cells.get(`${i}_${j}`) || []) {
          const [ux, uy] = [q.bx - q.ax, q.by - q.ay];
          const t = Math.max(0, Math.min(1, ((x - q.ax) * ux + (y - q.ay) * uy) / (ux * ux + uy * uy || 1)));
          const d = Math.hypot(q.ax + ux * t - x, q.ay + uy * t - y);
          if (d <= r) visit(d, q.az + (q.bz - q.az) * t, q);
        }
  }
  /** metres from a place to the nearest track centre whose rails lie between heights lo and hi (up to 30) */
  clearance(x, y, lo, hi) {
    let best = 30;
    this.near(x, y, 30, (d, z) => {
      if (z > lo && z < hi && d < best) best = d;
    });
    return best;
  }
}
