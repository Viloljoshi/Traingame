import { st, P, adj, section } from './graph.mjs';
import { ROUTES } from './lib.mjs';
// heading-aware forward search: from a node, going roughly in the direction of travel, no reversals, crossovers forbidden
function reach(s, dir, targets, maxL) {
  const best = new Map();
  const q = [[0, s, -1]];
  const res = new Map();
  const D = new Map([[s, 0]]);
  while (q.length) {
    let m = 0;
    for (let i = 1; i < q.length; i++) if (q[i][0] < q[m][0]) m = i;
    const [d, u, pu] = q.splice(m, 1)[0];
    if (d > maxL) continue;
    if (targets.has(u) && !res.has(u)) res.set(u, d);
    for (const [v, , w] of adj[u]) {
      if (v === pu || w.svc === 'crossover') continue;
      const bx = P[v][0] - P[u][0],
        by = P[v][1] - P[u][1],
        bl = Math.hypot(bx, by);
      let ax = dir[0],
        ay = dir[1],
        lim = 0.3;
      if (pu >= 0) {
        ax = P[u][0] - P[pu][0];
        ay = P[u][1] - P[pu][1];
        lim = 0.93;
      }
      if (ax * bx + ay * by < lim * Math.hypot(ax, ay) * bl) continue;
      const nd = d + bl * (w.svc ? 1.0001 : 1);
      if (nd < (D.get(v) ?? 1e9) - 0.01) {
        D.set(v, nd);
        q.push([nd, v, u]);
      }
    }
  }
  return res;
}
export function run({ tangentAt }) {
  for (const [k, r] of Object.entries(ROUTES)) {
    if (process.argv[2] && k !== process.argv[2]) continue;
    console.log('##', k);
    for (let i = 1; i < r.codes.length; i++) {
      const a = r.codes[i - 1],
        b = r.codes[i];
      if (k === 'CR_NE' && i < 25) continue;
      const ta = tangentAt(a),
        sa = section(st[a].p, ta).filter((x) => !/yard|siding/.test(x.svc)),
        sb = section(st[b].p, tangentAt(b));
      const tg = new Map(sb.map((x) => [x.node, x.o]));
      const str = Math.hypot(st[a].p[0] - st[b].p[0], st[a].p[1] - st[b].p[1]);
      console.log(
        a,
        '->',
        b,
        sa
          .map((x) => {
            const q = reach(x.node, ta, tg, str * 1.35 + 300);
            return `${x.o.toFixed(0)}${x.svc[0] || ''}:[${[...q.keys()].map((n) => tg.get(n).toFixed(0)).join(',')}]`;
          })
          .join(' '),
      );
    }
  }
}
