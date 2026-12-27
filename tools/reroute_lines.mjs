// Changes to the running lines themselves around a station: a detour through another platform, or an earlier end.
import { Line } from '../src/sim/network.js';
import { along } from './trace_rails.mjs';

const BEYOND = 40; // points kept of the rail beyond the end of a shortened line
const round = (v) => Math.round(v * 100);

/** takes the end of the 5th and 6th lines back to `u` metres from Kalyan's centre; the platform loops 6 and 7 carry their trains on */
export function endFifthAndSixth(raw, map, u) {
  const ref = map.lines.C_DF;
  const c = ref.at(ref.st.KYN, {});
  const place = { x: c.x + c.tx * u, y: c.y + c.ty * u };
  for (const id of ['C_D5', 'C_U6']) {
    const d = raw.lines[id];
    const l = map.lines[id];
    const s = l.project(place.x, place.y).s;
    if (l.dir > 0) {
      d.n = Math.ceil(s / 20) + 1;
      d.after = d.pts.slice((d.n - 1) * 3, (d.n + BEYOND) * 3);
      d.pts = d.pts.slice(0, d.n * 3);
      d.fl = d.fl.slice(0, d.n);
    } else {
      const drop = Math.floor(s / 20);
      d.before = Array.from({ length: Math.min(BEYOND, drop) + 1 }, (_, i) => d.pts.slice((drop - i) * 3, (drop - i + 1) * 3)).flat();
      d.n -= drop;
      d.pts = d.pts.slice(drop * 3);
      d.fl = d.fl.slice(drop);
      d.st = Object.fromEntries(Object.entries(d.st).map(([code, at]) => [code, Math.round((at - drop * 20) * 10) / 10]));
    }
    d.pf = d.pf.filter((code) => code !== 'KYN');
  }
  // the home signal of the platforms has to stand before the points into them, 100 m before the end of the line
  const end = (raw.lines.C_D5.n - 1) * 20;
  raw.lines.C_D5.st.KYN = end + 230;
}
/** takes a line back from a terminus to where its platforms begin: they have tracks of their own, which carry the trains on */
export function endAtPlatforms(raw, code, { lines, at }) {
  for (const id of lines) {
    const d = raw.lines[id];
    const arrives = d.st[code] > (d.n * 20) / 2;
    const s = d.st[code];
    if (arrives) {
      const n = Math.floor((s - at) / 20) + 1;
      d.after = d.pts.slice((n - 1) * 3, (n + BEYOND) * 3);
      Object.assign(d, { pts: d.pts.slice(0, n * 3), fl: d.fl.slice(0, n), n });
    } else {
      const drop = Math.ceil((s + at) / 20);
      d.before = Array.from({ length: Math.min(BEYOND, drop) + 1 }, (_, i) => d.pts.slice((drop - i) * 3, (drop - i + 1) * 3)).flat();
      Object.assign(d, { pts: d.pts.slice(drop * 3), fl: d.fl.slice(drop), n: d.n - drop });
      d.st = Object.fromEntries(Object.entries(d.st).map(([c, x]) => [c, Math.round((x - drop * 20) * 10) / 10]));
    }
    // beyond the end of the line, so that the home signal stands before the points into the platforms
    d.st[code] = arrives ? (d.n - 1) * 20 + 230 : -230;
    d.pf = d.pf.filter((c) => c !== code);
  }
}
/** lays a running line over another traced track between the points where the two part and meet again; changes made earlier to the same line stay */
export function detour(raw, id, t) {
  const d = raw.lines[id];
  const old = new Line(id, d);
  const P = old.dir > 0 ? t.P : [...t.P].reverse();
  const s0 = Math.ceil(old.project(...P[0]).s / 20) * 20;
  const s1 = old.project(...P.at(-1)).s;
  const start = old.at(s0, {});
  const from = along(P, [start.x, start.y]);
  const long = (P.length - 1) * 20 - from; // metres of the new track used
  const slip = s0 + long - s1; // how much longer the line gets
  const pts = d.pts.slice(0, (s0 / 20) * 3);
  let fl = d.fl.slice(0, s0 / 20);
  for (let s = s0; s <= old.len + slip; s += 20) {
    const k = (s - s0 + from) / 20;
    const on = k < P.length - 1;
    const before = on ? old.project(...at(P, k)).s : s - slip;
    const q = old.at(before, {});
    const [x, y] = on ? at(P, k) : [q.x, q.y];
    pts.push(round(x), round(y), round(q.z));
    fl += old.fl[Math.min(old.n - 1, Math.round(before / 20))];
  }
  Object.assign(d, { pts, fl, n: fl.length });
  d.st = Object.fromEntries(Object.entries(d.st).map(([code, s]) => [code, s > s1 ? Math.round((s + slip) * 10) / 10 : s > s0 ? null : s]));
  const c = old.at(old.st[t.code], {});
  d.st[t.code] = Math.round((s0 - from + along(P, [c.x, c.y])) * 10) / 10;
  return slip;
}
function at(P, k) {
  const i = Math.min(P.length - 2, Math.floor(k));
  const f = k - i;
  return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f];
}
