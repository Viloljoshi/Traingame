import { readGz, readCsv, proj } from './lib.mjs';
export const st = Object.fromEntries(readCsv('stations.csv').map((s) => [s.station_code, { ...s, p: proj(+s.lat, +s.lon) }]));
export const ways = readGz('rail_overpass.json.gz').elements;
const id = new Map();
export const P = [],
  adj = [];
const nd = (g) => {
  const k = g.lat + ',' + g.lon;
  let i = id.get(k);
  if (i === undefined) {
    i = P.length;
    id.set(k, i);
    P.push(proj(g.lat, g.lon));
    adj.push([]);
  }
  return i;
};
for (const w of ways) {
  const t = (w.tags ||= {});
  w.n = w.geometry.map(nd);
  w.svc = t.service || '';
  const c = { crossover: 12, yard: 4, siding: 4, spur: 6 }[w.svc] || 1;
  for (let i = 1; i < w.n.length; i++) {
    const a = w.n[i - 1],
      b = w.n[i],
      d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
    adj[a].push([b, d * c + (w.svc ? 5 : 0), w]);
    adj[b].push([a, d * c + (w.svc ? 5 : 0), w]);
  }
}
export function dij(a, b, ban) {
  const D = new Float64Array(P.length).fill(1e18),
    pr = new Int32Array(P.length).fill(-1),
    h = [[0, a]];
  D[a] = 0;
  const push = (x) => {
    h.push(x);
    let i = h.length - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (h[p][0] <= h[i][0]) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
  };
  const pop = () => {
    const r = h[0],
      l = h.pop();
    if (h.length) {
      h[0] = l;
      let i = 0;
      for (;;) {
        let m = i,
          q = 2 * i + 1;
        if (q < h.length && h[q][0] < h[m][0]) m = q;
        if (q + 1 < h.length && h[q + 1][0] < h[m][0]) m = q + 1;
        if (m === i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return r;
  };
  while (h.length) {
    const [d, u] = pop();
    if (d > D[u]) continue;
    if (u === b) break;
    for (const [v, w] of adj[u]) {
      let x = w * (ban && ban.has(v) ? 3 : 1);
      const pu = pr[u]; // no sharp reversals
      if (pu >= 0) {
        const ax = P[u][0] - P[pu][0],
          ay = P[u][1] - P[pu][1],
          bx = P[v][0] - P[u][0],
          by = P[v][1] - P[u][1];
        if (ax * bx + ay * by < 0.6 * Math.hypot(ax, ay) * Math.hypot(bx, by)) x += 3000;
      }
      if (d + x < D[v]) {
        D[v] = d + x;
        pr[v] = u;
        push([D[v], v]);
      }
    }
  }
  const r = [];
  for (let u = b; u >= 0; u = pr[u]) r.push(u);
  return r.length > 1 ? r.reverse() : null;
}
// tracks crossing a line through p perpendicular to unit tangent t; offset + = right of travel
export function section(p, [tx, ty], R = 95) {
  const out = [];
  for (const w of ways)
    for (let i = 1; i < w.n.length; i++) {
      const u = P[w.n[i - 1]],
        v = P[w.n[i]];
      const du = (u[0] - p[0]) * tx + (u[1] - p[1]) * ty,
        dv = (v[0] - p[0]) * tx + (v[1] - p[1]) * ty;
      if (du * dv > 0 || du === dv) continue;
      const f = du / (du - dv);
      const o = (u[0] + (v[0] - u[0]) * f - p[0]) * ty - (u[1] + (v[1] - u[1]) * f - p[1]) * tx;
      if (Math.abs(o) < R) out.push({ o, w, node: Math.abs(du) < Math.abs(dv) ? w.n[i - 1] : w.n[i], svc: w.svc });
    }
  return out.sort((a, b) => a.o - b.o).filter((x, i, a) => !i || x.o - a[i - 1].o > 0.8);
}
