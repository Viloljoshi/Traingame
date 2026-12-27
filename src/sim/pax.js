// Passenger demand. Daily boardings (thousands) and workplace share are modelled estimates, shaped by hour and direction.
const B = {
  CSMT: [310, 0.95],
  MSD: [60, 0.85],
  SNRD: [30, 0.7],
  BY: [100, 0.6],
  CHG: [40, 0.6],
  CRD: [50, 0.75],
  PR: [60, 0.8],
  DR: [270, 0.6],
  MTN: [35, 0.5],
  SION: [75, 0.45],
  CLA: [210, 0.55],
  VVH: [45, 0.55],
  GC: [240, 0.5],
  VK: [90, 0.55],
  KJRD: [80, 0.55],
  BND: [110, 0.3],
  NHU: [45, 0.3],
  MLND: [120, 0.35],
  TNA: [300, 0.42],
  KLVA: [45, 0.15],
  MBQ: [80, 0.12],
  DIVA: [90, 0.08],
  KOPR: [50, 0.08],
  DI: [250, 0.15],
  THK: [40, 0.12],
  KYN: [215, 0.25],
  VLDI: [45, 0.15],
  ULNR: [95, 0.25],
  ABH: [90, 0.15],
  BUD: [104, 0.1],
  VGI: [20, 0.08],
  SHLU: [8, 0.08],
  NRL: [25, 0.2],
  BVS: [8, 0.2],
  KJT: [25, 0.2],
  PDI: [1, 0.2],
  KLY: [1.5, 0.2],
  DLV: [1, 0.2],
  LWJ: [2, 0.2],
  KHPI: [12, 0.3],
  SHAD: [55, 0.1],
  ABY: [30, 0.1],
  TLA: [85, 0.1],
  KDV: [12, 0.1],
  VSD: [10, 0.15],
  ASO: [30, 0.15],
  ATG: [6, 0.2],
  THS: [4, 0.2],
  KE: [3, 0.2],
  OMB: [1, 0.2],
  KSRA: [14, 0.2],
  CCG: [330, 0.96],
  MEL: [50, 0.9],
  CYR: [75, 0.75],
  GTR: [65, 0.75],
  MMCT: [70, 0.7],
  MX: [60, 0.8],
  PL: [120, 0.85],
  PBHD: [80, 0.8],
  DDR: [290, 0.6],
  MRU: [25, 0.55],
  MM: [60, 0.5],
  BA: [240, 0.65],
  KHAR: [60, 0.45],
  STC: [110, 0.5],
  VLP: [80, 0.5],
  ADH: [320, 0.6],
  JOS: [120, 0.4],
  RMAR: [60, 0.45],
  GMN: [210, 0.5],
  MDD: [190, 0.4],
  KILE: [210, 0.3],
  BVI: [300, 0.3],
  DIC: [100, 0.15],
  MIRA: [180, 0.12],
  BYR: [170, 0.15],
  NIG: [35, 0.1],
  BSR: [140, 0.2],
  NSP: [210, 0.08],
  VR: [210, 0.1],
};
/** the same for those who use the Harbour and Trans-Harbour platforms */
const HARBOUR = {
  CSMT: [105, 0.95],
  MSD: [36, 0.88],
  SNRD: [15, 0.7],
  DKRD: [14, 0.7],
  RRD: [13, 0.7],
  CTGN: [10, 0.6],
  SVE: [26, 0.6],
  VDLR: [54, 0.45],
  GTBN: [36, 0.35],
  CHF: [18, 0.5],
  CLA: [84, 0.55],
  TKNG: [21, 0.4],
  CMBR: [50, 0.4],
  GV: [56, 0.25],
  MNKD: [52, 0.2],
  VSH: [75, 0.55],
  SNCR: [32, 0.5],
  JNJ: [22, 0.45],
  NEU: [54, 0.35],
  SWDV: [16, 0.3],
  BEPR: [48, 0.6],
  KHAG: [54, 0.2],
  MANR: [32, 0.15],
  KNDS: [28, 0.15],
  PNVL: [68, 0.25],
  KCE: [9, 0.5],
  MM: [15, 0.5],
  BA: [44, 0.65],
  KHAR: [9, 0.45],
  STC: [15, 0.5],
  VLP: [11, 0.55],
  ADH: [40, 0.65],
  JOS: [18, 0.4],
  RMAR: [9, 0.45],
  GMN: [26, 0.5],
  TNA: [92, 0.4],
  DIGH: [9, 0.3],
  AIRL: [30, 0.65],
  RABE: [26, 0.6],
  GNSL: [26, 0.45],
  KPHN: [29, 0.4],
  TUH: [32, 0.6],
};
/** daily boardings and workplace share at a station of a railway */
const figures = (sys, c) => (sys === 'HB' ? HARBOUR[c] : B[c]) || NONE;
const g = (h, m, s) => Math.exp(-((h - m) ** 2) / 2 / s / s);
/** share of the day's trips starting each hour, split home->work and work->home and other */
export const profile = (h, weekend) =>
  weekend
    ? { am: 0.025 * g(h, 10.5, 2.5), pm: 0.03 * g(h, 19, 2.5), ot: h > 5 && h < 23.7 ? 0.038 : 0.004 }
    : { am: 0.125 * g(h, 8.7, 1.25), pm: 0.118 * g(h, 18.9, 1.55), ot: h > 5 && h < 23.5 ? 0.02 : h > 23.5 || h < 1 ? 0.006 : 0.002 };
const NONE = [5, 0.3]; // a station without figures of its own
const PATIENCE = 25; // minutes' worth of arrivals that a platform holds at most; the others go by road or another way
const TAKES = 0.92; // of those a train is good for, how many want to get on this one
const DAY = 1440;

/** which stations can be reached from each, and how many trains an hour call there, by direction */
class Service {
  /** @param {object[]} trips of the day */
  constructor(trips) {
    this.calls = new Map();
    this.beyond = new Map();
    for (const { sys, dir, k, s } of trips) {
      if (k !== 'L') continue;
      s.forEach(([c, at], i) => {
        const key = sys + c + dir;
        if (!this.calls.has(key)) {
          this.calls.set(key, new Float32Array(24));
          this.beyond.set(key, new Set());
        }
        this.calls.get(key)[Math.floor((((at % DAY) + DAY) % DAY) / 60)]++;
        for (let n = i + 1; n < s.length; n++) this.beyond.get(key).add(s[n][0]);
      });
    }
  }
  /** trains an hour about the time h, never less than one in two hours */
  trains(sys, c, dir, h) {
    const n = this.calls.get(sys + c + dir);
    if (!n) return 0.5;
    const k = Math.floor(h);
    return Math.max(0.5, (n[(k + 23) % 24] + n[k] * 2 + n[(k + 1) % 24]) / 4);
  }
}

export class Demand {
  /** @param {object} net, @param {boolean} weekend, @param {object[]} trips of the day, to know which trains go where */
  constructor(net, weekend = false, trips = []) {
    this.net = net;
    this.weekend = weekend;
    this.service = new Service(trips);
    this.wait = {};
    this.last = {};
    this.up = {};
    this.seq = { CR: net.order.CR, WR: net.order.WR };
    this.branches(net.order.HB);
    for (const [sys, o] of Object.entries(this.seq)) {
      const all = { w: 0, r: 0 };
      for (const c of o) {
        const [b, w] = B[c] || NONE;
        all.w += b * w;
        all.r += b * (1 - w);
      }
      let w = 0,
        r = 0;
      for (const c of o) {
        const [b, k] = B[c] || NONE;
        this.up[sys + c] = { w: w / all.w, r: r / all.r };
        w += b * k;
        r += b * (1 - k);
      }
    }
  }
  /** the Harbour lines branch: what lies towards the terminus of a station, and what beyond, is told by where its trains go */
  branches(codes = []) {
    const sum = (dir, c, share) => [...(this.service.beyond.get(`HB${c}${dir}`) || [])].reduce((all, x) => all + share(figures('HB', x)), 0);
    const part = (c, share) => {
      const [up, down] = [sum(-1, c, share), sum(1, c, share)];
      return up / (up + down || 1);
    };
    for (const c of codes) this.up[`HB${c}`] = { w: part(c, ([b, w]) => b * w), r: part(c, ([b, w]) => b * (1 - w)) };
  }
  /** passengers per minute arriving on the platform for a direction (-1 towards the terminus) */
  rate(sys, c, dir, min) {
    const h = (min / 60) % 24,
      [b, w] = figures(sys, c),
      p = profile(h, this.weekend),
      u = this.up[sys + c];
    const share = (x) => (dir < 0 ? x : 1 - x);
    const am = p.am * 2 * (1 - w) * share(u.w),
      pm = p.pm * 2 * w * share(u.r),
      ot = p.ot * share((u.w + u.r) / 2);
    return Math.max(0, (b * 1000 * (am + pm + ot)) / 60);
  }
  /** minutes between two trains */
  gap(sys, c, dir, min) {
    return Math.min(20, 60 / this.service.trains(sys, c, dir, (min / 60) % 24));
  }
  waiting(sys, c, dir, min) {
    const k = c + dir;
    const last = this.last[k] ?? min - this.gap(sys, c, dir, min);
    return (this.wait[k] || 0) + this.rate(sys, c, dir, min) * Math.max(0, Math.min(20, min - last));
  }
  /** how many people want to go to a station at this time of the day, against the others */
  pull(sys, c, p) {
    const [b, w] = figures(sys, c);
    return b * (p.am * w + p.pm * (1 - w) + p.ot * 0.5 + 1e-5);
  }
  /**
   * What a train is good for: the share of those on the platform who can use it, and the share of those on board who get down here,
   * and how many minutes' worth of arrivals have gathered for it since the trains before.
   * People for the far end of the line have only the few trains that go there, so those are fuller than the ones that turn back early.
   */
  use(sys, c, dir, min, ahead) {
    const h = (min / 60) % 24;
    const p = profile(h, this.weekend);
    const each = (x) => this.pull(sys, x, p) / this.service.trains(sys, x, dir, h);
    let served = 0;
    let there = 0;
    for (const x of ahead) {
      served += this.pull(sys, x, p);
      there += each(x);
    }
    let all = 0;
    for (const x of this.service.beyond.get(sys + c + dir) || ahead) all += this.pull(sys, x, p);
    if (!ahead.length) return { on: 0, off: 1, minutes: 0 };
    const here = each(c);
    return { on: Math.min(1, served / (all || served)), off: here / (there + here), minutes: (60 * there) / (all || served) };
  }
  /** passengers in a train that is already on its way, before it calls at the i-th of its stations */
  aboard(sys, dir, codes, i, min, cap) {
    let load = 0;
    for (let k = 0; k < i; k++) {
      const c = codes[k];
      const q = this.use(sys, c, dir, min, codes.slice(k + 1));
      load = Math.min(cap, load * (1 - q.off) + this.rate(sys, c, dir, min) * Math.min(PATIENCE, q.minutes) * TAKES);
    }
    return Math.round(load);
  }
  /** exchange passengers for a train; returns { on, off, left } */
  exchange(sys, c, dir, min, load, cap, stopsAhead) {
    const k = c + dir,
      W = this.waiting(sys, c, dir, min),
      q = this.use(sys, c, dir, min, stopsAhead);
    const off = Math.round(load * q.off);
    const want = W * TAKES * q.on;
    const on = Math.round(Math.min(want, Math.max(0, cap - (load - off))));
    this.wait[k] = Math.min(Math.max(0, W - on), this.rate(sys, c, dir, min) * PATIENCE);
    this.last[k] = min;
    return { on, off, left: Math.round(want - on) };
  }
}
export const crowdWord = (f) => (f < 0.25 ? 'Light' : f < 0.5 ? 'Seats full' : f < 0.75 ? 'Crowded' : f < 0.95 ? 'Packed' : 'Super dense crush');
