// Lays out the parts of the city OpenStreetMap has no footprints for, as street blocks that follow the railway.
// Fabric by district is modelled on how each stretch is actually built up; individual buildings are not surveyed.
export const T = { HUT: 0, HUT2: 1, CHAWL: 2, SOCIETY: 3, SHOP: 4, TOWER: 5, SHED: 6, WALL: 7 };
/** share of each frontage: slum (hutments), chawl, soc (housing society 4-7 floors), shop, tower, shed, open; dep = how deep hutments run */
const F = (slum, chawl, soc, shop, tower, shed, open, dep = 60) => ({ slum, chawl, soc, shop, tower, shed, open, dep });
export const FABRIC = {
  CSMT: F(0, 0.35, 0.2, 0.45, 0, 0, 0),
  MSD: F(0, 0.55, 0.05, 0.4, 0, 0, 0),
  SNRD: F(0.02, 0.6, 0.06, 0.32, 0, 0, 0),
  BY: F(0.08, 0.5, 0.14, 0.18, 0.06, 0.04, 0),
  CHG: F(0.1, 0.46, 0.14, 0.1, 0.12, 0.08, 0),
  CRD: F(0.1, 0.42, 0.18, 0.1, 0.14, 0.06, 0),
  PR: F(0.06, 0.38, 0.22, 0.1, 0.18, 0.06, 0),
  DR: F(0.05, 0.34, 0.36, 0.18, 0.07, 0, 0),
  MTN: F(0.04, 0.12, 0.66, 0.1, 0.05, 0, 0.03),
  SION: F(0.36, 0.08, 0.38, 0.1, 0.05, 0, 0.03, 120),
  CLA: F(0.52, 0.08, 0.2, 0.1, 0.05, 0.05, 0, 170),
  VVH: F(0.4, 0.05, 0.36, 0.06, 0.08, 0.05, 0, 110),
  GC: F(0.36, 0.06, 0.38, 0.12, 0.08, 0, 0, 130),
  VK: F(0.38, 0.02, 0.26, 0.04, 0.12, 0.12, 0.06, 130),
  KJRD: F(0.36, 0.02, 0.36, 0.04, 0.12, 0.08, 0.02, 100),
  BND: F(0.4, 0.04, 0.3, 0.06, 0.1, 0.1, 0, 110),
  NHU: F(0.24, 0.02, 0.34, 0.04, 0.2, 0.14, 0.02, 80),
  MLND: F(0.1, 0.06, 0.56, 0.12, 0.14, 0.02, 0),
  TNA: F(0.18, 0.08, 0.48, 0.16, 0.1, 0, 0, 80),
  KLVA: F(0.4, 0.05, 0.42, 0.05, 0.02, 0, 0.06, 110),
  MBQ: F(0.34, 0.03, 0.54, 0.06, 0.03, 0, 0, 100),
  DIVA: F(0.38, 0.05, 0.42, 0.04, 0.01, 0, 0.1, 110),
  KOPR: F(0.18, 0.1, 0.42, 0.04, 0.02, 0, 0.24, 60),
  DI: F(0.08, 0.14, 0.62, 0.13, 0.03, 0, 0),
  THK: F(0.2, 0.12, 0.46, 0.05, 0.05, 0, 0.12, 70),
  KYN: F(0.24, 0.14, 0.42, 0.14, 0.02, 0.02, 0.02, 90),
  VLDI: F(0.42, 0.1, 0.3, 0.05, 0, 0.06, 0.07, 100),
  ULNR: F(0.22, 0.12, 0.3, 0.2, 0, 0.14, 0.02, 80),
  ABH: F(0.24, 0.1, 0.44, 0.08, 0.02, 0.08, 0.04, 70),
  BUD: F(0.08, 0.06, 0.66, 0.08, 0.04, 0, 0.08, 50),
  CCG: F(0, 0.1, 0.4, 0.42, 0.08, 0, 0),
  MEL: F(0, 0.3, 0.34, 0.34, 0.02, 0, 0),
  CYR: F(0, 0.4, 0.26, 0.32, 0.02, 0, 0),
  GTR: F(0, 0.48, 0.2, 0.28, 0.04, 0, 0),
  MMCT: F(0.03, 0.44, 0.2, 0.21, 0.12, 0, 0),
  MX: F(0.12, 0.34, 0.2, 0.06, 0.24, 0.04, 0),
  PL: F(0.08, 0.36, 0.2, 0.08, 0.24, 0.04, 0),
  PBHD: F(0.06, 0.36, 0.26, 0.1, 0.2, 0.02, 0),
  DDR: F(0.03, 0.3, 0.42, 0.2, 0.05, 0, 0),
  MRU: F(0.1, 0.16, 0.56, 0.1, 0.08, 0, 0),
  MM: F(0.42, 0.06, 0.4, 0.08, 0.02, 0, 0.02, 150),
  BA: F(0.4, 0.04, 0.42, 0.12, 0.02, 0, 0, 150),
  KHAR: F(0.12, 0.03, 0.7, 0.13, 0.02, 0, 0),
  STC: F(0.24, 0.04, 0.58, 0.12, 0.02, 0, 0, 70),
  VLP: F(0.08, 0.05, 0.72, 0.12, 0.03, 0, 0),
  ADH: F(0.18, 0.05, 0.5, 0.17, 0.08, 0.02, 0, 80),
  JOS: F(0.24, 0.04, 0.48, 0.08, 0.1, 0.06, 0, 90),
  RMAR: F(0.24, 0.04, 0.48, 0.08, 0.12, 0.04, 0, 80),
  GMN: F(0.14, 0.04, 0.56, 0.1, 0.14, 0.02, 0, 60),
  MDD: F(0.28, 0.04, 0.46, 0.14, 0.08, 0, 0, 90),
  KILE: F(0.14, 0.03, 0.56, 0.1, 0.17, 0, 0),
  BVI: F(0.1, 0.04, 0.6, 0.14, 0.12, 0, 0),
  DIC: F(0.24, 0.03, 0.46, 0.08, 0.17, 0, 0.02, 80),
  MIRA: F(0.04, 0.02, 0.76, 0.1, 0.08, 0, 0),
  BYR: F(0.1, 0.05, 0.68, 0.12, 0.05, 0, 0),
  NIG: F(0.12, 0.05, 0.3, 0.03, 0, 0, 0.5),
  BSR: F(0.08, 0.05, 0.62, 0.12, 0.05, 0.02, 0.06),
  NSP: F(0.16, 0.08, 0.58, 0.1, 0.02, 0.04, 0.02),
  VR: F(0.1, 0.06, 0.62, 0.12, 0.1, 0, 0),
  // the dock side, the hutments of the east, then the planned towns beyond the creek
  DKRD: F(0.16, 0.48, 0.12, 0.12, 0.04, 0.08, 0, 50),
  RRD: F(0.24, 0.26, 0.06, 0.06, 0.02, 0.36, 0, 60),
  CTGN: F(0.16, 0.34, 0.12, 0.06, 0.04, 0.28, 0, 60),
  SVE: F(0.26, 0.3, 0.12, 0.06, 0.08, 0.16, 0.02, 80),
  VDLR: F(0.24, 0.14, 0.42, 0.08, 0.08, 0, 0.04, 80),
  GTBN: F(0.18, 0.1, 0.52, 0.1, 0.07, 0, 0.03, 70),
  CHF: F(0.3, 0.06, 0.48, 0.08, 0.05, 0, 0.03, 90),
  TKNG: F(0.18, 0.02, 0.56, 0.06, 0.14, 0, 0.04, 70),
  CMBR: F(0.26, 0.04, 0.5, 0.12, 0.08, 0, 0, 80),
  GV: F(0.66, 0.04, 0.16, 0.06, 0.06, 0, 0.02, 190),
  MNKD: F(0.62, 0.02, 0.18, 0.04, 0.04, 0.02, 0.08, 170),
  VSH: F(0.03, 0, 0.56, 0.12, 0.21, 0.02, 0.06, 30),
  SNCR: F(0.05, 0, 0.62, 0.08, 0.17, 0.02, 0.06, 30),
  JNJ: F(0.06, 0, 0.6, 0.06, 0.14, 0.06, 0.08, 40),
  NEU: F(0.05, 0, 0.62, 0.1, 0.17, 0, 0.06, 40),
  SWDV: F(0.03, 0, 0.5, 0.1, 0.29, 0, 0.08, 30),
  BEPR: F(0.05, 0, 0.5, 0.12, 0.25, 0, 0.08, 40),
  KHAG: F(0.03, 0, 0.44, 0.08, 0.27, 0, 0.18, 30),
  MANR: F(0.03, 0, 0.32, 0.04, 0.16, 0, 0.45, 30),
  KNDS: F(0.03, 0, 0.4, 0.05, 0.12, 0, 0.4, 30),
  PNVL: F(0.12, 0.06, 0.52, 0.12, 0.1, 0, 0.08, 50),
  KCE: F(0.26, 0.06, 0.52, 0.1, 0.05, 0, 0.01, 90),
  DIGH: F(0.4, 0.02, 0.24, 0.04, 0.08, 0.16, 0.06, 90),
  AIRL: F(0.1, 0, 0.5, 0.06, 0.14, 0.12, 0.08, 50),
  RABE: F(0.24, 0, 0.32, 0.04, 0.06, 0.28, 0.06, 70),
  GNSL: F(0.14, 0, 0.5, 0.06, 0.12, 0.12, 0.06, 50),
  KPHN: F(0.1, 0, 0.58, 0.08, 0.12, 0.08, 0.04, 50),
  TUH: F(0.26, 0, 0.2, 0.08, 0.06, 0.36, 0.04, 80),
};
/** the lines the streets are laid along */
const ALONG = ['C_DF', 'C_DS', 'W_DF', 'H_DM', 'H_DA', 'H_DT', 'H_DV'];
const RURAL = F(0.06, 0.02, 0.16, 0.05, 0, 0.01, 0.7, 30);

/** 2 m occupancy raster over the whole corridor */
export class Raster {
  constructor() {
    this.m = new Map();
  }
  page(i, j, make) {
    const k = i * 100003 + j;
    let p = this.m.get(k);
    if (!p && make) this.m.set(k, (p = new Uint8Array(65536)));
    return p;
  }
  get(x, y) {
    const u = Math.floor(x / 2),
      v = Math.floor(y / 2),
      p = this.page(u >> 8, v >> 8);
    return p ? p[(v & 255) * 256 + (u & 255)] : 0;
  }
  set(x, y, k = 1) {
    const u = Math.floor(x / 2),
      v = Math.floor(y / 2);
    this.page(u >> 8, v >> 8, true)[(v & 255) * 256 + (u & 255)] = k;
  }
  disc(x, y, r, k = 1) {
    for (let a = -r; a <= r; a += 1.6) for (let b = -r; b <= r; b += 1.6) if (a * a + b * b <= r * r) this.set(x + a, y + b, k);
  }
  path(P, r, k = 1) {
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.ceil(L / 2.5));
      for (let q = 0; q <= n; q++) this.disc(a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n, r, k);
    }
  }
  poly(P, k = 1) {
    let a = 1e9,
      b = 1e9,
      c = -1e9,
      d = -1e9;
    for (const p of P) {
      a = Math.min(a, p[0]);
      b = Math.min(b, p[1]);
      c = Math.max(c, p[0]);
      d = Math.max(d, p[1]);
    }
    if (c - a > 3000 || d - b > 3000) {
      for (let i = 0; i < P.length; i++) this.path([P[i], P[(i + 1) % P.length]], 3, k);
    }
    for (let y = Math.floor(b / 2) * 2 + 1; y <= d; y += 2) {
      const X = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++)
        if (P[i][1] > y !== P[j][1] > y) X.push(((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]);
      X.sort((p, q) => p - q);
      for (let i = 0; i + 1 < X.length; i += 2) for (let x = X[i]; x <= X[i + 1]; x += 1.9) this.set(x, y, k);
    }
    for (let i = 0; i < P.length; i++) this.path([P[i], P[(i + 1) % P.length]], 1, k);
  }
  /** is an oriented rectangle clear? */
  rect(x, y, w, d, c, s, pad = 0.4) {
    const W = w / 2 + pad,
      D = d / 2 + pad,
      nx = Math.max(1, Math.ceil((2 * W) / 2)),
      ny = Math.max(1, Math.ceil((2 * D) / 2));
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= ny; j++) {
        const a = -W + (2 * W * i) / nx,
          b = -D + (2 * D * j) / ny;
        if (this.get(x + a * c - b * s, y + a * s + b * c)) return false;
      }
    return true;
  }
  fill(x, y, w, d, c, s) {
    for (let a = -w / 2; a <= w / 2; a += 1.4) for (let b = -d / 2; b <= d / 2; b += 1.4) this.set(x + a * c - b * s, y + a * s + b * c, 2);
  }
}
const FAR = 600; // metres from the railway up to which empty plots are built on
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** walk each line once per side; emit(type,x,y,w,d,h,angle,rnd) and street(points,width) */
export function layCity({ net, occ, gz, nearRail, railAway, emit, street: lay, roadNear, urban, tiles }) {
  const street = (P, w) => {
    if (
      P.some((p) => {
        const r = roadNear(p[0], p[1], 48);
        return r;
      })
    )
      return;
    lay(P, w);
  };
  const S = net.stations,
    order = Object.keys(FABRIC),
    count = {};
  const put = (t, x, y, w, d, h, an, r) => {
    const c = Math.cos(an),
      s = Math.sin(an),
      z = gz(x, y);
    if (z < 0.8 || !occ.rect(x, y, w, d, c, s) || Math.abs(gz(x + 9, y) - gz(x - 9, y)) + Math.abs(gz(x, y + 9) - gz(x, y - 9)) > 7.5) return false;
    occ.fill(x, y, w, d, c, s);
    emit(t, x, y, w, d, h, an, r);
    count[t] = (count[t] || 0) + 1;
    return true;
  };
  const at = (l, s) => {
    const i = Math.max(0, Math.min(l.n - 2, Math.floor(s / 20))),
      f = s / 20 - i,
      p = l.pts,
      a = Math.max(0, i - 5),
      b = Math.min(l.n - 1, i + 6),
      dx = p[b * 3] - p[a * 3],
      dy = p[b * 3 + 1] - p[a * 3 + 1],
      m = Math.hypot(dx, dy);
    return { x: (p[i * 3] + (p[i * 3 + 3] - p[i * 3]) * f) / 100, y: (p[i * 3 + 1] + (p[i * 3 + 4] - p[i * 3 + 1]) * f) / 100, tx: dx / m, ty: dy / m, fl: +l.fl[i] };
  };
  const homes = new Map();
  /** the nearest station and its distance, looked up once for every 50 m square */
  const near = (x, y) => {
    const [i, j] = [Math.floor(x / 50), Math.floor(y / 50)];
    const k = i * 1e5 + j;
    if (!homes.has(k)) homes.set(k, station(i * 50 + 25, j * 50 + 25));
    return homes.get(k);
  };
  const station = (x, y) => {
    let b = null,
      d = 1e9;
    for (const [c, s] of Object.entries(S)) {
      const q = Math.hypot(s.x - x, s.y - y);
      if (q < d) {
        d = q;
        b = c;
      }
    }
    return [b, d];
  };
  for (const id of ALONG) {
    const l = net.lines[id],
      len = (l.n - 1) * 20;
    let block = 0;
    for (let s0 = 40; s0 < len; block++) {
      const R = rng(block * 7331 + id.charCodeAt(0) * 91 + id.length * 7 + id.charCodeAt(2) * 13 + 5),
        BL = 76 + R() * 48,
        mid = at(l, s0 + BL / 2),
        [code, dist] = near(mid.x, mid.y),
        town = FABRIC[code],
        small = !town,
        core = small ? Math.max(0, 1 - dist / 750) : 1;
      for (const side of [-1, 1])
        frontage(
          l,
          s0,
          BL,
          side,
          small ? { ...RURAL, open: 1 - 0.75 * core, soc: 0.3 * core, shop: 0.12 * core, slum: 0.1 * core, chawl: 0.1 * core } : town,
          R,
          small,
          dist,
        );
      s0 += BL + 8;
    }
  }
  const angle = new Map();
  infill();
  return count;
  /** every plot still empty: line it up with the nearest road and try the local building types, largest first */
  function infill() {
    const h = (a, b, c) => {
      let q = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c, 1274126177);
      q = Math.imul(q ^ (q >>> 13), 1274126177);
      return ((q ^ (q >>> 16)) >>> 0) / 4294967296;
    };
    for (const [ix, iy] of tiles)
      for (let x = ix * 1000 + 3; x < ix * 1000 + 1000; x += 6)
        for (let y = iy * 1000 + 3; y < iy * 1000 + 1000; y += 6) {
          if (occ.get(x, y)) continue;
          const rd = railD(x, y);
          if (rd > FAR || rd < 13) continue;
          const U = urban(x, y);
          if (U < 0.04) continue;
          const [code, dist] = near(x, y),
            f = FABRIC[code] || RURAL,
            bx = Math.floor(x / 95),
            by = Math.floor(y / 95),
            pick = h(bx, by, 3),
            village = !FABRIC[code],
            tone = h(bx, by, 7),
            r = h(x, y, 1),
            r2 = h(x, y, 5);
          if (village && h(bx, by, 11) > U * 1.6) continue; // a small town ends in fields: whole plots stay open, more of them further out
          if (r > Math.min(1, U * (FABRIC[code] ? 2.4 : 0.9)) * (1 - f.open * 0.5)) continue;
          const slum = f.slum * (rd < 140 ? 1.5 : rd < 300 ? 0.6 : 0.3);
          let kind =
            pick < slum
              ? 'slum'
              : pick < slum + f.chawl
                ? 'chawl'
                : pick < slum + f.chawl + f.shop * 0.6
                  ? 'shop'
                  : pick < slum + f.chawl + f.shop * 0.6 + f.tower * 0.7
                    ? 'tower'
                    : pick > 0.99 - f.shed * 0.8
                      ? 'shed'
                      : 'soc';
          const road = roadNear(x, y, 60),
            rail = road ? null : near2(x, y),
            an = road ? road.an : rail,
            front = road && road.d < 24;
          const S = {
            slum: [],
            chawl: [
              [24, 11, 'CHAWL', 1.4],
              [15, 10, 'CHAWL', 1],
            ],
            soc: [
              [24, 15, 'SOCIETY', 2.4],
              [17, 13, 'SOCIETY', 1.8],
              [16, 10, 'SOCIETY', 1.5],
              [12, 11, 'SOCIETY', 1.2],
              [10, 9, 'SOCIETY', 1],
            ],
            shop: [
              [12, 14, 'SHOP', 0.2],
              [9, 11, 'SHOP', 0.2],
            ],
            tower: [
              [26, 24, 'TOWER', 5],
              [22, 19, 'TOWER', 3],
              [18, 14, 'SOCIETY', 2],
            ],
            shed: [
              [34, 22, 'SHED', 2],
              [20, 14, 'SHED', 1.5],
            ],
          }[kind];
          const C = front && r2 < 0.45 && kind !== 'tower' ? [[11, 12, 'SHOP', 0.2], ...S] : [...S];
          // small houses only where they belong: on a street front, in the old town, among hutments; other gaps are yards and trees
          if ((front && r2 < 0.5) || (f.chawl > 0.3 && r2 < 0.35)) C.push([8.5, 9, 'SHOP', 0.4]);
          if (kind === 'slum' || (rd < 110 && f.slum > 0.15 && r2 < 0.5)) C.push([6.2, 5.6, 'HUT2', 0.25], [4.4, 4.4, 'HUT', 0.2]);
          for (const [w0, d0, t, pad] of C) {
            const w = w0 * (0.88 + r * 0.24),
              d = d0 * (0.9 + r2 * 0.2),
              c = Math.cos(an),
              s = Math.sin(an);
            if (!occ.rect(x, y, w, d, c, s, pad)) continue;
            const low = 1.4 + tone * 2.8 + r * 0.9;
            const fl = {
              CHAWL: village ? 2 : 3 + r * 2.2,
              SOCIETY: village ? low : tone < 0.3 ? 7.5 + r * 1.5 : 4 + tone * 2.5 + r * 0.8,
              SHOP: 2 + r2 * 2.4,
              TOWER: 16 + r * 24,
              SHED: 2,
            }[t];
            if (put(T[t], x, y, w, d, t === 'HUT' ? 2.7 + r * 0.9 : t === 'HUT2' ? 5 + r * 1.6 : Math.floor(fl) * 3.1, an, (tone + (r - 0.5) * 0.25 + 1) % 1)) break;
          }
        }
  }
  /** rail distance: exact close in, from a coarse grid further off */
  function railD(x, y) {
    const d = railAway(x, y);
    return d < 60 ? nearRail(x, y, 90) : d;
  }
  function near2(x, y) {
    const k = Math.floor(x / 60) * 1e5 + Math.floor(y / 60);
    let a = angle.get(k);
    if (a === undefined) angle.set(k, (a = lineAngle(x, y)));
    return a;
  }
  function lineAngle(x, y) {
    let b = 1e9,
      a = 0;
    for (const id of ALONG) {
      const l = net.lines[id];
      for (let i = 0; i < l.n - 1; i += 6) {
        const q = Math.hypot(l.pts[i * 3] / 100 - x, l.pts[i * 3 + 1] / 100 - y);
        if (q < b) {
          b = q;
          a = Math.atan2(l.pts[i * 3 + 4] - l.pts[i * 3 + 1], l.pts[i * 3 + 3] - l.pts[i * 3]);
        }
      }
    }
    return a;
  }
  function frontage(l, s0, BL, side, f, R, small, dist) {
    const P = (s, o) => {
      const p = at(l, s);
      return [p.x + p.ty * o * side, p.y - p.tx * o * side, Math.atan2(p.ty, p.tx)];
    };
    if (at(l, s0 + BL / 2).fl === 2) return;
    // find where the railway land ends on this side
    let o = 7;
    for (; o < 130; o += 2) {
      const q = P(s0 + BL / 2, o),
        a = P(s0 + 10, o),
        b = P(s0 + BL - 10, o);
      if (nearRail(q[0], q[1], 9) > 7.6 && nearRail(a[0], a[1], 9) > 7.6 && nearRail(b[0], b[1], 9) > 7.6) break;
    }
    if (o > 125) return;
    const reach = small ? 110 : 150;
    let r = R(),
      kind = 'open';
    for (const k of ['slum', 'chawl', 'soc', 'shop', 'tower', 'shed']) {
      if (r < f[k]) {
        kind = k;
        break;
      }
      r -= f[k];
    }
    if (dist < 230 && !small && (kind === 'shed' || kind === 'open')) kind = 'shop';
    if (!small || dist < 300)
      for (let s = s0; s < s0 + BL + 6; s += 20)
        if (kind !== 'slum' || R() < 0.45) {
          const q = P(s + 10, o + 0.4);
          put(T.WALL, q[0], q[1], 20, 0.3, 1.9 + (block(q) % 2) * 0.25, q[2], R());
        }
    o += 1.8;
    if (kind === 'slum') {
      const end = o + f.dep * (0.45 + R() * 0.8);
      o = huts(P, s0, BL, o, end, R);
    }
    let row = 0;
    while (o < reach) {
      let k = kind;
      if (row || kind === 'slum') {
        r = R();
        k = 'open';
        const g = { chawl: f.chawl + f.slum * 0.15, soc: f.soc + f.slum * 0.55, shop: f.shop, tower: f.tower, shed: f.shed, slum: f.slum * 0.3 };
        for (const q of Object.keys(g)) {
          if (r < g[q]) {
            k = q;
            break;
          }
          r -= g[q];
        }
      }
      const w = 7.5 + R() * 3;
      street([P(s0 - 4, o + w / 2), P(s0 + BL * 0.33, o + w / 2), P(s0 + BL * 0.66, o + w / 2), P(s0 + BL + 4, o + w / 2)], w - 2.4);
      o += w + 1;
      const a0 = o;
      if (k === 'slum') o = huts(P, s0, BL, o, o + 40 + R() * 40, R);
      else if (k === 'open') o += 30;
      else o = line(k, P, s0, BL, o, R, row, dist);
      street([P(s0 + BL + 4, a0 - 5), P(s0 + BL + 4, (a0 + o) / 2), P(s0 + BL + 4, o + 4)], 5.4);
      row++;
      if (row > 1 && o > 330 && R() < 0.12) break;
    }
  }
  /** packed hutments with metre-wide lanes: no plot is square, rooflines step, half have an upper floor */
  function huts(P, s0, BL, o, end, R) {
    let lane = 0;
    while (o < end) {
      const d = 4.6 + R() * 2.2;
      let s = s0 + R() * 2;
      while (s < s0 + BL - 2) {
        const w = 3.4 + R() ** 1.5 * 4.2,
          q = P(s + w / 2, o + d / 2),
          up = R() < 0.5;
        if (R() > 0.035) put(up ? T.HUT2 : T.HUT, q[0], q[1], w - 0.12, d + (R() - 0.5) * 0.7, up ? 5 + R() * 1.6 : 2.7 + R() * 0.9, q[2] + (R() - 0.5) * 0.07, R());
        s += w + (R() < 0.12 ? 1.5 : 0.04);
      }
      o += d + (++lane % 2 ? 0.3 : 1.6);
    }
    return o + 1;
  }
  function line(k, P, s0, BL, o, R, row, dist) {
    const spec = { chawl: [25, 11, 3], soc: [20, 15, 5.5], shop: [11, 14, 0.15], tower: [25, 25, 16], shed: [36, 24, 6] }[k],
      rows = k === 'chawl' || k === 'soc' ? 2 : 1,
      tone = R(),
      base = k === 'soc' ? (R() < 0.35 ? 8 : 4 + ((R() * 2) | 0)) : 0;
    for (let j = 0; j < rows; j++) {
      const D = spec[1] * (0.9 + R() * 0.25);
      let s = s0 + 1;
      while (s < s0 + BL - spec[0] * 0.55) {
        const w = Math.min(spec[0] * (0.82 + R() * 0.4), s0 + BL - s),
          q = P(s + w / 2, o + D / 2),
          t = { chawl: T.CHAWL, soc: T.SOCIETY, shop: T.SHOP, tower: T.TOWER, shed: T.SHED }[k];
        const fl =
          k === 'chawl'
            ? 3 + ((R() * 2.4) | 0)
            : k === 'soc'
              ? base + (R() < 0.2 ? 1 : 0)
              : k === 'shop'
                ? 2 + ((R() * 3) | 0)
                : k === 'tower'
                  ? 18 + ((R() * 24) | 0)
                  : 2;
        if (w > spec[0] * 0.5) put(t, q[0], q[1], w, D, fl * 3.1, q[2], (tone + (R() - 0.5) * 0.25 + 1) % 1);
        s += w + spec[2] * (0.7 + R() * 0.6);
      }
      o += D + (k === 'soc' ? 5 : 3.5);
    }
    return o;
  }
  function block(q) {
    return Math.abs(Math.round(q[0] / 90));
  }
}
