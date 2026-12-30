// Room for the columns. A map gives the middle of a carriageway, its width is estimated, and together they often cover the median on which the viaduct stands.
// Here such roads are moved aside by a few metres, or centred under the line, and everything that joins them comes along.
import { planOf, STANDS } from '../../src/world/stations/plan.js';
import { Hash } from './hash.mjs';

const STEP = 3;
const ROOM = 1.6; // metres from the middle of a viaduct to the edge of a carriageway beside it
const LOW = [2, 6.6]; // metres of rail over the ground between which buses would touch the girder: the road keeps clear of its whole width
const OPEN = 9; // metres of rail over the ground from which a road can pass under a platform
const GIRDER = 3.2; // from the middle of a track to its outside, with some air
const MOST = 4; // metres a carriageway may be moved; one that lies further under the line is spanned
const LEG = 2.8; // metres between two carriageways that the leg of a portal needs
const CENTRE = 3.2; // metres off the middle within which a two-way road carries the viaduct
const SLANT = 0.3; // sine of the angle up to which a road runs along with the line
const EASE = 0.08; // metres sideways for each metre along
const key = (p) => `${Math.round(p[0] * 5)},${Math.round(p[1] * 5)}`;

/** the middles of all viaducts and ramps, with their direction */
export class Axis {
  constructor(lines) {
    this.points = new Hash(30);
    const o = {};
    for (const l of lines) {
      const low = (l.stops || []).map((stop) => planOf(l, stop)).filter((p) => p.kind !== 'bore' && p.high < STANDS);
      for (let s = 0; s <= l.length; s += STEP) {
        if (l.kindAt(s) === 'bore') continue;
        const p = l.at(s, 1, 0, o);
        // beside the platforms of a station near the ground; where the line has climbed high enough, a road can pass below
        const at = p.z - p.ground < OPEN && low.find((q) => Math.abs(q.stop.s - s) < q.L + 6);
        this.points.add(p.x, p.y, {
          x: p.x,
          y: p.y,
          tx: p.tx,
          ty: p.ty,
          at: at || null,
          room: at ? at.back + 0.6 : p.z - p.ground > LOW[0] && p.z - p.ground < LOW[1] ? p.gap / 2 + GIRDER : ROOM,
        });
      }
    }
  }
  /** the station near the ground whose platforms lie here, null if there is none */
  station(x, y) {
    return this.points.nearest(x, y, 20)?.v.at ?? null;
  }
  /** metres that a road has to keep from the middle of the line here */
  room(x, y) {
    return this.points.nearest(x, y, 20)?.v.room ?? ROOM;
  }
  /** how a road at (x, y) with direction (tx, ty) lies to the line that runs along with it: metres to the left of the road, null if there is none within r */
  beside(x, y, tx, ty, r = 20) {
    const near = this.points.nearest(x, y, r);
    if (!near || Math.abs(tx * near.v.ty - ty * near.v.tx) > SLANT) return null;
    const [dx, dy] = [near.v.x - x, near.v.y - y];
    return dy * tx - dx * ty;
  }
}
const ways = (P) =>
  P.map((p, i) => {
    const [a, b] = [P[Math.max(0, i - 1)], P[Math.min(P.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  });
const lengths = (P) => {
  let d = 0;
  return P.map((p, i) => (d += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0));
};
/** every piece of road with its direction, to find the carriageway beside another */
function neighbours(list, turns) {
  const all = new Hash(30);
  list.forEach((c, k) => c.P.forEach((p, i) => all.add(...p, { x: p[0], y: p[1], T: turns[k][i], w: c.w[i], c })));
  return all;
}
/** metres to the left that open a gap for a column between this carriageway and the one beside it */
function parted(c, i, [tx, ty], all) {
  const [x, y] = c.P[i];
  let push = 0;
  all.near(x, y, 24, (q) => {
    const [dx, dy] = [q.x - x, q.y - y];
    if (q.c === c || Math.abs(dx * tx + dy * ty) > 7 || Math.abs(tx * q.T[1] - ty * q.T[0]) > SLANT) return;
    const v = dy * tx - dx * ty;
    const need = (q.w + c.w[i]) / 2 + LEG - Math.abs(v);
    if (Math.abs(v) > 5 && need > Math.abs(push) && need <= MOST) push = -Math.sign(v) * need;
  });
  return push;
}
/** for each point beside a station near the ground: the side of the road, 1 = left, on which the station stays, so that the road does not change over in the middle; else 0 */
function sides(c, T, axis) {
  const at = c.P.map((p) => axis.station(...p));
  const sum = new Map();
  c.P.forEach((p, i) => at[i] && sum.set(at[i], (sum.get(at[i]) || 0) + (axis.beside(...p, ...T[i]) || 0)));
  return at.map((q) => (q ? Math.sign(sum.get(q)) || 1 : 0));
}
/** metres to the left by which a road should move at each point */
function wanted(c, T, axis, all) {
  const side = sides(c, T, axis);
  return c.P.map((p, i) => {
    const v = axis.beside(...p, ...T[i]);
    if (v === null) return 0;
    if (side[i]) return -side[i] * Math.max(0, c.w[i] / 2 + axis.room(...p) - side[i] * v);
    if (!c.one && Math.abs(v) < CENTRE) return v;
    const room = axis.room(...p);
    const need = c.w[i] / 2 + room - Math.abs(v);
    if (need > MOST + room - ROOM) return parted(c, i, T[i], all);
    return need > 0 ? -Math.sign(v || 1) * need : 0;
  });
}
/** eases a list of shifts, so that a road swerves gently */
function eased(want, D) {
  const res = [...want];
  const pull = (i, j) => {
    const left = Math.abs(res[j]) - Math.abs(D[i] - D[j]) * EASE;
    if (left > Math.abs(res[i])) res[i] = Math.sign(res[j]) * left;
  };
  for (let i = 1; i < res.length; i++) pull(i, i - 1);
  for (let i = res.length - 2; i >= 0; i--) pull(i, i + 1);
  return res;
}
/** moves points along with the joints they share with a moved road; the shift fades over four times its length. own: shift each point has already */
function follow(P, own, moved) {
  const D = lengths(P);
  const pulls = [];
  P.forEach((p, i) => {
    const v = moved.get(key(p));
    if (!v) return;
    const d = [v[0] - own[i][0], v[1] - own[i][1]];
    const size = Math.hypot(...d);
    if (size > 0.02) pulls.push({ d, size, at: D[i] });
  });
  return own.map((o, i) => {
    let best = null;
    for (const q of pulls) {
      const share = 1 - Math.abs(D[i] - q.at) / (q.size * 4);
      if (share > 0 && (!best || share * q.size > best.share * best.q.size)) best = { q, share };
    }
    return best ? [o[0] + best.q.d[0] * best.share, o[1] + best.q.d[1] * best.share] : o;
  });
}
const shifted = (P, V) => P.forEach((p, i) => ((p[0] += V[i][0]), (p[1] += V[i][1])));

/**
 * Moves the roads; sets `mid` (the viaduct stands in the middle of the road here) and `beside` (it stands right of a one-way road, on its median) for each point.
 * @param {{P: number[][], w: number[], one: boolean}[]} list main roads, @param {number[][][]} streets lines of the small ones, @param {Axis} axis
 */
export function makeRoom(list, streets, axis) {
  const moved = new Map();
  const turns = list.map((c) => ways(c.P));
  const all = neighbours(list, turns);
  const own = list.map((c, k) => {
    const T = turns[k];
    const S = eased(wanted(c, T, axis, all), lengths(c.P));
    return S.map((s, i) => [-T[i][1] * s, T[i][0] * s]);
  });
  list.forEach((c, k) =>
    c.P.forEach((p, i) => {
      const v = own[k][i];
      const old = moved.get(key(p));
      if (Math.hypot(...v) > 0.02 && !(old && Math.hypot(...old) >= Math.hypot(...v))) moved.set(key(p), v);
    }),
  );
  const total = list.map((c, k) => follow(c.P, own[k], moved));
  const small = streets.map((P) => follow(P, P.map(() => [0, 0]), moved)); // prettier-ignore
  list.forEach((c, k) => shifted(c.P, total[k]));
  streets.forEach((P, k) => shifted(P, small[k]));
  for (const c of list) {
    const T = ways(c.P);
    const V = c.P.map((p, i) => axis.beside(...p, ...T[i]));
    c.mid = V.map((v) => !c.one && v !== null && Math.abs(v) < 0.4);
    c.beside = V.map((v, i) => c.one && v !== null && v < 0 && -v < c.w[i] / 2 + 5);
  }
}
