// The two lines to Pune, from Karjat to where the Bhor Ghat begins: the expresses come and go on them, beside the single track to Khopoli.
// Reads the track map and adds the two lines to public/data/net.json; running it again changes nothing.
// Usage: node tools/ghat.mjs   (after build_loops.mjs)
import fs from 'node:fs';
import { proj, readGz, ROOT } from './lib.mjs';
import { Network } from '../src/sim/network.js';
import { course, blur, thin } from './harbour/shape.mjs';

/**
 * way: the ways of the map a line follows, from Karjat outwards. beside: the running line it is one with at the station.
 * All other numbers are metres beyond the middle of Karjat: where the line begins, up to where it lies on the rails of the running line,
 * where trains change over from one to the other, and up to where trains wait for that.
 */
const LINES = {
  C_DG: { dir: 1, ways: [1485607849, 283017198], beside: 'C_DF', begin: 140, same: 300, change: 285 },
  C_UG: { dir: -1, ways: [283017200], beside: 'C_UF', begin: 200, same: 310, change: 430, wait: 590 },
};
const LONG = 4300; // metres: from here on the ghat has tunnels
const EDGE = 600; // metres from the far end to the place that stands for Lonavala, where trains come and go: room for a train behind it
const BLOCK = 950; // metres between two signals
const [CLOSE, FAR] = [25, 110]; // metres: tracks nearer than this share a height, beyond the second they do not
const STEEPEST = 1 / 56; // the real climb of 1 in 37 only begins behind Palasdari
const SMOOTH = 9; // points of 10 m over which a change of slope is spread
const [APART, APART_FROM] = [4.4, 620]; // metres between track centres, and from where on beyond Karjat
const round = Math.round;

const FILE = `${ROOT}/public/data/net.json`;
const raw = JSON.parse(fs.readFileSync(FILE));
const net = new Network(raw);
const ways = new Map(readGz('rail_overpass.json.gz').elements.map((e) => [e.id, e]));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** the rails of several ways end to end, beginning near a place */
function chained(ids, from) {
  return ids.reduce((all, id) => {
    const P = ways.get(id).geometry.map((g) => proj(g.lat, g.lon));
    const last = all.at(-1) || from;
    return [...all, ...(dist(P[0], last) <= dist(P.at(-1), last) ? P : P.reverse())];
  }, []);
}
/** no steeper than trains can climb, going outwards */
function eased(z, step) {
  const out = [z[0]];
  for (let i = 1; i < z.length; i++) out.push(Math.max(out[i - 1] - STEEPEST * step, Math.min(out[i - 1] + STEEPEST * step, z[i])));
  return out;
}
/** the height: that of the running lines close by, else the ground */
function heights(P) {
  const near = [net.lines.C_DF, net.lines.C_UF];
  const z = P.map((p) => {
    const [d, h] = near.map((l) => [l.project(p.x, p.y), l]).map(([q, l]) => [q.d, l.at(q.s, {}).z]).sort((a, b) => a[0] - b[0])[0]; // prettier-ignore
    const w = Math.max(0, Math.min(1, (FAR - d) / (FAR - CLOSE)));
    return p.z * (1 - w) + h * w;
  });
  return blur(eased(z, 10), SMOOTH);
}
/** pushed off the running line where the smoothed rails come nearer to it than two trains need */
function apart(P, main, out) {
  const push = P.map((p) => {
    const q = main.at(main.project(p.x, p.y).s, {});
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    return out([p.x, p.y]) < APART_FROM || d >= APART ? [0, 0] : [((p.x - q.x) / d) * (APART - d), ((p.y - q.y) / d) * (APART - d)];
  });
  const [dx, dy] = [0, 1].map((k) => blur(push.map((v) => v[k]), 4)); // prettier-ignore
  return P.map((p, i) => ({ ...p, x: p.x + dx[i], y: p.y + dy[i] }));
}
function lay(how) {
  const main = net.lines[how.beside];
  const beyond = (d) => main.st.KJT + main.dir * d;
  const out = (p) => main.dir * (main.project(p[0], p[1]).s - main.st.KJT);
  const own = Array.from({ length: Math.ceil((how.same - how.begin) / 10) }, (_, i) => main.at(beyond(how.begin + i * 10), {})).map((q) => [q.x, q.y]);
  const rails = chained(how.ways, own.at(-1)).filter((p) => dist(p, own[0]) > how.same - how.begin + 25 && out(p) > how.same);
  const P = apart(course([...own, ...rails].map((p) => [...p, 0])), main, out);
  const z = heights(P.slice(0, LONG / 10 + 2 * SMOOTH)); // a little further, so that the end is as smooth as the rest
  const Q = thin(P.slice(0, LONG / 10).map((p, i) => ({ ...p, z: z[i] })));
  return how.dir > 0 ? Q : Q.reverse();
}
function pack(how) {
  const P = lay(how);
  const long = (P.length - 1) * 20;
  const along = (d) => (how.dir > 0 ? d - how.begin : long - (d - how.begin)); // the first stretch is as good as straight
  const posts = [];
  if (how.wait) for (let s = along(how.wait); s > EDGE + BLOCK; s -= BLOCK) posts.unshift(round(s));
  return {
    sys: 'CR',
    dir: how.dir,
    n: P.length,
    pts: P.flatMap((p) => [round(p.x * 100), round(p.y * 100), round(p.z * 100)]),
    fl: '0'.repeat(P.length),
    st: {},
    edge: { LNL: how.dir > 0 ? long - EDGE : EDGE },
    pf: [],
    [how.dir > 0 ? 'from' : 'into']: how.beside,
    change: along(how.change),
    ...(posts.length ? { posts } : {}),
  };
}
const lines = Object.fromEntries(Object.entries(LINES).map(([id, how]) => [id, pack(how)]));
fs.writeFileSync(FILE, JSON.stringify({ ...raw, lines: { ...raw.lines, ...lines } }));
for (const [id, l] of Object.entries(lines)) process.stdout.write(`${id} ${((l.n - 1) * 20) / 1000} km, change at ${l.change}, signals ${l.posts || '-'}\n`);
