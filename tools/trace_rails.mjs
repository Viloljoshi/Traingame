// Follows single rails of the OpenStreetMap track map around a station, in a frame that runs along the line.
import { proj, readGz } from './lib.mjs';
import { SHARED, DETOUR, LONG } from './station_config.mjs';
import { leaderOf } from './systems.mjs';

const STEP = 10;
const REACH = 720; // metres followed from the platform before giving up
const SPAN = 600; // the same, for a terminal platform on a running line
const TAIL = 130; // metres kept on the running line after a loop has joined it, for the points

const rails = readGz('rail_overpass.json.gz')
  .elements.filter((e) => e.geometry && e.tags?.railway === 'rail')
  .map((e) => e.geometry.map((q) => proj(q.lat, q.lon)));
const FAR_TAIL = 330; // the same for a track that is entered a long way before its platform

export const smooth = (v, sig = 2.6) =>
  v.map((_, i) => {
    const r = Math.min(8, i, v.length - 1 - i);
    let a = 0;
    let b = 0;
    for (let k = -r; k <= r; k++) {
      const w = Math.exp((-k * k) / 2 / sig / sig);
      a += v[i + k] * w;
      b += w;
    }
    return a / b;
  });
export function resample(P, step) {
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const out = [];
  for (let s = 0, j = 0; s <= S.at(-1); s += step) {
    while (j < S.length - 2 && S[j + 1] < s) j++;
    const f = (s - S[j]) / (S[j + 1] - S[j] || 1);
    out.push([P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f]);
  }
  return out;
}
/** distance along a point list (20 m apart) of the place nearest to (x, y) */
export function along(P, [x, y]) {
  let best = [1e9, 0];
  for (let i = 0; i + 1 < P.length; i++) {
    const [dx, dy] = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]];
    const f = Math.max(0, Math.min(1, ((x - P[i][0]) * dx + (y - P[i][1]) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(P[i][0] + dx * f - x, P[i][1] + dy * f - y);
    if (d < best[0]) best = [d, (i + f) * 20];
  }
  return Math.round(best[1] * 10) / 10;
}
const cut = (P, u) => {
  const out = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b] = [P[i], P[i + 1]];
    if ((a[0] - u) * (b[0] - u) <= 0 && a[0] !== b[0]) out.push(a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]));
  }
  return out;
};

/**
 * Traces station tracks. `map` holds the lines as they lie on the map, and gives every station its frame;
 * `net` holds the lines as the game runs them, after detours and shortenings.
 */
export class Tracer {
  constructor(map, net) {
    this.map = map;
    this.net = net;
    this.frames = new Map();
  }
  systemOf(code) {
    return this.net.order.WR.includes(code) ? 'W' : 'C';
  }
  reference(code, sys, net = this.map) {
    return leaderOf(net.lines, code, sys);
  }
  /** u runs along the line, o to the right of it, both measured from the station centre */
  frame(code, sys) {
    const key = code + sys;
    if (!this.frames.has(key)) this.frames.set(key, this.makeFrame(code, sys, this.reference(code, sys)));
    return this.frames.get(key);
  }
  makeFrame(code, sys, ref) {
    const c = ref.at(ref.st[code], {});
    const to = ([x, y]) => [(x - c.x) * c.tx + (y - c.y) * c.ty, (x - c.x) * c.ty - (y - c.y) * c.tx];
    const from = ([u, o]) => [c.x + c.tx * u + c.ty * o, c.y + c.ty * u - c.tx * o];
    const near = rails.map((P) => P.map(to)).filter((P) => P.some((q) => Math.abs(q[0]) < REACH + 100 && Math.abs(q[1]) < 130));
    const mains = Object.values(this.net.lines)
      .filter((l) => l.id[0] === sys && !l.loop)
      .map((l) => {
        const s0 = l.project(c.x, c.y).s;
        const P = [];
        for (let d = -REACH - 100; d <= REACH + 100; d += 20) if (s0 + d >= 0 && s0 + d <= l.len) P.push(l.at(s0 + d, {}));
        return { id: l.id, P: P.map((q) => to([q.x, q.y])) };
      });
    return { to, from, at: (u) => near.flatMap((P) => cut(P, u)), mains: (u) => mains.flatMap((m) => cut(m.P, u).map((o) => [o, m.id])) };
  }
  /** a line around a station, in the station's frame */
  course(line, frame, u0) {
    const [x, y] = frame.from([u0, 0]);
    const s0 = line.project(x, y).s;
    const P = [];
    for (let d = -REACH - 100; d <= REACH + 100; d += 20) if (s0 + d >= 0 && s0 + d <= line.len) P.push(line.at(s0 + d, {}));
    return P.map((q) => frame.to([q.x, q.y]));
  }
  /** follow one rail away from the platform until it joins a running line or ends at a buffer; offsets are taken relative to a running line, so curves do not matter */
  follow(frame, u0, o0, dir, refId, { whole = false, tail = TAIL } = {}) {
    const out = [];
    const course = whole ? this.course(this.map.lines[refId], frame, u0) : null; // the running line itself may end short of its platform
    const base = (u) => (course ? cut(course, u)[0] : frame.mains(u).find((q) => q[1] === refId)?.[0]);
    let rel = o0 - (base(u0) ?? 0);
    let slope = 0;
    let joined = null;
    let shared = 0;
    for (let u = u0 + dir * STEP; Math.abs(u - u0) <= REACH && shared < tail; u += dir * STEP) {
      const zero = base(u) ?? 0;
      const guess = zero + rel + slope * STEP;
      const M = frame.mains(u).sort((a, b) => Math.abs(a[0] - guess) - Math.abs(b[0] - guess));
      let o;
      if (joined) {
        const m = M.find((q) => q[1] === joined);
        if (!m) break;
        o = m[0];
        shared += STEP;
      } else {
        const near = frame.at(u).reduce((b, q) => (b === null || Math.abs(q - guess) < Math.abs(b - guess) ? q : b), null);
        if (near === null || Math.abs(near - guess) > 2.4) return { out, joined, end: u - dir * STEP };
        o = near;
        slope = Math.max(-0.16, Math.min(0.16, 0.5 * slope + (0.5 * (o - zero - rel)) / STEP));
        if (Math.abs(u - u0) > 60 && M[0] && Math.abs(M[0][0] - o) < 1.3) joined = M[0][1];
      }
      rel = o - zero;
      out.push([u, o]);
    }
    return { out, joined, end: null };
  }
  /** one rail between two places, whatever other lines lie on it, then `fade` metres over to where the running line `id` lies; no fade where the line ends */
  rail(code, { line: id, seed: [u0, o0], from, to, fade }) {
    const sys = this.systemOf(code);
    const frame = this.frame(code, sys);
    const own = (u) => frame.mains(u).find((q) => q[1] === id)[0];
    const walk = (dir, end) => {
      const out = [];
      let [o, slope] = [o0, 0];
      for (let u = u0 + dir * STEP; (end - u) * dir >= 0; u += dir * STEP) {
        const guess = o + slope * STEP;
        const near = frame.at(u).reduce((b, q) => (Math.abs(q - guess) < Math.abs(b - guess) ? q : b), 1e9);
        if (Math.abs(near - guess) > 2.4) throw new Error(`${code}: lost the rail at ${u} m`);
        slope = 0.5 * slope + (0.5 * (near - o)) / STEP;
        o = near;
        out.push([u, o]);
      }
      return out;
    };
    const line = [...walk(-1, from).reverse(), [u0, o0], ...walk(1, to)];
    const gap = fade ? line.at(-1)[1] - own(to) : 0;
    for (let u = to + STEP; u <= to + fade && fade; u += STEP) {
      const k = (u - to) / fade;
      line.push([u, own(u) + gap * (1 - k * k * (3 - 2 * k))]);
    }
    const o = smooth(line.map((q) => q[1]));
    return {
      code,
      P: resample(
        line.map((q, i) => frame.from([q[0], o[i]])),
        20,
      ),
    };
  }
  /** the same over a longer way round curves: places are metres along the line `beside`, offsets metres to its right; eases over to the old line `id` at both ends */
  railBeside(code, { line: id, beside, seed: [d0, o0], from, to, fade }) {
    const base = this.map.lines[beside];
    const s0 = base.st[code];
    const old = this.map.lines[id];
    const cross = (d) => {
      const c = base.at(s0 + d, {});
      const local = ([x, y]) => [(x - c.x) * c.tx + (y - c.y) * c.ty, (x - c.x) * c.ty - (y - c.y) * c.tx];
      const q = old.at(old.project(c.x, c.y).s, {});
      return { c, rails: rails.flatMap((P) => (P.some(([x, y]) => Math.hypot(x - c.x, y - c.y) < 400) ? cut(P.map(local), 0) : [])), own: local([q.x, q.y])[1] };
    };
    const walk = (dir, end) => {
      const out = [];
      let [o, slope] = [o0, 0];
      for (let d = d0 + dir * STEP; (end - d) * dir >= 0; d += dir * STEP) {
        const guess = o + slope * STEP;
        const near = cross(d).rails.reduce((b, q) => (Math.abs(q - guess) < Math.abs(b - guess) ? q : b), 1e9);
        if (Math.abs(near - guess) > 2.4) throw new Error(`${code}: lost the rail beside ${beside} at ${d} m`);
        slope = 0.5 * slope + (0.5 * (near - o)) / STEP;
        o = near;
        out.push([d, o]);
      }
      return out;
    };
    const line = [...walk(-1, from).reverse(), [d0, o0], ...walk(1, to)];
    const ease = (dir, [end, o]) => {
      const gap = o - cross(end).own;
      const out = [];
      for (let q = STEP; q <= fade; q += STEP) {
        const k = q / fade;
        const d = end + dir * q;
        out.push([d, cross(d).own + gap * (1 - k * k * (3 - 2 * k))]);
      }
      return out;
    };
    const all = [...ease(-1, line[0]).reverse(), ...line, ...ease(1, line.at(-1))];
    const o = smooth(all.map((q) => q[1]));
    const P = all.map(([d], i) => {
      const { c } = cross(d);
      return [c.x + c.ty * o[i], c.y - c.tx * o[i]];
    });
    return { code, P: resample(P, 20) };
  }
  /** the whole track through one platform, from the running line it leaves to the one it joins */
  trace(code, [no, u0, o0, on]) {
    const sys = on ? on[0] : this.systemOf(code);
    const lead = on ? this.map.lines[on] : this.reference(code, sys);
    const frame = on ? this.makeFrame(code, sys, lead) : this.frame(code, sys);
    const seed = frame.at(u0).reduce((b, q) => (Math.abs(q - o0) < Math.abs(b - o0) ? q : b), 1e9);
    if (Math.abs(seed - o0) > 3) throw new Error(`${code} platform ${no}: no rail near ${o0} m`);
    const id = DETOUR[code] && !on ? DETOUR[code].line.replace('_D', '_U') : lead.id;
    const how = { whole: !!on, tail: on && LONG[code + no] ? FAR_TAIL : TAIL };
    const back = this.follow(frame, u0, seed, -1, id, how);
    const ahead = this.follow(frame, u0, seed, 1, id, how);
    const line = [...back.out.reverse(), [u0, seed], ...ahead.out];
    const o = smooth(line.map((q) => q[1]));
    const P = resample(
      line.map((q, i) => frame.from([q[0], o[i]])),
      20,
    );
    const towards = lead.dir < 0; // measured from a line that runs back: turned round, so that every track is noted going away
    if (towards) P.reverse();
    const bay = back.end !== null ? -1 : ahead.end !== null ? 1 : 0;
    const joins = [back.joined, ahead.joined];
    return {
      no,
      code,
      sys,
      P,
      s: along(P, frame.from([u0, seed])),
      bay: towards ? -bay : bay,
      joins: towards ? joins.reverse() : joins,
      ref: on ? lead : this.reference(code, sys, this.net),
      own: true,
    };
  }
  /** a terminal track that swings far away from the running lines: followed in sections square to the line `beside`, from its buffer until it joins a line */
  bent(code, no, { beside, seed: [d0, o0], slope: slope0, to }) {
    const base = this.map.lines[beside];
    const s0 = base.st[code];
    const mains = Object.values(this.net.lines).filter((l) => l.id[0] === base.id[0] && !l.loop);
    const section = (d) => {
      const c = base.at(s0 + d, {});
      const local = ([x, y]) => [(x - c.x) * c.tx + (y - c.y) * c.ty, (x - c.x) * c.ty - (y - c.y) * c.tx];
      const near = rails.filter((P) => P.some(([x, y]) => Math.hypot(x - c.x, y - c.y) < 900));
      return { c, local, offs: near.flatMap((P) => cut(P.map(local), 0)) };
    };
    const walk = (dir) => {
      const out = [];
      let [o, slope, joined, shared] = [o0, slope0 * dir, null, 0];
      for (let d = d0 + dir * STEP; s0 + d >= 0 && d <= to && shared < TAIL; d += dir * STEP) {
        const { c, local, offs } = section(d);
        const own = mains.map((l) => {
          const q = l.at(l.project(c.x, c.y).s, {});
          return [local([q.x, q.y])[1], l.id];
        });
        if (joined) {
          o = own.find((q) => q[1] === joined)[0];
          shared += STEP;
        } else {
          const guess = o + slope * STEP;
          const near = offs.reduce((b, q) => (Math.abs(q - guess) < Math.abs(b - guess) ? q : b), 1e9);
          if (Math.abs(near - guess) > 2.4) break;
          slope = 0.5 * slope + (0.5 * (near - o)) / STEP;
          o = near;
          joined = own.find((q) => Math.abs(q[0] - o) < 1.3)?.[1] ?? null;
        }
        out.push([d, o]);
      }
      return { out, joined };
    };
    const [back, on] = [walk(-1), walk(1)];
    if (!on.joined) throw new Error(`${code} platform ${no}: the track joins no line before ${on.out.at(-1)?.[0]} m`);
    const line = [...back.out.reverse(), [d0, o0], ...on.out];
    const o = smooth(line.map((q) => q[1]));
    const place = ([d], i) => {
      const c = base.at(s0 + d, {});
      return [c.x + c.ty * o[i], c.y - c.tx * o[i]];
    };
    const P = resample(line.map(place), 20);
    const seed = place([d0], back.out.length);
    return { no, code, sys: base.id[0], P, s: along(P, seed), bay: -1, joins: [null, on.joined], ref: this.reference(code, base.id[0], this.net), own: true };
  }
  /** a reversing platform on the rails of a running line */
  shared(code, no) {
    const id = SHARED[code][no];
    const l = this.net.lines[id];
    const s0 = l.st[code];
    const P = [];
    for (let s = Math.max(0, s0 - SPAN); s <= Math.min(l.len, s0 + SPAN); s += 20) {
      const q = l.at(s, {});
      P.push([q.x, q.y]);
    }
    if (l.dir < 0) P.reverse();
    const c = l.at(s0, {});
    return { no, code, sys: id[0], P, s: along(P, [c.x, c.y]), bay: code === 'VR' ? 1 : -1, joins: [id, id], ref: l, own: false, on: id };
  }
}
/** how far to the right of the station's line a traced track lies at u */
export function offsetAt(t, frame, u) {
  return cut(t.P.map(frame.to), u)[0] ?? NaN;
}
