// Joins the pieces of rail on the OpenStreetMap track map into whole tracks, from one end to the other.
import { proj, readGz } from '../lib.mjs';

const TURN = 0.45; // radians: sharper than this is not the same track going on

const key = (q) => `${q.lat.toFixed(6)},${q.lon.toFixed(6)}`;

/** every open-air broad-gauge way of the track map: {id, kind, name, bridge, P: [[x, y]], ends: [key, key]} */
export function readRails() {
  return readGz('rail_overpass.json.gz')
    .elements.filter((e) => e.type === 'way' && e.geometry?.length > 1 && e.tags?.railway === 'rail' && e.tags.tunnel !== 'yes')
    .map((e) => ({
      id: e.id,
      kind: e.tags.service || 'line',
      name: e.tags.name || '',
      bridge: !!e.tags.bridge && +(e.tags.layer || 1) > 0,
      P: e.geometry.map((q) => proj(q.lat, q.lon)),
      ends: [key(e.geometry[0]), key(e.geometry.at(-1))],
    }));
}
/** the direction in which a way leaves one of its ends, radians */
function leaving(way, end) {
  const P = end ? [...way.P].reverse() : way.P;
  const far = P.find((q) => Math.hypot(q[0] - P[0][0], q[1] - P[0][1]) > 12) || P.at(-1);
  return Math.atan2(far[1] - P[0][1], far[0] - P[0][0]);
}
/** which end of which way goes straight on into which other, at every place where ways meet */
function partners(ways) {
  const at = new Map();
  ways.forEach((w, i) =>
    w.ends.forEach((k, e) => {
      if (!at.has(k)) at.set(k, []);
      at.get(k).push({ i, e, a: leaving(w, e) });
    }),
  );
  const next = new Map();
  for (const list of at.values()) {
    const pairs = [];
    for (let p = 0; p < list.length; p++)
      for (let q = p + 1; q < list.length; q++) {
        const d = list[p].a - list[q].a;
        const bend = Math.PI - Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        if (bend < TURN && list[p].i !== list[q].i) pairs.push([bend, list[p], list[q]]);
      }
    const taken = new Set();
    for (const [, a, b] of pairs.sort((x, y) => x[0] - y[0])) {
      if (taken.has(a) || taken.has(b)) continue;
      taken.add(a).add(b);
      next.set(`${a.i}/${a.e}`, b);
      next.set(`${b.i}/${b.e}`, a);
    }
  }
  return next;
}
/** @returns {{kind: string, name: string, ids: number[], P: number[][]}[]} tracks made of ways of the same sort */
export function chains(ways) {
  const next = partners(ways);
  const done = new Set();
  const out = [];
  const walk = (i, e) => {
    const parts = [];
    for (let at = { i, e }; at && !done.has(at.i); at = next.get(`${at.i}/${1 - at.e}`)) {
      done.add(at.i);
      parts.push(at.e ? [...ways[at.i].P].reverse() : ways[at.i].P);
      out.at(-1).ids.push(ways[at.i].id);
    }
    return parts.reduce((all, P) => [...all, ...(all.length ? P.slice(1) : P)], []);
  };
  const first = (i) => {
    let at = { i, e: 0 };
    const seen = new Set([i]);
    for (;;) {
      const b = next.get(`${at.i}/${at.e}`);
      if (!b || seen.has(b.i)) return at;
      seen.add(b.i);
      at = { i: b.i, e: 1 - b.e };
    }
  };
  ways.forEach((w, i) => {
    if (done.has(i)) return;
    const { i: from, e } = first(i);
    out.push({ kind: w.kind, name: w.name, ids: [] });
    out.at(-1).P = walk(from, e);
  });
  return out;
}
/** points every `step` metres, the last piece a little shorter or longer */
export function even(P, step) {
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const n = Math.max(1, Math.round(S.at(-1) / step));
  const out = [];
  for (let k = 0, j = 0; k <= n; k++) {
    const s = (S.at(-1) * k) / n;
    while (j < S.length - 2 && S[j + 1] < s) j++;
    const f = Math.min(1, (s - S[j]) / (S[j + 1] - S[j] || 1));
    out.push(P[j].map((v, m) => v + (P[j + 1][m] - v) * f));
  }
  return out;
}
/** takes the corners out of a list of points or numbers; the ends stay where they are */
export function ease(V, sig) {
  const one = !Array.isArray(V[0]);
  const Q = one ? V.map((v) => [v]) : V;
  const R = Q.map((q, i) => {
    const r = Math.min(Math.ceil(sig * 3), i, Q.length - 1 - i);
    return q.map((_, m) => {
      let [a, b] = [0, 0];
      for (let k = -r; k <= r; k++) {
        const w = Math.exp((-k * k) / 2 / sig / sig);
        a += Q[i + k][m] * w;
        b += w;
      }
      return a / b;
    });
  });
  return one ? R.map((q) => q[0]) : R;
}
