// The shape of a station platform: a row of cross-sections every 5 m, following the tracks on either side of it.
import { platEnds } from '../sim/network.js';
import { alongside } from './alongside.js';

/** platform edge from the centre of the track beside it, metres */
export const EDGE = 1.9;
/** platform height above the rails, metres */
export const PH = 0.98;
export const STEP = 5;
const NARROWEST = 1.8; // where two tracks come closer than this leaves room for, the island ends
const WIDEST = 24;

const right = (p, o) => (o.x - p.x) * p.ty - (o.y - p.y) * p.tx;

/** which side of the track the platform is on, seen by a train on it: 1 right, -1 left */
function sideOf(net, lines, [, L, R, , side], A, sa) {
  const p = A.at(sa, {});
  if (L && R) {
    const B = net.lines[R];
    return Math.sign(right(p, B.at(B.project(p.x, p.y).s, {}))) || 1;
  }
  if (side) return side;
  const near = alongside(lines, A, sa, 40)
    .filter((q) => Math.abs(q.off) > 1)
    .sort((a, b) => Math.abs(a.off) - Math.abs(b.off))[0];
  return near ? -Math.sign(near.off) : 1;
}
/** the width at a distance along the platform, between the measured places */
function widthAt(list, d) {
  let k = 0;
  while (k < list.length - 4 && list[k + 2] < d) k += 2;
  const [a, wa, b, wb] = list.slice(k, k + 4);
  const f = Math.max(0, Math.min(1, (d - a) / (b - a || 1)));
  return wa + (wb - wa) * f;
}
/** the part of the rows around the stopping place where there is room for a platform */
function whole(rows) {
  const mid = rows.findIndex((r) => r.d >= 0);
  if (mid < 0 || rows[mid].w < NARROWEST) return [];
  let [a, b] = [mid, mid];
  while (a > 0 && rows[a - 1].w >= NARROWEST) a--;
  while (b < rows.length - 1 && rows[b + 1].w >= NARROWEST) b++;
  return rows.slice(a, b + 1);
}
/**
 * One platform of net.plats, [code, L, R, width, side, x, y, reach towards Mumbai, reach away, widths]; `widths` is there where a platform with
 * one track gets wider or narrower: [d, width, d, width, ...]. Distances `d` along it run away from Mumbai
 * and are 0 where trains stop; `o` runs from the edge at L (or R, if that is the only track) across the platform.
 * @returns {{rows: object[], from: number, to: number, two: boolean, up: boolean, faces: object[]} | null}
 */
export function platformShape(net, lines, def) {
  const [code, L, R, width, , cx, cy, towards, away, widths] = def;
  const A = net.lines[L || R];
  const B = L && R ? net.lines[R] : null;
  const s = net.stations[code];
  const stop = cx === undefined ? (A.st[code] ?? A.project(s.x, s.y).s) : A.project(cx, cy).s;
  const [behind, ahead] = platEnds(code, A);
  const [back, front] = cx === undefined ? (A.dir > 0 ? [behind, ahead] : [ahead, behind]) : [towards, away];
  const sgn = sideOf(net, lines, def, A, stop);
  const rows = [];
  let hint;
  for (let k = -Math.floor(back / STEP); k * STEP <= front + 0.1; k++) {
    const d = k * STEP;
    const at = stop + d * A.dir;
    if (at < 0 || at > A.len) continue;
    const p = A.at(at, {});
    const [rx, ry] = [p.ty * sgn, -p.tx * sgn];
    let w = widths ? widthAt(widths, d) : width || 6.5;
    if (B) {
      const q = B.project(p.x, p.y, hint);
      if (q.s <= 0 || q.s >= B.len) continue;
      hint = q.s;
      const b = B.at(q.s, {});
      w = Math.abs((b.x - p.x) * rx + (b.y - p.y) * ry) - 2 * EDGE;
    }
    rows.push({ d, x: p.x + rx * EDGE, y: p.y + ry * EDGE, z: p.z + PH, rx, ry, tx: p.tx * A.dir, ty: p.ty * A.dir, w: Math.min(w, WIDEST) });
  }
  const kept = whole(rows);
  if (kept.length < 4) return null;
  const c = A.at(stop, {});
  const face = (line, far) => ({ line, far, roads: roadsOf(net, line, code, c, kept) });
  const faces = [face(A, false), ...(B ? [face(B, true)] : [])];
  return { rows: kept, from: kept[0].d, to: kept.at(-1).d, two: !!B, up: sgn * A.dir < 0, faces };
}
/** every way trains can run along one platform edge: where they stop, which way they go, and on which side they find the platform */
function roadsOf(net, line, code, c, rows) {
  const mid = rows.reduce((a, b) => (Math.abs(b.d) < Math.abs(a.d) ? b : a));
  const heart = { x: mid.x + (mid.rx * mid.w) / 2, y: mid.y + (mid.ry * mid.w) / 2 };
  return net.roads(line, code).map((l) => {
    const s0 = l.st[code] ?? l.project(c.x, c.y).s;
    return { line: l, s0, sgn: Math.sign(right(l.at(s0, {}), heart)) || 1 };
  });
}
/** the cross-section at a distance along the platform, between the rows */
export function rowAt(rows, d) {
  const f = Math.max(0, Math.min(rows.length - 1.001, (d - rows[0].d) / STEP));
  const [a, b, t] = [rows[f | 0], rows[(f | 0) + 1], f % 1];
  const mix = (k) => a[k] + (b[k] - a[k]) * t;
  return { d, x: mix('x'), y: mix('y'), z: mix('z'), w: mix('w'), rx: a.rx, ry: a.ry, tx: a.tx, ty: a.ty };
}
