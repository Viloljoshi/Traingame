// Bakes scenery beside the running lines into 1 km tiles: public/data/world/<ix>_<iy>.json plus index.json.
// Buildings, water, parks, roads: OpenStreetMap (ODbL). Where the map is thin, plausible filler buildings are added and flagged.
import fs from 'node:fs';
import { ROOT, src, proj, readGz } from './lib.mjs';
import { elev as measured } from './fetch_dem.mjs';
import { withoutBridges } from './world/crossing.mjs';
import { layCity, Raster } from './city_blocks.mjs';
import { waters, widthOf } from './world/water.mjs';
import { distanceTo } from './world/distance.mjs';
import { railway, platformDistance, blend } from './world/railway.mjs';

const TILE = 1000,
  REACH = 700,
  GRID = 25,
  STEP = TILE / (GRID - 1);
const net = JSON.parse(fs.readFileSync(ROOT + '/public/data/net.json'));
const yards = JSON.parse(fs.readFileSync(ROOT + '/public/data/yards.json')).yards.flatMap((y) =>
  y.tracks.map((t) => Array.from({ length: t.p.length / 3 }, (_, i) => t.p.slice(i * 3, i * 3 + 3).map((v) => v / 10))),
);
const { platforms, net: running } = railway();
const toPlatform = platformDistance(platforms);
const elev = withoutBridges([running.lines.H_DM], measured); // the creek at Vashi
const out = ROOT + '/public/data/world';
fs.mkdirSync(out, { recursive: true });
const hash = (a, b, c = 0) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const stage = (name) => process.stdout.write(`${(process.cpuUsage().user / 1e6).toFixed(0)} s  ${name}\n`);

/* ---------- spatial hash of every rail, and of the running lines with height ---------- */
class Hash {
  constructor(c) {
    this.c = c;
    this.m = new Map();
  }
  add(x, y, v) {
    const k = Math.floor(x / this.c) + ',' + Math.floor(y / this.c);
    let a = this.m.get(k);
    if (!a) this.m.set(k, (a = []));
    a.push(v);
  }
  near(x, y, r, f) {
    const c = this.c,
      x0 = Math.floor((x - r) / c),
      x1 = Math.floor((x + r) / c),
      y0 = Math.floor((y - r) / c),
      y1 = Math.floor((y + r) / c);
    for (let i = x0; i <= x1; i++)
      for (let j = y0; j <= y1; j++) {
        const a = this.m.get(i + ',' + j);
        if (a) for (const v of a) f(v);
      }
  }
}
const lineH = new Hash(100),
  railH = new Hash(50);
const tiles = new Map();
const tile = (x, y) => {
  const k = Math.floor(x / TILE) + '_' + Math.floor(y / TILE);
  return tiles.get(k);
};
for (const l of Object.values(net.lines)) {
  for (let i = 0; i < l.n; i++) {
    const x = l.pts[i * 3] / 100,
      y = l.pts[i * 3 + 1] / 100,
      z = l.pts[i * 3 + 2] / 100;
    const v = [x, y, z, +l.fl[i]];
    lineH.add(x, y, v);
    railH.add(x, y, v);
    if (i % 5 === 0)
      for (const dx of [-REACH, 0, REACH])
        for (const dy of [-REACH, 0, REACH]) {
          const k = Math.floor((x + dx) / TILE) + '_' + Math.floor((y + dy) / TILE);
          if (!tiles.has(k)) tiles.set(k, { ix: Math.floor((x + dx) / TILE), iy: Math.floor((y + dy) / TILE), b: [], f: [], w: [], g: [], r: [], s: [], t: [], fill: 0 });
        }
  }
}
const nearLine = (x, y, r) => {
  let d = r * r,
    b = null;
  lineH.near(x, y, r, (v) => {
    const q = (v[0] - x) ** 2 + (v[1] - y) ** 2;
    if (q < d) {
      d = q;
      b = v;
    }
  });
  return b && { d: Math.sqrt(d), v: b };
};
const railDist = (x, y, r) => {
  let d = r * r;
  railH.near(x, y, r, (v) => {
    const q = (v[0] - x) ** 2 + (v[1] - y) ** 2;
    if (q < d) d = q;
  });
  return Math.sqrt(d);
};

/* ---------- yards and sidings: the game draws them from yards.json, here they only keep the ground free ---------- */
const yardH = new Hash(50);
for (const P of yards)
  for (let i = 1; i < P.length; i++)
    for (const f of [0, 0.5]) {
      const [x, y] = [0, 1].map((k) => P[i - 1][k] + (P[i][k] - P[i - 1][k]) * f);
      yardH.add(x, y, [x, y]);
      railH.add(x, y, [x, y]);
    }
const inYard = (x, y) => {
  let hit = false;
  yardH.near(x, y, 4, (v) => (hit ||= Math.hypot(v[0] - x, v[1] - y) < 4));
  return hit;
};
/* ---------- other rails (sidings, yards) as scenery ---------- */
let sidings = 0;
for (const e of readGz('rail_overpass.json.gz').elements) {
  if (e.type !== 'way' || !e.geometry || !/^(rail|light_rail|subway|narrow_gauge)$/.test(e.tags?.railway || '') || e.tags.tunnel === 'yes') continue;
  if (e.tags.railway === 'subway' || e.tags.railway === 'light_rail') continue;
  let run = [];
  const flush = () => {
    if (run.length > 2) {
      const t = tile(...run[0]);
      if (t) {
        t.s.push(run);
        sidings++;
      }
    }
    run = [];
  };
  const P = e.geometry.map((g) => proj(g.lat, g.lon));
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(L / 15));
    for (let k = 0; k < n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n,
        y = a[1] + ((b[1] - a[1]) * k) / n;
      const own = nearLine(x, y, 40);
      railH.add(x, y, [x, y]);
      // running lines are sampled every 20 m, so measure sideways offset along the neighbour's direction
      const off = own ? sideways(own.v, x, y) : 99;
      if (off < 3.4 || !tile(x, y) || inYard(x, y) || toPlatform(x, y) < 1.5) flush();
      else {
        run.push([x, y, own ? own.v[2] : null]);
        if (run.length > 40) {
          const last = run.at(-1);
          flush();
          run = [last];
        }
      }
    }
  }
  flush();
}
function sideways(v, x, y) {
  let best = 99;
  lineH.near(v[0], v[1], 26, (w) => {
    if (w === v) return;
    const dx = w[0] - v[0],
      dy = w[1] - v[1],
      m = Math.hypot(dx, dy);
    if (m < 12 || m > 26) return;
    const o = Math.abs((x - v[0]) * dy - (y - v[1]) * dx) / m;
    if (o < best) best = o;
  });
  return best;
}

stage('rails read');
/* ---------- terrain height grid, blended to the formation level ---------- */
const ground = (x, y) => {
  let z = elev(x, y);
  if (z < 1.2) z = Math.min(z, -1.5);
  let wz = 0,
    w = 0,
    dmin = 1e9,
    bridge = false,
    tun = -1e9;
  lineH.near(x, y, 170, (v) => {
    const d = Math.hypot(v[0] - x, v[1] - y);
    if (d > 170) return;
    if (v[3] === 2) {
      if (d < 45) tun = Math.max(tun, v[2] + 11 - d * 0.05);
      return;
    }
    if (v[3] === 1) {
      if (d < 45 && d < dmin) bridge = true;
      if (d < dmin) dmin = d;
      return;
    }
    if (d < dmin) {
      dmin = d;
      bridge = false;
    }
    const q = 1 / (d * d + 30);
    w += q;
    wz += q * v[2];
  });
  if (tun > -1e8 && dmin > 30) return Math.max(z, tun);
  if (bridge) return Math.min(z, w ? wz / w - 5.5 : z);
  if (!w || dmin > 160) return z;
  const f = dmin < 34 ? 1 : Math.max(0, 1 - (dmin - 34) / 110),
    s = f * f * (3 - 2 * f);
  return z * (1 - s) + (wz / w - 0.75) * s;
};
for (const t of tiles.values()) {
  t.h = [];
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) t.h.push(Math.round(ground(t.ix * TILE + i * STEP, t.iy * TILE + j * STEP) * 10));
}
const gz = (x, y) => {
  const t = tile(x, y);
  if (!t) return elev(x, y);
  const u = (x - t.ix * TILE) / STEP,
    v = (y - t.iy * TILE) / STEP,
    i = Math.min(GRID - 2, u | 0),
    j = Math.min(GRID - 2, v | 0),
    a = u - i,
    b = v - j,
    H = (p, q) => t.h[q * GRID + p] / 10;
  return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b;
};

stage('ground');
/* ---------- OSM polygons and roads ---------- */
const inside = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
};
const area = (P) => {
  let a = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1];
  return a / 2;
};
const centre = (P) => [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
const simplify = (P, d) => {
  const o = [P[0]];
  for (let i = 1; i < P.length - 1; i++) if (Math.hypot(P[i][0] - o.at(-1)[0], P[i][1] - o.at(-1)[1]) > d) o.push(P[i]);
  o.push(P.at(-1));
  return o;
};
const roadH = new Hash(60),
  occ = new Hash(25),
  ras = new Raster(),
  wet = [],
  rivers = [],
  marsh = [],
  green = [];
const seen = new Set();
const files = fs.readdirSync(src('osm')).filter((f) => f.endsWith('.json'));
const each = (k, f) => {
  for (const n of files)
    if (n.startsWith(k))
      for (const e of JSON.parse(fs.readFileSync(src('osm/' + n))).elements) {
        if (seen.has(e.type + e.id)) continue;
        seen.add(e.type + e.id);
        f(e);
      }
};
const ROAD = { motorway: 16, trunk: 15, primary: 13, secondary: 10, tertiary: 8, unclassified: 6, residential: 6, footway: 2.4 };
each('ctx', (e) => {
  const T = e.tags || {};
  const rings = e.type === 'relation' ? (e.members || []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry) : e.geometry ? [e.geometry] : [];
  for (const G of rings) {
    const P = simplify(
      G.map((g) => proj(g.lat, g.lon)),
      3,
    );
    if (P.length < 2) continue;
    if (T.highway) {
      const w = ROAD[T.highway];
      if (!w || T.tunnel) continue;
      let run = [];
      for (let i = 1; i < P.length; i++) {
        const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]),
          n = Math.max(1, Math.ceil(L / 22));
        for (let k = i === 1 ? 0 : 1; k <= n; k++) run.push([P[i - 1][0] + ((P[i][0] - P[i - 1][0]) * k) / n, P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * k) / n]);
      }
      const br = T.bridge === 'yes' ? 1 : 0;
      for (const p of run) occ.add(p[0], p[1], [p[0], p[1], w / 2 + 2]);
      if (T.highway !== 'footway') {
        ras.path(run, w / 2 + 1.2);
        for (let i = 1; i < run.length; i++)
          roadH.add((run[i][0] + run[i - 1][0]) / 2, (run[i][1] + run[i - 1][1]) / 2, [
            (run[i][0] + run[i - 1][0]) / 2,
            (run[i][1] + run[i - 1][1]) / 2,
            Math.atan2(run[i][1] - run[i - 1][1], run[i][0] - run[i - 1][0]),
          ]);
      }
      for (let i = 0; i < run.length - 1; i += 30) {
        const s = run.slice(i, i + 31),
          t = tile(...s[0]);
        if (t && s.length > 1) t.r.push({ w, br, foot: T.highway === 'footway' ? 1 : 0, p: s });
      }
      continue;
    }
    if (T.waterway) {
      const w = widthOf(e);
      ras.path(P, w / 2 + 5);
      for (const p of P) occ.add(p[0], p[1], [p[0], p[1], w / 2 + 5]);
      rivers.push({ P, w });
      continue;
    }
    if (P.length < 4) continue;
    const kind = T.natural === 'water' ? 'w' : T.natural || T.leisure || T.landuse;
    if (!kind || T.railway) continue;
    if (kind === 'w' || kind === 'water') {
      wet.push(P);
      ras.poly(P);
      ras.path([...P, P[0]], 5);
    } else if (kind === 'wetland') {
      marsh.push(P);
      ras.poly(P);
    } else if (kind !== 'industrial') {
      green.push(P);
      if (kind !== 'farmland' && kind !== 'scrub') ras.poly(P);
      const t = tile(...centre(P)) || tile(...P[0]);
      if (t) t.g.push({ k: kind, p: P });
    }
  }
});
// 12 to 40 floors for the towers; most of the housing stock is 3 to 7
const LEV = {
  house: 2,
  hut: 1,
  shed: 1,
  industrial: 2,
  warehouse: 2,
  school: 3,
  train_station: 2,
  roof: 1,
  retail: 2,
  commercial: 5,
  apartments: 7,
  residential: 5,
  office: 9,
  hospital: 5,
  temple: 2,
  mosque: 2,
  church: 3,
};
let nb = 0,
  hit = 0,
  unknown = 0;
each('bld', (e) => {
  if (!e.geometry || e.geometry.length < 4) return;
  let P = simplify(
    e.geometry.map((g) => proj(g.lat, g.lon)),
    1.2,
  );
  P.pop();
  if (P.length < 3) return;
  const [cx, cy] = centre(P),
    t = tile(cx, cy);
  if (!t) return;
  const T = e.tags,
    A = Math.abs(area(P));
  if (A < 12) return;
  if (T.building === 'train_station' || T.building === 'roof' || T.railway) return; // stations are modelled separately
  if (
    P.some((p, i) => {
      const q = P[(i + 1) % P.length],
        n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6);
      for (let k = 0; k < n; k++) if (railDist(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, 14) < 5.6) return true;
      return false;
    })
  ) {
    hit++;
    return;
  }
  if (area(P) < 0) P.reverse();
  ras.poly(P);
  const r = hash(e.id, 7);
  let h = parseFloat(T.height) || 0;
  if (!h) {
    let lv = parseInt(T['building:levels']) || 0;
    if (!lv) {
      unknown++;
      lv =
        LEV[T.building] ||
        (A < 60 ? 1 : A < 160 ? 2 + ((r * 3) | 0) : A < 900 ? 3 + ((r * 5) | 0) + (r > 0.9 ? 9 : 0) : A < 2500 ? 3 + ((r * 4) | 0) : 2 + ((r * 2) | 0));
    }
    h = lv * 3.1 + 1;
  }
  t.b.push({ h, P, k: A < 60 || h < 5 ? 1 : h > 45 ? 3 : /industrial|warehouse|shed/.test(T.building) ? 2 : 0, r });
  nb++;
  for (let i = 0; i < P.length; i++) {
    const q = P[(i + 1) % P.length],
      n = Math.ceil(Math.hypot(q[0] - P[i][0], q[1] - P[i][1]) / 12);
    for (let k = 0; k < n; k++)
      occ.add(P[i][0] + ((q[0] - P[i][0]) * k) / n, P[i][1] + ((q[1] - P[i][1]) * k) / n, [
        P[i][0] + ((q[0] - P[i][0]) * k) / n,
        P[i][1] + ((q[1] - P[i][1]) * k) / n,
        5,
      ]);
  }
  occ.add(cx, cy, [cx, cy, Math.sqrt(A) / 2]);
});

stage('map read');
/* ---------- filler where the map has nothing: density falls away from the city ---------- */
const S = net.stations,
  densAt = new Map(),
  /** how built-up the map makes a place, 0 to 1, looked up once for every 50 m square */
  dens = (x, y) => {
    const [i, j] = [Math.floor(x / 50), Math.floor(y / 50)];
    const k = i * 1e5 + j;
    if (!densAt.has(k)) densAt.set(k, density(i * 50 + 25, j * 50 + 25));
    return densAt.get(k);
  },
  density = (x, y) => {
    let b = 0;
    for (const [c, s] of Object.entries(S)) {
      const d = Math.hypot(s.x - x, s.y - y);
      const [r, k] = RURAL[c] || [1500, 0.85];
      b = Math.max(b, k * Math.max(0, 1 - Math.max(0, d - r * 0.4) / r));
    }
    return b;
  };
const RURAL = {
  VGI: [450, 0.35],
  SHLU: [350, 0.25],
  NRL: [700, 0.4],
  BVS: [350, 0.25],
  KJT: [850, 0.48],
  PDI: [250, 0.12],
  KLY: [250, 0.15],
  DLV: [250, 0.15],
  LWJ: [300, 0.2],
  KHPI: [650, 0.38],
  TLA: [900, 0.6],
  KDV: [400, 0.3],
  VSD: [400, 0.35],
  ASO: [600, 0.45],
  ATG: [300, 0.25],
  THS: [300, 0.2],
  KE: [300, 0.2],
  OMB: [250, 0.1],
  KSRA: [600, 0.45],
  NIG: [700, 0.4],
  BUD: [1300, 0.8],
  ABY: [900, 0.6],
  DIVA: [1300, 0.85],
  MANR: [1000, 0.6],
  KNDS: [1000, 0.6],
};
const free = (x, y, r) => {
  let ok = true;
  occ.near(x, y, r + 22, (v) => {
    if (ok && Math.hypot(v[0] - x, v[1] - y) < r + v[2]) ok = false;
  });
  return ok;
};
let nf = 0,
  nt = 0,
  nm = 0;
for (const l of Object.values(net.lines)) {
  const P = [];
  for (let i = 0; i < l.n; i++) if (+l.fl[i] !== 2) P.push([l.pts[i * 3] / 100, l.pts[i * 3 + 1] / 100]);
  for (let i = 1; i < P.length; i++) if (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < 30) ras.path([P[i - 1], P[i]], 5.5);
}
for (const t of tiles.values()) for (const r of t.s) ras.path(r, 4);
for (const P of yards) ras.path(P, 4.2);
for (const j of running.jns.values()) ras.path(blend(j), 4.6); // the curves from one track to another
for (const { rows } of platforms) for (const r of rows) for (let k = -3; k <= r.w + 3; k += 2) ras.disc(r.x + r.rx * k, r.y + r.ry * k, 3);
/** quick answer to "is this place inside one of these outlines" */
const within = (outlines) => {
  const r = new Raster();
  for (const P of outlines) r.poly(P);
  return (x, y) => r.get(x, y) === 1;
};
const [isWet, isGreen, isMarsh] = [wet, green, marsh].map(within);
const water = waters(rivers, wet, { size: TILE, height: (x, y) => (tile(x, y) ? Math.min(elev(x, y), gz(x, y)) : elev(x, y)), wet: isWet });
for (const t of tiles.values()) t.w = water.into(t.ix, t.iy);
stage('kept free');
const railAway = distanceTo([...railH.m.values()].flat(), 20, REACH);
const nearRails = (x, y) => {
  const d = railAway(x, y);
  return d < 60 ? railDist(x, y, 90) : d;
};
const kinds = layCity({
  railAway,
  net,
  occ: ras,
  tiles: [...tiles.values()].map((t) => [t.ix, t.iy]),
  urban: (x, y) => dens(x, y),
  roadNear: (x, y, r) => {
    let d = r,
      b = null;
    roadH.near(x, y, r, (v) => {
      const q = Math.hypot(v[0] - x, v[1] - y);
      if (q < d) {
        d = q;
        b = v;
      }
    });
    return b && { d, an: b[2] };
  },
  gz,
  nearRail: railDist,
  street: (P, w) => {
    const Q = [];
    for (const p of P) {
      if (ras.get(p[0], p[1]) === 1 || !tile(p[0], p[1]) || gz(p[0], p[1]) < 0.6) {
        if (Q.length > 1) tile(...Q[0])?.r.push({ w, br: 0, foot: 0, p: Q.slice() });
        Q.length = 0;
      } else Q.push([p[0], p[1]]);
    }
    if (Q.length > 1) tile(...Q[0])?.r.push({ w, br: 0, foot: 0, p: Q.slice() });
    ras.path(P, w / 2 + 0.4, 3);
  },
  emit: (k, x, y, w, d, h, an, r) => {
    const t = tile(x, y);
    if (!t) return;
    t.f.push([k, x, y, w, d, h, an, r]);
    nf++;
  },
});
console.log('laid out', kinds);
stage('city laid out');
// trees wherever something green could stand: street edges, compounds, the railway margin
for (const t of tiles.values())
  for (let x = t.ix * TILE + 5; x < (t.ix + 1) * TILE; x += 11)
    for (let y = t.iy * TILE + 5; y < (t.iy + 1) * TILE; y += 11) {
      const r = hash(x, y),
        r2 = hash(x, y, 3),
        r3 = hash(x, y, 5),
        px = x + (r - 0.5) * 9,
        py = y + (r2 - 0.5) * 9,
        rd = nearRails(px, py);
      if (rd > 455 || rd < 8.5 || gz(px, py) < 0.6 || isWet(px, py) || isMarsh(px, py)) continue;
      const g = isGreen(px, py),
        D = dens(px, py);
      const hill = Math.hypot(gz(px + 20, py) - gz(px - 20, py), gz(px, py + 20) - gz(px, py - 20)) / 40;
      if (r2 > (g ? 0.5 : D > 0.5 || rd < 30 ? 0.3 : 0.26 + Math.min(0.42, hill * 1.9))) continue;
      if (!g && (ras.get(px, py) || ras.get(px + 2, py) || ras.get(px, py + 2) || ras.get(px - 2, py) || ras.get(px, py - 2))) continue;
      if (g && !free(px, py, 1)) continue;
      t.t.push([px, py, 4.5 + r3 * 7.5, hash(x, y, 11) < 0.15 ? 1 : 0]);
      nt++;
    }

stage('trees');
// mangrove on the mud between the tides
const TIDE = 0.6;
for (const t of tiles.values())
  for (let x = t.ix * TILE + 4; x < (t.ix + 1) * TILE; x += 8)
    for (let y = t.iy * TILE + 4; y < (t.iy + 1) * TILE; y += 8) {
      const [px, py] = [x + (hash(x, y, 21) - 0.5) * 7, y + (hash(x, y, 22) - 0.5) * 7];
      const low = gz(px, py) < TIDE + 0.8;
      if (!(isMarsh(px, py) || low) || isWet(px, py) || hash(x, y, 23) > 0.62) continue;
      const rd = nearRails(px, py);
      if (rd > 420 || rd < 11 || (!isMarsh(px, py) && ras.get(px, py))) continue;
      const shore = isMarsh(px, py) || [0, 1, 2, 3, 4, 5].some((k) => isWet(px + Math.cos(k * 1.05) * 55, py + Math.sin(k * 1.05) * 55));
      if (!shore) continue;
      t.t.push([px, py, 2.6 + hash(x, y, 24) * 3, 2, Math.max(gz(px, py), -0.2)]);
      nm++;
    }

stage('mangroves');
/* ---------- write ---------- */
const R = Math.round;
let bytes = 0;
const index = [];
for (const [k, t] of tiles) {
  const X = t.ix * TILE,
    Y = t.iy * TILE,
    q = (P) => P.flatMap((p) => [R((p[0] - X) * 10), R((p[1] - Y) * 10)]);
  const o = {
    h: t.h,
    b: t.b.map((b) => {
      const z = Math.min(...b.P.map((p) => gz(p[0], p[1])));
      return [R(b.h * 10), R(z * 10) - 5, b.k, R(b.r * 255), ...q(b.P)];
    }),
    w: t.w.map((w) => [R(w.w * 10), ...w.P.flatMap((p) => [R((p[0] - X) * 10), R((p[1] - Y) * 10), R(p[2] * 10)])]),
    g: t.g.map((g) => q(g.p)),
    r: t.r.map((r) => [(r.w * 10) | 0, r.br + 2 * r.foot, ...q(r.p)]),
    s: t.s.map((s) => s.flatMap((p) => [R((p[0] - X) * 10), R((p[1] - Y) * 10), R((p[2] ?? gz(p[0], p[1]) + 0.75) * 10)])),
    f: t.f.flatMap(([k, x, y, w, d, h, an, r]) => [k, R((x - X) * 10), R((y - Y) * 10), R(gz(x, y) * 10), R(w * 10), R(d * 10), R(h * 10), R(an * 100), R(r * 255)]),
    t: t.t.map((p) => [R((p[0] - X) * 10), R((p[1] - Y) * 10), R((p[4] ?? gz(p[0], p[1])) * 10), R(p[2] * 10), p[3]]).flat(),
  };
  const j = JSON.stringify(o);
  bytes += j.length;
  fs.writeFileSync(`${out}/${k}.json`, j);
  index.push(k);
}
fs.writeFileSync(out + '/index.json', JSON.stringify({ tile: TILE, grid: GRID, tiles: index }));
console.log(
  `${tiles.size} tiles, ${(bytes / 1e6).toFixed(1)} MB; mapped buildings ${nb} (${unknown} heights estimated, ${hit} dropped on tracks), filler ${nf}, trees ${nt}, mangroves ${nm}, waters ${rivers.length + wet.length}, scenery rail runs ${sidings}`,
);
