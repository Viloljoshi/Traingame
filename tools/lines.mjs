// Trace every running line on the real OSM track geometry. Writes data-src/lines.json
import fs from 'node:fs';
import { st, ways, P, adj, dij, section } from './graph.mjs';
import { src } from './lib.mjs';
const DIRS = {
  KLVA: [1, -1],
  MBQ: [0.3, -1],
  DIVA: [1, 0.1],
  KOPR: [1, 0.5],
  DI: [1, 0.5],
  THK: [1, 0.6],
  KYN: [1, 0.6],
  VLDI: [1, -0.5],
  ULNR: [1, -0.3],
  ABH: [1, -0.3],
  BUD: [1, -1],
  VGI: [0.6, -1],
  SHLU: [0.6, -1],
  NRL: [0.6, -1],
  BVS: [0.6, -1],
  KJT: [0.6, -1],
  PDI: [0.3, -1],
  KLY: [0.1, -1],
  DLV: [0.1, -1],
  LWJ: [0.1, -1],
};
export function tangentAt(c) {
  const p = st[c].p;
  let b = 1e9,
    t;
  for (const w of ways)
    if (!w.svc)
      for (let i = 1; i < w.n.length; i++) {
        const u = P[w.n[i - 1]],
          v = P[w.n[i]],
          L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1,
          f = Math.max(0, Math.min(1, ((p[0] - u[0]) * (v[0] - u[0]) + (p[1] - u[1]) * (v[1] - u[1])) / L / L)),
          d = Math.hypot(u[0] + (v[0] - u[0]) * f - p[0], u[1] + (v[1] - u[1]) * f - p[1]);
        if (d < b) {
          b = d;
          t = [(v[0] - u[0]) / L, (v[1] - u[1]) / L];
        }
      }
  const D = DIRS[c] || [0.1, 1];
  return t[0] * D[0] + t[1] * D[1] < 0 ? [-t[0], -t[1]] : t;
}
const via = (c, o) => {
  const s = section(st[c].p, tangentAt(c));
  let b = s[0];
  for (const x of s) if (Math.abs(x.o - o) < Math.abs(b.o - o)) b = x;
  if (!b || Math.abs(b.o - o) > 2.5) throw new Error(`via ${c} ${o}: ${s.map((x) => x.o.toFixed(0))}`);
  return b.node;
};
const T = {
  // station: offsets (m, right of down direction) of [DS,US,DF,UF,D5,U6]; harbour tracks excluded
  MSD: [2, 13, 17, 21],
  SNRD: [6, 16, 22, 25],
  BY: [-12, -8, 7, 10],
  CHG: [8, 17, 22, 25],
  CRD: [-6, 6, 15, 18],
  PR: [-19, undefined, 12, 22],
  MTN: [-7, 6, 11, 22],
  SION: [-13, -8, 5, 9],
  VVH: [8, 23, 28, 32, 64, 69],
  GC: [-25, -20, -7, -3, 10, 19],
  VK: [7, 11, 25, 28, 42, 46],
  KJRD: [6, 20, 26, 30, 35, 40],
  BND: [6, 10, 22, 27, 40, 49],
  NHU: [-11, 10, 14, 18, 26, 31],
  MLND: [-12, -7, 6, 12, 23, 28],
  TNA: [17, 22, ...(process.env.TN ? JSON.parse(process.env.TN) : [])],
  KLVA: [18, 22],
  MBQ: [-41, -36, -20, -15],
  DIVA: [15, 29, 34, 47, 52, 57],
  KOPR: [17, 26, 30, 35, 41, 46],
  DI: [24, 27, 43, 47, 59, 64],
  THK: [5, 19, 26, 32, 35, 41],
  KYN: [31, 44, 54, 73, 77, 93],
};
const W = {
  MEL: [-13, -6, 5, 10],
  CYR: [-9, -4, 4, 9],
  GTR: [15, 19, 30, 36],
  MX: [-5, 9, 14, 19],
  PL: [-14, -10, 7, 10],
  PBHD: [-7, 5, 12, 16],
  DDR: [7, 11, 28, 31],
  MRU: [-6, 10, 15, 21],
  MM: [11, 15, 28, 32],
  KHAR: [-10, 5, 10, 25],
  STC: [-25, -9, -5, 10, 13],
  VLP: [-9, 8, 12, 23, 27],
  ADH: [24, 45, 50, 64, 69],
  JOS: [-15, -2, 2, 16, 22],
  RMAR: [-5, 11, 16, 20, 25],
  GMN: [-15, -10, 10, 15],
  MDD: [17, 22, 35, 40, 51],
  KILE: [7, 13, 24, 29],
  BVI: [-73, -68, -56, -34],
  DIC: [-35, -30, -15, -10],
  MIRA: [-29, -25, -10, -7],
  NIG: [-16, -9, 10, 16],
  BSR: [-26, -13, -8, 4],
  NSP: [19, 23, 39, 43],
};
const ends = (c, R = 400) => {
  const p = st[c].p,
    o = [];
  adj.forEach((a, i) => {
    if (new Set(a.map((x) => x[0])).size === 1) {
      const d = Math.hypot(P[i][0] - p[0], P[i][1] - p[1]);
      if (d < R) o.push([i, P[i][0] - p[0], P[i][1] - p[1]]);
    }
  });
  return o.sort((a, b) => a[1] - b[1]);
};
const nearest = (c) => {
  let b = 1e9,
    r;
  P.forEach((q, i) => {
    const d = Math.hypot(q[0] - st[c].p[0], q[1] - st[c].p[1]);
    if (d < b) {
      b = d;
      r = i;
    }
  });
  return r;
};
if (process.argv[2] === 'ends') {
  for (const c of ['CSMT', 'CCG', 'VR', 'KHPI', 'KSRA'])
    console.log(
      c,
      ends(c)
        .map((e) => `${e[1].toFixed(0)},${e[2].toFixed(0)}`)
        .join(' | '),
    );
  process.exit();
}
export { via, nearest, ends };
if (process.argv[1].endsWith('topo.mjs')) {
  await (await import('./topo_run.mjs')).run({ via, tangentAt });
  process.exit();
}
const out = {};
const route = (id, v, meta) => {
  let r = [];
  for (let i = 1; i < v.length; i++) {
    const q = dij(v[i - 1], v[i]);
    if (!q) {
      console.log(id, 'NO PATH', i);
      return;
    }
    r.push(...(r.length ? q.slice(1) : q));
  }
  let L = 0,
    turns = 0,
    X = 0;
  for (let i = 1; i < r.length; i++) {
    const a = P[r[i - 1]],
      b = P[r[i]],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    L += d;
    const w = adj[r[i - 1]].find((e) => e[0] === r[i])[2];
    if (w.svc) X += d;
    if (i > 1) {
      const z = P[r[i - 2]];
      const ax = a[0] - z[0],
        ay = a[1] - z[1],
        bx = b[0] - a[0],
        by = b[1] - a[1];
      const cs = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
      if (cs < 0.9) {
        turns++;
        console.log('   sharp', id, (L / 1000).toFixed(2), cs.toFixed(2));
      }
    }
  }
  console.log(id.padEnd(8), (L / 1000).toFixed(2), 'km  service-track m', X.toFixed(0), 'sharp', turns);
  const flags = [];
  for (let i = 1; i < r.length; i++) {
    const t = adj[r[i - 1]].find((e) => e[0] === r[i])[2].tags;
    flags.push(t.tunnel === 'yes' ? 2 : t.bridge ? 1 : 0);
  }
  flags.push(flags.at(-1));
  out[id] = { ...meta, pts: r.map((i, k) => [+P[i][0].toFixed(2), +P[i][1].toFixed(2), flags[k]]) };
};
const E0 = ends('CSMT'),
  E1 = ends('CCG');
const names = ['DS', 'US', 'DF', 'UF', 'D5', 'U6'];
const col = (tab, k) =>
  Object.entries(tab)
    .filter(([, o]) => o[k] !== undefined)
    .map(([c, o]) => via(c, o[k]));
const pick = (E, tgt) => E.reduce((a, b) => (Math.hypot(b[1] - tgt[0], b[2] - tgt[1]) < Math.hypot(a[1] - tgt[0], a[2] - tgt[1]) ? b : a))[0];
const CS = JSON.parse(process.env.CS || 'null'),
  CC = JSON.parse(process.env.CC || 'null');
for (let k = 0; k < 6; k++) {
  const v = col(T, k);
  route(
    'C_' + names[k],
    k < 4
      ? [
          pick(
            E0,
            [
              [-53, 4],
              [-41, 5],
              [-29, 6],
              [-7, 29],
            ][k],
          ),
          ...v,
        ]
      : v,
    { sys: 'CR' },
  );
}
route('C_DSE', [via('KYN', 54), via('VLDI', -7), via('ULNR', -26), via('ABH', 7), via('BUD', -22), via('SHLU', 12), via('NRL', -11), via('BVS', -8), via('KJT', 20)], {
  sys: 'CR',
});
route('C_USE', [via('KYN', 77), via('VLDI', 8), via('ULNR', -21), via('ABH', 10), via('BUD', -18), via('SHLU', 15), via('NRL', -7), via('BVS', 8), via('KJT', 24)], {
  sys: 'CR',
});
route('C_KP', [via('KJT', 20), via('KLY', 5), via('DLV', -7), via('LWJ', 6), nearest('KHPI')], { sys: 'CR' });
route(
  'C_DNE',
  [
    via('KYN', 31),
    via('SHAD', -18),
    via('ABY', -14),
    via('TLA', -12),
    via('KDV', -10),
    via('VSD', -28),
    via('ASO', -14),
    via('ATG', -12),
    via('THS', -17),
    via('KE', -17),
    via('OMB', 8),
    nearest('KSRA'),
  ],
  { sys: 'CR' },
);
route(
  'C_UNE',
  [
    via('KYN', 44),
    via('SHAD', -13),
    via('ABY', -6),
    via('TLA', 6),
    via('KDV', -5),
    via('VSD', -13),
    via('ASO', 7),
    via('ATG', 7),
    via('THS', -14),
    via('KE', 8),
    via('OMB', 12),
    nearest('KSRA'),
  ],
  { sys: 'CR' },
);
const VRE = {
  0: [
    [-11, -35],
    [-4, 39],
  ],
  1: [
    [-7, -33],
    [-4, 39],
  ],
};
for (let k = 0; k < 5; k++) {
  const v = col(W, k);
  if (k < 4) {
    v.unshift(
      pick(
        E1,
        [
          [8, -147],
          [20, -144],
          [32, -142],
          [44, -140],
        ][k],
      ),
    );
    if (k > 1) v.push(via('VR', k === 2 ? 5 : 11));
    else if ((process.env.VR ||= '1')) v.push(pick(ends('VR'), VRE[k][+process.env.VR - 1]));
  }
  route('W_' + names[k], v, { sys: 'WR' });
}
for (const [n, e] of [['C_B5', [-21, 7]]]) route(n, [pick(E0, e), via('MSD', 17)], { sys: 'CR' });
fs.writeFileSync(src('lines.json'), JSON.stringify(out));
