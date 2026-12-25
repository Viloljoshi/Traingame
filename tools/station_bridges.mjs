// Plans the bridges of a station: their height over the wires, pillars clear of every track, stairs that land on platforms or beside the line, lifts.
import { Walk, crossings, inRect, rect, round, spread } from './station_plan.mjs';
import { clean } from './station_roofs.mjs';

/** height of the walking or driving surface above the rails: the wire portals reach 7.9 m */
const FLOOR = { fob: 8.6, skywalk: 8.6, deck: 8.6, road: 9.5, metro: 13.4, rail: 9.7, pipe: 8.8 };
const SPAN = { fob: 15, skywalk: 15, deck: 13, road: 20, metro: 25, rail: 30, pipe: 30 };
const WALKED = new Set(['fob', 'skywalk', 'deck']);
const RUN = 15.2; // length of a stair from the bridge down to a platform
const DOWN = 18.4; // and down to the street

class Bridge {
  constructor(q, b) {
    this.kind = b.kind;
    this.name = b.name || '';
    this.w = Math.min(b.kind === 'deck' ? 60 : 40, Math.max(b.kind === 'pipe' ? 2 : 2.6, b.width || 4));
    this.walk = new Walk(b.line.map(q.xy));
    this.roofed = b.roofed ?? b.kind === 'fob';
    this.colour = clean(b.colour) || '#b5b3aa';
    this.note = `${b.name || ''} ${b.note || ''}`;
    this.want = (b.stairs || []).map((s) => ({ from: q.xy(s.from), to: q.xy(s.to) }));
    this.lift = !!b.lift;
    this.escalator = !!b.escalator;
    this.goesOn = !!b.goesOn;
    this.rise = b.rise || 0; // metres above the usual height, for floors beside a line that crosses overhead
    this.posts = [];
  }
  data() {
    return {
      k: this.kind,
      n: this.name,
      w: round(this.w, 10),
      z: round(this.z),
      roof: +this.roofed,
      c: this.colour,
      p: this.walk.P.flat().map((v) => round(v, 10)),
      t: this.posts,
      s: this.look(),
      go: +this.goesOn,
      ...(this.kind === 'road' && this.over[1] > 0 ? { h: this.over } : {}),
    };
  }
  /** how it is built, as far as the notes tell */
  look() {
    const t = this.note.toLowerCase();
    return {
      side: /lattice|truss/.test(t) ? 'truss' : /open|bare|parapet/.test(t) ? 'low' : /new|wide|mrvc/.test(t) || this.w > 8.5 ? 'plate' : '',
      top: /round|arch|vault/.test(t) ? 'round' : /flat|smooth|deck/.test(t) || this.w > 16 ? 'flat' : '',
      stripe: +/strip/.test(t),
      red: +/red|brown/.test(t),
    };
  }
}
/** the bridges in the notes, measured on the map; the level is that of the highest rail they cross */
export function planBridges(q, list) {
  return list.map((note) => {
    const b = new Bridge(q, note);
    let top = -Infinity;
    b.over = [Infinity, -Infinity]; // the stretch that has to stay high, over the tracks
    for (let s = 0; s <= b.walk.len; s += 4) {
      const p = b.walk.at(s);
      q.index.near(p.x, p.y, b.w / 2 + 14, (d, z, piece) => {
        if (piece.flag === 2) return;
        top = Math.max(top, z);
        b.over = [Math.min(b.over[0], s - 8), Math.max(b.over[1], s + 8)];
      });
    }
    b.base = top > -1e6 ? top : q.rail0;
    return b;
  });
}
const covered = (a, b) => {
  let n = 0;
  let all = 0;
  for (let s = 0; s <= a.walk.len; s += 3) {
    const p = a.walk.at(s);
    all++;
    if (b.walk.project(p.x, p.y).d < Math.max(4, b.w * 0.5)) n++;
  }
  return n / all;
};
const family = (b) => (WALKED.has(b.kind) ? 'walk' : b.kind);
/** stations that stand side by side share bridges: each is kept once, with the stairs noted for either */
export function dropDoubles(sites) {
  for (const a of sites)
    for (const b of sites) {
      if (a === b || Math.hypot(a.s.x - b.s.x, a.s.y - b.s.y) > 900) continue;
      for (const p of [...a.bridges])
        for (const o of b.bridges) {
          if (!a.bridges.includes(p) || family(p) !== family(o) || p.walk.len > o.walk.len + (a.code < b.code ? 0 : 0.01)) continue;
          if (covered(p, o) < 0.55) continue;
          a.bridges.splice(a.bridges.indexOf(p), 1);
          o.want.push(...p.want);
          o.roofed ||= p.roofed;
          o.lift ||= p.lift;
          o.escalator ||= p.escalator;
          (b.guests ||= new Set()).add(a);
        }
    }
  // the two halves of a double station share one level
  for (const q of sites) {
    const near = sites.filter((p) => Math.hypot(p.s.x - q.s.x, p.s.y - q.s.y) < 500);
    const level = Math.max(...near.flatMap((p) => p.bridges.filter((b) => WALKED.has(b.kind)).map((b) => b.base)));
    for (const b of q.bridges) b.z = (WALKED.has(b.kind) ? level : b.base) + FLOOR[b.kind] + b.rise;
  }
}

const stairRect = (deck, s) => {
  const [a, b] = [deck.point(s.hi, s.o), deck.point(s.lo, s.o)];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / L, (b[1] - a[1]) / L, L, s.w);
};
const clash = (a, b) =>
  Math.min(Math.max(a.hi, a.lo), Math.max(b.hi, b.lo)) - Math.max(Math.min(a.hi, a.lo), Math.min(b.hi, b.lo)) > 0.2 && Math.abs(a.o - b.o) < (a.w + b.w) / 2 + 0.6;

/** a stair from a bridge down to a platform, if there is room for one */
function platformStair(q, b, i, cross, dir, want) {
  const deck = q.decks[i];
  const hi = cross.mid.d + dir * cross.half;
  const room = dir > 0 ? deck.to - 0.6 - hi : hi - deck.from - 0.6;
  if (room < 10.5) return null;
  const lo = hi + dir * Math.min(RUN, room);
  let narrow = Infinity;
  for (let k = 0; k <= 4; k++) narrow = Math.min(narrow, deck.row(hi + ((lo - hi) * k) / 4).w);
  const side = deck.two ? 1.15 : 0.35;
  const w = Math.min(4.2, Math.max(1.5, Math.min(b.w * 0.8, narrow - 1.15 - side)));
  if (narrow < w + 1.15 + 0.3) return null;
  const middle = deck.two ? narrow / 2 : narrow - side - w / 2;
  const [least, most] = [1.15 + w / 2, narrow - side - w / 2];
  const noted = want && deck.locate(...want, 3)?.o;
  let o = noted === undefined || noted === null ? middle : noted;
  if (deck.two && narrow < 9) o = narrow / 2;
  o = Math.max(Math.min(least, most), Math.min(most, o));
  const s = { i, hi: round(hi), lo: round(lo), o: round(o), w: round(w), z: round(b.z), c: b.colour, r: +b.roofed };
  if (q.stairs.some((p) => p.i === i && clash(p, s))) return null;
  return s;
}
function addPlatformStairs(q, b) {
  const step = (i, cross, dir, want) => {
    const s = platformStair(q, b, i, cross, dir, want);
    if (!s) return false;
    if (b.escalator && s.w > 3 && !q.stairs.some((p) => p.b === b && p.e)) s.e = 1;
    q.stairs.push(Object.defineProperty(s, 'b', { value: b, enumerable: false }));
    q.blocks.push(stairRect(q.decks[i], s));
    return true;
  };
  q.decks.forEach((deck, i) => {
    if (!deck || deck.upper) return;
    const cross = crossings(b.walk, deck, b.w).filter((c) => c.s1 - c.s0 > 1.2)[0];
    if (!cross) return;
    let n = 0;
    for (const w of b.want) {
      const [f, t] = [deck.locate(...w.from, 2.5), deck.locate(...w.to, 2.5)];
      if (!f || !t || Math.abs(f.d - cross.mid.d) > cross.half + 14) continue;
      const dir = Math.sign(t.d - f.d) || 1;
      w.used = true;
      if (step(i, cross, dir, w.from) || step(i, cross, -dir, w.from)) n++;
    }
    if (n || b.kind === 'skywalk' || !WALKED.has(b.kind)) return;
    const dir = Math.abs(deck.to - cross.mid.d) > Math.abs(cross.mid.d - deck.from) ? 1 : -1;
    if (!step(i, cross, dir) && !step(i, cross, -dir)) q.bare.push([b, i]);
  });
}
/** can a stair to the street stand here */
function groundStair(q, b, top, dir, w) {
  const at = rect(top[0] + dir[0] * (DOWN / 2), top[1] + dir[1] * (DOWN / 2), dir[0], dir[1], DOWN, w);
  for (const [x, y] of spread(at, 1.4)) {
    if (!q.clear(x, y, 2.5, 2.2)) return null;
    if (decks(q).some((d) => d?.locate(x, y, 0.3))) return null;
  }
  if (blocks(q).some((o) => [...spread(at, 1.4)].some(([x, y]) => inRect(o, x, y, 0.3)))) return null;
  if (q.near.some((o) => o !== b && [0.25, 0.5, 0.75].some((k) => o.walk.project(top[0] + dir[0] * DOWN * k, top[1] + dir[1] * DOWN * k).d < o.w / 2 + 0.6))) return null;
  q.blocks.push(at);
  const s = {
    g: [...top, top[0] + dir[0] * DOWN, top[1] + dir[1] * DOWN].map((v) => round(v)),
    w: round(w),
    z: round(b.z),
    y: round(q.rail(at.x, at.y) - 0.75),
    c: b.colour,
    r: +b.roofed,
  };
  q.stairs.push(s);
  return s;
}
const joined = (q, b, x, y, slack = 1.5) => q.near.some((o) => o !== b && WALKED.has(o.kind) && o.walk.project(x, y).d < o.w / 2 + slack);
function addGroundStairs(q, b) {
  const w = Math.min(3.6, Math.max(2, b.w * 0.7));
  const side = (s, dir) => {
    const p = b.walk.at(s);
    const across = Math.abs(dir[0] * p.ty - dir[1] * p.tx) > 0.5;
    return across ? [p.x + dir[0] * (b.w / 2), p.y + dir[1] * (b.w / 2)] : [p.x, p.y];
  };
  const ends = new Set();
  for (const n of b.want.filter((o) => !o.used)) {
    const at = b.walk.project(...n.from);
    const L = Math.hypot(n.to[0] - n.from[0], n.to[1] - n.from[1]);
    if (at.d > b.w / 2 + 12 || L < 1) continue;
    const s = Math.max(w / 2 + 0.2, Math.min(b.walk.len - w / 2 - 0.2, at.s));
    const p = b.walk.at(s);
    const raw = [(n.to[0] - n.from[0]) / L, (n.to[1] - n.from[1]) / L];
    const cross = raw[0] * p.ty - raw[1] * p.tx;
    const on = raw[0] * p.tx + raw[1] * p.ty;
    const dir = Math.abs(cross) > 0.5 ? [p.ty * Math.sign(cross), -p.tx * Math.sign(cross)] : [p.tx * Math.sign(on), p.ty * Math.sign(on)];
    const place = Math.abs(cross) > 0.5 ? s : on > 0 ? b.walk.len : 0;
    if (groundStair(q, b, side(place, dir), dir, w) || groundStair(q, b, side(s, [-dir[0], -dir[1]]), [-dir[0], -dir[1]], w)) ends.add(at.s < b.walk.len / 2 ? 0 : 1);
  }
  if (b.goesOn) return;
  for (const end of [0, 1]) {
    if (ends.has(end)) continue;
    const s = end ? b.walk.len : 0;
    const p = b.walk.at(s);
    if (joined(q, b, p.x, p.y, 3) || decks(q).some((d) => d?.locate(p.x, p.y, 2))) continue;
    const out = end ? 1 : -1;
    const near = end ? b.walk.len - w / 2 - 0.2 : w / 2 + 0.2;
    const tries = [
      [near, [p.ty, -p.tx]],
      [near, [-p.ty, p.tx]],
      [s, [p.tx * out, p.ty * out]],
    ];
    tries.some(([at, dir]) => groundStair(q, b, side(at, dir), dir, w));
  }
}
/** pillars in pairs, no further apart than the bridge can span, where no train, stair or platform edge is in the way */
function addPosts(q, b) {
  const wide = WALKED.has(b.kind) ? 5.5 : 6;
  const legs = b.kind === 'pipe' ? 1 : Math.max(2, Math.ceil(b.w / wide) + 1);
  const inset = Math.min(0.45, b.w / 6);
  const [taken, floors] = [blocks(q), decks(q)];
  const stand = (s) => {
    const p = b.walk.at(s);
    const out = [];
    for (let k = 0; k < legs; k++) {
      const o = legs === 1 ? 0 : (k / (legs - 1) - 0.5) * (b.w - inset * 2);
      const [x, y] = [p.x + p.ty * o, p.y - p.tx * o];
      if (!q.clear(x, y, 2.75, 2.3) || taken.some((r) => inRect(r, x, y, 0.45))) {
        if (legs > 3) continue;
        return null;
      }
      const on = floors.map((d) => d?.locate(x, y, 0.6)).find(Boolean);
      if (on && Math.min(on.o, on.w - on.o) < 1) return null;
      out.push([x, y]);
    }
    return out.length > legs * 0.45 ? { s, at: out, on: floors.some((d) => d?.locate(p.x, p.y)) } : null;
  };
  const all = [];
  for (let s = 0.6; s < b.walk.len; s += 0.7) {
    const p = stand(s);
    if (p) all.push(p);
  }
  const span = SPAN[b.kind];
  let last = -span + 1;
  while (all.length) {
    const reach = all.filter((p) => p.s > last + 3 && p.s <= last + span);
    const pick = reach.at(-1) || all.find((p) => p.s > last + 3);
    if (!pick) break;
    // the middle of a platform is the natural place for a pillar
    const best = pick.on ? centred(reach.length ? reach : [pick], pick) : pick;
    last = best.s;
    const p = b.walk.at(last);
    b.posts.push([round(Math.atan2(p.ty, p.tx), 1e3), ...best.at.flat().map((v) => round(v))]);
    if (last > b.walk.len - 3) break;
  }
}
/** the middle one of the places without a gap that lead up to `pick` */
function centred(reach, pick) {
  const run = [pick];
  for (let i = reach.indexOf(pick) - 1; i >= 0 && run[0].s - reach[i].s < 0.8; i--) run.unshift(reach[i]);
  return run.length > 12 ? pick : run[run.length >> 1];
}
function addLifts(q, b) {
  if (!b.lift) return;
  let made = 0;
  q.decks.forEach((deck, i) => {
    if (!deck || deck.upper || deck.width < 5.4 || made > 2) return;
    const cross = crossings(b.walk, deck, b.w)[0];
    if (!cross) return;
    for (const dir of [1, -1]) {
      const d = cross.mid.d + dir * (cross.half + 1.25);
      if (d < deck.from + 2 || d > deck.to - 2) continue;
      const w = deck.row(d).w;
      const o = deck.two ? w / 2 : w - 1.6;
      const lift = { i, hi: d - 1.2, lo: d + 1.2, o, w: 2.2 };
      if (w < 5.2 || q.stairs.some((s) => s.i === i && clash(s, lift))) continue;
      q.lifts.push({ i, d: round(d), o: round(o), z: round(b.z), s: dir });
      const [x, y] = deck.point(d, o);
      const r = deck.row(d);
      q.blocks.push(rect(x, y, r.tx, r.ty, 2.6, 2.4));
      made++;
      break;
    }
  });
}
/** stairs, lifts and pillars, step by step for all stations, since neighbours share bridges and must not build in each other's way */
export function finishBridges(sites, log) {
  for (const q of sites) {
    Object.assign(q, { stairs: [], lifts: [], blocks: [], bare: [] });
    q.around = sites.filter((p) => Math.hypot(p.s.x - q.s.x, p.s.y - q.s.y) < 900);
    q.near = q.around.flatMap((p) => p.bridges);
  }
  const walked = (list) => list.filter((b) => WALKED.has(b.kind));
  for (const q of sites) for (const b of walked(q.near)) addPlatformStairs(q, b);
  for (const q of sites) for (const b of walked(q.near)) addLifts(q, b);
  for (const q of sites) for (const b of walked(q.bridges)) addGroundStairs(q, b);
  for (const q of sites) for (const b of q.bridges) addPosts(q, b);
  for (const q of sites)
    for (const [b, i] of q.bare) if (!q.stairs.some((s) => s.i === i)) log.push(`${q.code}: no room for a stair from "${b.name}" to platform ${q.decks[i].nums}`);
}
/** everything that stands on the ground or on a platform around a station */
const blocks = (q) => q.around.flatMap((p) => p.blocks);
const decks = (q) => q.around.flatMap((p) => p.decks);
