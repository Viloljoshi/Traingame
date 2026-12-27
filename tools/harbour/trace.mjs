// Traces the Harbour and Trans-Harbour lines on the rails of the track map. Writes data-src/harbour_lines.json: for every line its points
// going away from Mumbai (or Thane), each with 1 for a bridge and 2 for a tunnel.   Usage: node tools/harbour/trace.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { st, ways, P, adj, dij, section } from '../graph.mjs';
import { src } from '../lib.mjs';
import { ORDER, LINES } from './routes.mjs';

const NEAR = 2.5; // metres a rail may lie off the place the table gives for it
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** the direction of the rails at a station, pointing away from Mumbai */
function tangentAt(code) {
  const p = st[code].p;
  const row = Object.values(ORDER).find((o) => o.includes(code));
  const i = row.indexOf(code);
  const [a, b] = [st[row[Math.max(0, i - 1)]].p, st[row[Math.min(row.length - 1, i + 1)]].p];
  let best = [Infinity, null];
  for (const w of ways)
    if (!w.svc)
      for (let k = 1; k < w.n.length; k++) {
        const [u, v] = [P[w.n[k - 1]], P[w.n[k]]];
        const long = dist(u, v) || 1;
        const f = Math.max(0, Math.min(1, ((p[0] - u[0]) * (v[0] - u[0]) + (p[1] - u[1]) * (v[1] - u[1])) / long ** 2));
        const d = Math.hypot(u[0] + (v[0] - u[0]) * f - p[0], u[1] + (v[1] - u[1]) * f - p[1]);
        if (d < best[0]) best = [d, [(v[0] - u[0]) / long, (v[1] - u[1]) / long]];
      }
  const t = best[1];
  return t[0] * (b[0] - a[0]) + t[1] * (b[1] - a[1]) < 0 ? [-t[0], -t[1]] : t;
}
function via(code, offset) {
  const list = section(st[code].p, tangentAt(code));
  const best = list.reduce((a, b) => (Math.abs(b.o - offset) < Math.abs(a.o - offset) ? b : a));
  if (Math.abs(best.o - offset) > NEAR) throw new Error(`${code}: no rail at ${offset} m, only ${list.map((q) => q.o.toFixed(1)).join(' ')}`);
  return best.node;
}
/** the end of a single rail nearest to a place seen from a station */
function railEnd([code, x, y]) {
  const at = [st[code].p[0] + x, st[code].p[1] + y];
  let best = [Infinity, -1];
  adj.forEach((a, i) => {
    if (new Set(a.map((q) => q[0])).size === 1 && dist(P[i], at) < best[0]) best = [dist(P[i], at), i];
  });
  if (best[0] > 5) throw new Error(`${code}: no rail ends at ${x}, ${y}`);
  return best[1];
}
function follow(id, nodes) {
  const route = [];
  for (let i = 1; i < nodes.length; i++) {
    const part = dij(nodes[i - 1], nodes[i]);
    if (!part) throw new Error(`${id}: no way between places ${i - 1} and ${i}`);
    route.push(...(route.length ? part.slice(1) : part));
  }
  const kind = (i) => {
    const { tags } = adj[route[i - 1]].find((e) => e[0] === route[i])[2];
    return tags.tunnel === 'yes' ? 2 : tags.bridge ? 1 : 0;
  };
  return route.map((n, i) => [+P[n][0].toFixed(2), +P[n][1].toFixed(2), kind(Math.max(1, i))]); // the kind of the rails that lead to this point
}
/** the rails straight on beyond `to`, coming from the node `from`, for some metres: where trains stand and turn past the last station */
function straightOn(from, to, metres) {
  const out = [to];
  let [a, b] = [from, to];
  for (let left = metres; left > 0;) {
    const ahead = (n) => ((P[b][0] - P[a][0]) * (P[n][0] - P[b][0]) + (P[b][1] - P[a][1]) * (P[n][1] - P[b][1])) / (dist(P[a], P[b]) * dist(P[b], P[n]) || 1);
    const next = [...new Set(adj[b].map((e) => e[0]))].filter((n) => n !== a).sort((n, m) => ahead(m) - ahead(n))[0];
    if (next === undefined || ahead(next) < 0.9) break;
    left -= dist(P[b], P[next]);
    [a, b] = [b, next];
    out.push(b);
  }
  return out;
}
/** the nodes of a line, longer at its first or last station where the rails go on */
function nodesOf(l) {
  const rows = l.rows.map((r) => via(r[0], r[l.k]));
  const [first, second] = rows;
  const back = l.before ? straightOn(dij(first, second)[1], first, l.before).reverse().slice(0, -1) : [];
  const [prev, last] = rows.slice(-2);
  const on = l.beyond ? straightOn(dij(prev, last).at(-2), last, l.beyond).slice(1) : [];
  return [...(l.begin ? [railEnd(l.begin)] : back), ...rows, ...(l.end ? [railEnd(l.end)] : on)];
}
/** how sharply a traced line turns: a wrong way over a crossover shows up here */
function report(id, pts) {
  let long = 0;
  const sharp = [];
  for (let i = 1; i < pts.length; i++) {
    long += dist(pts[i], pts[i - 1]);
    if (i < 2) continue;
    const [a, b, c] = pts.slice(i - 2, i + 1);
    const cos = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (dist(a, b) * dist(b, c) || 1);
    if (cos < 0.97) sharp.push(`${(long / 1000).toFixed(2)} km ${cos.toFixed(2)}`);
  }
  process.stdout.write(`${id}  ${(long / 1000).toFixed(2)} km  ${sharp.length ? `sharp: ${sharp.join(', ')}` : ''}\n`);
}
/** all lines as traced, before they are cut at the points where they meet */
export function traceAll() {
  return Object.fromEntries(
    Object.entries(LINES).map(([id, l]) => {
      const pts = follow(id, nodesOf(l));
      report(id, pts);
      return [id, pts];
    }),
  );
}
if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(src('harbour_lines.json'), JSON.stringify(traceAll()));
