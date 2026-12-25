// lines.json + DEM + OSM names -> public/data/net.json, dem.bin
import fs from 'node:fs';
import { src, ROOT, ROUTES, readGz } from './lib.mjs';
import { st } from './graph.mjs';
import { elev } from './fetch_dem.mjs';
const RAW = JSON.parse(fs.readFileSync(src('lines.json')));
const len = (p) => {
  let s = 0;
  const S = [0];
  for (let i = 1; i < p.length; i++) S.push((s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])));
  return S;
};
function resample(p, step) {
  const S = len(p),
    L = S.at(-1),
    o = [];
  let j = 0;
  for (let s = 0; s <= L; s += step) {
    while (j < S.length - 2 && S[j + 1] < s) j++;
    const f = (s - S[j]) / (S[j + 1] - S[j] || 1);
    o.push([p[j][0] + (p[j + 1][0] - p[j][0]) * f, p[j][1] + (p[j + 1][1] - p[j][1]) * f, p[f > 0.5 ? j + 1 : j][2]]);
  }
  return o;
}
const gauss = (n, sig, get) => {
  const R = Math.ceil(sig * 3),
    w = [];
  for (let k = -R; k <= R; k++) w.push(Math.exp((-k * k) / 2 / sig / sig));
  const o = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const r = Math.min(R, i, n - 1 - i);
    let a = 0,
      b = 0;
    for (let k = -r; k <= r; k++) {
      a += get(i + k) * w[k + R];
      b += w[k + R];
    }
    o[i] = a / b;
  }
  return o;
};
function dekink(p) {
  // drop a there-and-back zigzag
  for (let i = 2; i < p.length; i++) {
    const c = (k) => {
      const a = p[k - 2],
        b = p[k - 1],
        d = p[k];
      const x = b[0] - a[0],
        y = b[1] - a[1],
        u = d[0] - b[0],
        v = d[1] - b[1];
      return (x * u + y * v) / (Math.hypot(x, y) * Math.hypot(u, v) || 1);
    };
    if (c(i) < -0.5) {
      let j = i + 1;
      while (j < p.length && c(j) > -0.5) j++;
      const B = p[j - 1],
        A = p[i - 1];
      const bl = Math.hypot(A[0] - B[0], A[1] - B[1]);
      let k = i - 1,
        s = 0;
      while (k > 0 && s < bl) {
        s += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
        k--;
      }
      console.log('dekink', bl.toFixed(0), 'm');
      return dekink([...p.slice(0, k), ...p.slice(j)]);
    }
  }
  return p;
}
const ext = (p, m) => {
  const a = p.at(-4) || p[0],
    b = p.at(-1),
    d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [...p, [b[0] + ((b[0] - a[0]) / d) * m, b[1] + ((b[1] - a[1]) / d) * m, 0]];
};
const R = (k) => dekink(RAW[k].pts),
  rev = (p) => [...p].reverse();
const joined = {
  C_DS: ['CR', 1, ext([...R('C_DS'), ...R('C_DNE').slice(1)], 150)],
  C_US: ['CR', -1, ext([...R('C_US'), ...R('C_UNE').slice(1)], 150)],
  C_DF: ['CR', 1, ext([...R('C_DF'), ...R('C_DSE').slice(1), ...R('C_KP').slice(1)], 150)],
  C_UF: ['CR', -1, ext([...R('C_UF').slice(0, -3), ...R('C_USE').slice(3, -1), ...R('C_KP').slice(4)], 150)],
  C_D5: ['CR', 1, ext(R('C_D5'), 300)],
  C_U6: ['CR', -1, ext(R('C_U6'), 300)],
  W_DS: ['WR', 1, ext(R('W_DS'), 170)],
  W_US: ['WR', -1, ext(R('W_US'), 170)],
  W_DF: ['WR', 1, ext(R('W_DF'), 170)],
  W_UF: ['WR', -1, ext(R('W_UF'), 170)],
  W_D5: ['WR', 1, R('W_D5')],
};
const grid = new Map(),
  key = (x, y) => Math.round(x / 60) + ',' + Math.round(y / 60);
const lines = {};
for (const [id, [sys, dir, raw]] of Object.entries(joined)) {
  let p = resample(raw, 10);
  const X = gauss(p.length, 2.6, (i) => p[i][0]),
    Y = gauss(p.length, 2.6, (i) => p[i][1]);
  p = p.map((q, i) => [X[i], Y[i], q[2]]);
  let z = p.map((q) => Math.max(4, elev(q[0], q[1]))); // interpolate through tunnels and across bridges
  for (let i = 0; i < p.length; i++)
    if (p[i][2] === 2) {
      let j = i;
      while (j < p.length && p[j][2] === 2) j++;
      if (j - i > 8) {
        const a = Math.max(0, i - 6),
          b = Math.min(p.length - 1, j + 6),
          za = z[a],
          zb = z[b];
        for (let k = a; k <= b; k++) z[k] = za + ((zb - za) * (k - a)) / (b - a);
      }
      i = j;
    }
  let g = gauss(z.length, 45, (i) => z[i]);
  g = g.map((v, i) => {
    let w = 0,
      zz = 0,
      bd = 1e9;
    const cx = Math.round(p[i][0] / 60),
      cy = Math.round(p[i][1] / 60);
    for (let a = -2; a < 3; a++)
      for (let b = -2; b < 3; b++)
        for (const q of grid.get(cx + a + ',' + (cy + b)) || []) {
          const d = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]);
          if (d < bd) {
            bd = d;
            zz = q[2];
          }
        }
    w = bd < 70 ? 1 : bd < 110 ? (110 - bd) / 40 : 0;
    return v * (1 - w) + zz * w;
  });
  z = gauss(g.length, 10, (i) => g[i]);
  p.forEach((q, i) => {
    if (i % 2 === 0) {
      const k = key(q[0], q[1]);
      (grid.get(k) || grid.set(k, []).get(k)).push([q[0], q[1], z[i]]);
    }
  });
  if (dir < 0) {
    p.reverse();
    z = [...z].reverse();
  }
  const o = resample(
    p.map((q, i) => [q[0], q[1], i]),
    20,
  );
  lines[id] = {
    sys,
    dir,
    pts: o.flatMap((q) => [Math.round(q[0] * 100), Math.round(q[1] * 100), Math.round(z[q[2]] * 100)]),
    fl: o.map((q) => p[q[2]][2]).join(''),
    n: o.length,
    st: {},
  };
}
const codes = { CR: [...new Set([...ROUTES.CR_SE.codes, ...ROUTES.CR_NE.codes])], WR: ROUTES.WR.codes };
for (const [id, l] of Object.entries(lines)) {
  for (const c of codes[l.sys]) {
    let b = 1e9,
      bi = 0;
    for (let i = 0; i < l.n; i++) {
      const d = Math.hypot(l.pts[i * 3] / 100 - st[c].p[0], l.pts[i * 3 + 1] / 100 - st[c].p[1]);
      if (d < b) {
        b = d;
        bi = i;
      }
    }
    if (b < 125) l.st[c] = bi * 20;
  }
  const L = (l.n - 1) * 20;
  for (const c of ['CSMT', 'CCG', 'KSRA', 'KHPI', 'VR'])
    if (codes[l.sys].includes(c) && !/5|6/.test(id)) {
      const s = l.st[c];
      if (s === undefined && (c === 'CSMT' || c === 'CCG')) l.st[c] = l.dir > 0 ? 0 : L;
      if (l.st[c] !== undefined) l.st[c] = Math.max(175, Math.min(L - 175, l.st[c]));
    }
  console.log(id, (L / 1000).toFixed(2), Object.keys(l.st).length, 'stations; missing', codes[l.sys].filter((c) => l.st[c] === undefined).join(' '));
}
// platforms from real track gaps
const at = (l, s) => {
  const f = Math.max(0, Math.min(l.n - 1.001, s / 20)),
    i = Math.floor(f),
    t = f - i,
    p = l.pts;
  const g = (k) => (p[i * 3 + k] + (p[i * 3 + 3 + k] - p[i * 3 + k]) * t) / 100;
  const dx = p[i * 3 + 3] - p[i * 3],
    dy = p[i * 3 + 4] - p[i * 3 + 1],
    m = Math.hypot(dx, dy) || 1;
  return [g(0), g(1), dx / m, dy / m];
};
const FASTP = new Set('CSMT BY DR CLA GC VK BND MLND TNA DIVA DI KYN CCG MEL CYR GTR MMCT DDR BA ADH BVI DIC MIRA BYR NIG BSR NSP VR'.split(' '));
const plats = [];
for (const sys of ['CR', 'WR'])
  for (const c of codes[sys]) {
    const ref = lines[sys[0] + '_DS'].st[c] !== undefined ? sys[0] + '_DS' : sys[0] + '_DF';
    const s0 = lines[ref].st[c];
    const [x, y, tx, ty] = at(lines[ref], s0);
    const row = [];
    for (const [id, l] of Object.entries(lines))
      if (l.sys === sys && l.st[c] !== undefined) {
        const q = at(l, l.st[c]);
        const al = (q[0] - x) * tx + (q[1] - y) * ty;
        const q2 = at(l, l.st[c] - al * l.dir);
        row.push([(q2[0] - x) * ty - (q2[1] - y) * tx, id]);
        l.st[c] = Math.round((l.st[c] - al * l.dir) * 10) / 10;
      }
    row.sort((a, b) => a[0] - b[0]);
    const served = new Set();
    const single = row.length > 1 && Math.abs(row[1][0] - row[0][0]) < 1.6;
    if (single) {
      plats.push([c, null, row[0][1], 6.5]);
      row.forEach((r) => served.add(r[1]));
    } else
      for (let i = 1; i < row.length; i++) {
        const g = row[i][0] - row[i - 1][0];
        if (g >= 7.5 && g < 34) {
          const sf = (id) => /_[DU]S$/.test(id) || FASTP.has(c) || c === 'JOS';
          if (sf(row[i][1]) || sf(row[i - 1][1])) {
            plats.push([c, row[i - 1][1], row[i][1], 0]);
            if (g < 26) {
              served.add(row[i][1]);
            }
            served.add(row[i - 1][1]);
          }
        }
      }
    row.forEach((r, i) => {
      const need = !/_[DU][56]$/.test(r[1]) && (/_[DU]S$/.test(r[1]) || FASTP.has(c) || row.length <= 2);
      if (served.has(r[1]) || !need) return;
      const lg = i ? r[0] - row[i - 1][0] : 99,
        rg = i < row.length - 1 ? row[i + 1][0] - r[0] : 99;
      if (lg >= rg && lg > 6) plats.push([c, null, r[1], 6.5]);
      else if (rg > 6) plats.push([c, r[1], null, 6.5]);
      else {
        console.log('  unserved', c, r[1], row.map((q) => q[0].toFixed(0) + q[1]).join(' '));
        return;
      }
      served.add(r[1]);
    });
    lines[ref].served ||= {};
    for (const id of served) (lines[id].pf ||= []).push(c);
  }
const osmN = Object.fromEntries(
  readGz('stations_overpass.json.gz')
    .elements.filter((e) => e.tags?.name)
    .map((e) => ['node/' + e.id, e.tags]),
);
const stations = {};
const HI = { CSMT: ['छत्रपति शिवाजी महाराज टर्मिनस', 'छत्रपती शिवाजी महाराज टर्मिनस'], SHLU: ['शेलू', 'शेलू'] };
for (const c of new Set([...codes.CR, ...codes.WR])) {
  const t = osmN[st[c].osm_element] || {};
  // people and the loudspeakers say plain "Kalyan", never "Kalyan Junction"
  const plain = (name) => name.replace(/ \(.*\)/, '').replace(/ (Junction|जंक्शन)$/, '');
  stations[c] = {
    n: plain(st[c].name),
    hi: plain(HI[c]?.[0] || t['name:hi'] || ''),
    mr: plain(HI[c]?.[1] || t['name:mr'] || ''),
    x: Math.round(st[c].p[0]),
    y: Math.round(st[c].p[1]),
  };
}
console.log(
  'no hindi:',
  Object.entries(stations)
    .filter(([, s]) => !s.hi)
    .map((e) => e[0] + ':' + e[1].n + '/' + e[1].mr)
    .join(' '),
);
console.log(
  'no marathi:',
  Object.entries(stations)
    .filter(([, s]) => !s.mr)
    .map((e) => e[0])
    .join(' '),
);
for (const l of Object.values(lines)) delete l.served;
// coarse terrain grid
const xs = [],
  ys = [];
for (const l of Object.values(lines))
  for (let i = 0; i < l.n; i++) {
    xs.push(l.pts[i * 3] / 100);
    ys.push(l.pts[i * 3 + 1] / 100);
  }
const D = 150,
  x0 = Math.floor(Math.min(...xs.filter((_, i) => i % 9 === 0)) / D) * D - 5250,
  y0 = Math.floor(Math.min(...ys.filter((_, i) => i % 9 === 0)) / D) * D - 5250;
const nx = Math.ceil((Math.max(...xs.filter((_, i) => i % 9 === 0)) + 5250 - x0) / D),
  ny = Math.ceil((Math.max(...ys.filter((_, i) => i % 9 === 0)) + 5250 - y0) / D);
const dem = new Int16Array(nx * ny);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) dem[j * nx + i] = Math.round(elev(x0 + i * D, y0 + j * D) * 10);
fs.writeFileSync(ROOT + '/public/data/dem.bin', Buffer.from(dem.buffer));
const { fixFlags } = await import('./fix_flags.mjs');
fs.writeFileSync(ROOT + '/public/data/net.json', JSON.stringify(fixFlags({ stations, lines, plats, order: codes, routes: ROUTES, dem: { x0, y0, d: D, nx, ny } })));
for (const c of ['BY', 'DR', 'GC', 'TNA', 'KYN', 'KJT', 'KHPI', 'ADH', 'BVI', 'CCG', 'CSMT', 'VR'])
  console.log(
    c,
    plats
      .filter((p) => p[0] === c)
      .map((p) => `${p[1] || '|'}=${p[2] || '|'}`)
      .join('  '),
  );
console.log('size', fs.statSync(ROOT + '/public/data/net.json').size, dem.byteLength);
