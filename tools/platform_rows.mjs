// Platforms from the mapped outlines: which tracks they serve, their numbers, and how far they reach along the line.
import { platHalf } from '../src/sim/network.js';
import { along, offsetAt } from './trace_rails.mjs';
import { SYSTEMS, leaderOf } from './systems.mjs';
import { SHARED, TRACED, KNOWN, NO_PLATFORM, TERMINI, UNMAPPED, ISLAND, AS_MAPPED } from './station_config.mjs';

const EDGE = 1.9; // metres from the centre of a track to the platform edge
const REACH = 5.5; // a track further from the platform edge than this has another track in between
const WIDE = 10; // the same where the map shows no rail beside the platform at all
const LONGEST = 290; // metres of platform used by trains beyond the stopping place
const SHOWN = 440; // and shown, at the stations of AS_MAPPED
const FINE = 5; // metres between two measurements of a platform's width
const ORDINARY = 400; // platforms longer than this are for expresses: locals stop beside the other platforms
const tenth = (v) => Math.round(v * 10) / 10;
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const loopId = (t) => `${t.sys}_D_${t.code}${t.no}`;

/** the numbers a track could go by: those of the platforms on either side of it, the best one first */
function rivals(rows, code, id) {
  const all = rows
    .filter((r) => r.code === code)
    .flatMap((r) =>
      [r.left, r.right].flatMap((t, i) => {
        if (t !== id || !r.refs.length) return [];
        const shared = r.refs.length === 1 && r.left && r.right; // one number, but a track on either side: only one of them goes by it
        return [{ no: r.refs[Math.min(i, r.refs.length - 1)], shared, gap: r.gap[i] }];
      }),
    );
  const rank = (q) => (/^\d+$/.test(q.no) ? 0 : 4) + (q.shared ? 2 : 0) + q.gap / 10;
  return all.sort((a, b) => rank(a) - rank(b));
}
/** platform number of each running line at each station; `guess` marks the ones worked out from the order of the tracks */
export function numbers(net, tracer, rows) {
  const pf = {};
  const guess = [];
  for (const l of Object.values(net.lines).filter((q) => !q.loop))
    for (const code of l.pf) {
      const [best] = rivals(rows, code, l.id);
      pf[code] ||= {};
      if (best) pf[code][l.id] = best.no;
    }
  for (const [code, row] of Object.entries(KNOWN)) for (const [id, no] of Object.entries(row)) if (net.lines[id].pf.has(code)) (pf[code] ||= {})[id] = no;
  for (const [code, m] of Object.entries(SHARED)) for (const [no, id] of Object.entries(m)) (pf[code] ||= {})[id] = no;
  for (const [sys, name] of Object.entries(SYSTEMS)) for (const code of net.order[name]) guess.push(...fillIn(net, tracer, (pf[code] ||= {}), code, sys));
  return { pf, guess };
}
/** gives the lines without a number the next one after their neighbour's */
function fillIn(net, tracer, have, code, sys) {
  const { to } = tracer.frame(code, sys);
  const c = tracer.reference(code, sys);
  const centre = c.at(c.st[code], {});
  const row = Object.values(net.lines)
    .filter((l) => l.id[0] === sys && !l.loop && l.pf.has(code))
    .map((l) => {
      const q = l.at(l.project(centre.x, centre.y).s, {});
      return [to([q.x, q.y])[1], l.id];
    })
    .sort((a, b) => a[0] - b[0]);
  const guess = [];
  row.forEach(([o, id], i) => {
    if (have[id]) return;
    const same = row.find((r) => have[r[1]] && Math.abs(r[0] - o) < 1); // a single track: one platform for both directions
    if (same) return void (have[id] = have[same[1]]);
    const before = row.slice(0, i).findLast((r) => have[r[1]]);
    const taken = new Set(Object.values(have));
    let k = before ? parseInt(have[before[1]], 10) + 1 : i + 1;
    while (taken.has(String(k))) k++;
    have[id] = String(k);
    guess.push(`${code} ${id.slice(2)}=${k}`);
  });
  return guess;
}

/** the track of ours beside one edge of a platform, and how far from that edge: side 0 the left edge, 1 the right one */
function trackBeside(f, side, tracksAt, railsAt) {
  const dir = side ? 1 : -1;
  const near = f.cuts.filter(([u]) => Math.abs(u) < 260);
  const cuts = near.length > 2 ? near : f.cuts;
  const votes = new Map();
  const count = (reach, clear) => {
    for (const [u, lo, hi] of cuts) {
      const edge = side ? hi : lo;
      const inside = Math.max(0.6, Math.min(3, (hi - lo) / 2 - 0.5)); // the map often draws platforms a metre or two over the rails
      const [best] = tracksAt(u)
        .map(([o, id]) => [(o - edge) * dir, id])
        .filter(([d]) => d > -inside && d < reach)
        .sort((a, b) => a[0] - b[0]);
      if (!best || (clear && railsAt(u).some((o) => (o - edge) * dir > -0.6 && (o - edge) * dir < best[0] - 1.2))) continue;
      votes.set(best[1], [...(votes.get(best[1]) || []), best[0]]);
    }
  };
  count(REACH, false);
  if (!votes.size) count(WIDE, true);
  const [id, gaps] = [...votes].sort((a, b) => b[1].length - a[1].length)[0] || [];
  return gaps?.length >= Math.max(2, cuts.length * 0.35) ? { id, gap: mean(gaps) } : null;
}
/** the place where trains stop along a platform, in metres along the line from the station centre */
function stopAt([u0, u1], code, others) {
  const half = platHalf(code);
  if (u1 - u0 < Math.max(ORDINARY, 2 * half + 20)) return (u0 + u1) / 2;
  const target = others.length ? mean(others.map(([a, b]) => (a + b) / 2)) : 0;
  return Math.max(u0 + half, Math.min(u1 - half, target));
}
/** a platform that the map leaves out, in the form of a mapped one: its edges follow the tracks beside it */
function sketch(code, { left, right, width = 6, refs, u }, tracksAt, frame) {
  const cuts = [];
  for (let k = 0; k <= 12; k++) {
    const at = u[0] + ((u[1] - u[0]) * k) / 12;
    const [a, b] = [left, right].map((id) => id && tracksAt(at).find((q) => q[1] === id)?.[0]);
    const lo = left ? a + EDGE : b - EDGE - width;
    const hi = right ? b - EDGE : a + EDGE + width;
    if (Number.isFinite(lo) && Number.isFinite(hi)) cuts.push([at, lo, hi].map(tenth));
  }
  const outline = [...cuts.map((c) => [c[0], c[1]]), ...[...cuts].reverse().map((c) => [c[0], c[2]])].map((q) => frame.from(q).map(tenth));
  return { refs, u, cuts, outline, beside: [left, right] };
}
/** two strips of one island become one platform */
function merge(code, list) {
  const how = ISLAND[code];
  if (!how) return list;
  const u = [Math.min(...list.map((f) => f.u[0])), Math.max(...list.map((f) => f.u[1]))];
  const cuts = list[0].cuts.map(([at, lo], i) => [at, lo, list.at(-1).cuts[Math.min(i, list.at(-1).cuts.length - 1)][2]]);
  return [{ ...list[0], refs: how.slice(2), u, cuts, beside: how.slice(0, 2) }];
}
/** every platform with its tracks, given by line or loop id, its stopping place and its reach towards Mumbai and away from it */
export function mapped(net, tracer, faces, loops) {
  const rows = [];
  for (const code of new Set([...Object.keys(faces), ...Object.keys(UNMAPPED)]))
    for (const sys of Object.keys(SYSTEMS)) {
      const own = (faces[code] || []).filter((f) => f.sys === sys);
      const extra = (UNMAPPED[code] || []).filter((e) => (e.left || e.right)[0] === sys);
      if (!own.length && !extra.length) continue;
      const frame = tracer.frame(code, sys);
      const mine = loops.filter((t) => t.own && t.code === code && t.sys === sys);
      const tracksAt = (u) => [...frame.mains(u), ...mine.map((t) => [offsetAt(t, frame, u), loopId(t)])].filter((q) => Number.isFinite(q[0]));
      const list = [...merge(code, own), ...extra.map((e) => sketch(code, e, tracksAt, frame))];
      const ordinary = list.filter((q) => q.u[1] - q.u[0] < ORDINARY).map((q) => q.u);
      for (const f of list) rows.push(measure(f, { code, sys, frame, tracksAt, ordinary }));
    }
  return rows;
}
/** how wide a platform with a track on one side is every few metres of its length: [metres from the stopping place, width, ...] */
function profile(f, u, frame, trackAt, right) {
  const P = f.outline.map((q) => frame.to(q));
  const out = [];
  for (let at = Math.ceil(f.u[0] / FINE) * FINE; at < f.u[1]; at += FINE) {
    const edge = [];
    for (let i = 0; i + 1 < P.length; i++) {
      const [a, b] = [P[i], P[i + 1]];
      if ((a[0] - at) * (b[0] - at) <= 0 && a[0] !== b[0]) edge.push(a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0]));
    }
    const o = trackAt(at);
    if (edge.length > 1 && Number.isFinite(o)) out.push(at - u, Math.max(3, right ? o - EDGE - Math.min(...edge) : Math.max(...edge) - o - EDGE));
  }
  return out.length > 3 ? out.map(tenth) : null; // one place alone says nothing of a slope
}
function measure(f, { code, sys, frame, tracksAt, ordinary }) {
  const [a, b] = [0, 1].map((side) => (f.beside ? f.beside[side] && { id: f.beside[side], gap: EDGE } : trackBeside(f, side, tracksAt, frame.at)));
  const [left, right] = [a?.id || null, b?.id || null];
  const whole = AS_MAPPED.has(code);
  const u = stopAt(f.u, code, ordinary);
  const short = Math.max(0, platHalf(code) - 6 - (f.u[1] - f.u[0]) / 2);
  const cut = f.cuts.reduce((p, q) => (Math.abs(q[0] - u) < Math.abs(p[0] - u) ? q : p));
  const [x, y] = frame.from([u, (cut[1] + cut[2]) / 2]);
  const reach = [u - f.u[0] + short, f.u[1] - u + short].map((v) => tenth(Math.min(whole ? SHOWN : LONGEST, v)));
  const single = tracksAt(u).find((q) => q[1] === (left || right));
  const w = single && !(left && right) ? Math.max(3, Math.min(11, left ? cut[2] - single[0] - EDGE : single[0] - EDGE - cut[1])) : 0;
  const widths = whole && single && !(left && right) ? profile(f, u, frame, (at) => tracksAt(at).find((q) => q[1] === (left || right))?.[0], !!right) : null;
  return { widths, code, sys, refs: f.refs, left, right, gap: [a?.gap ?? 9, b?.gap ?? 9], w: tenth(w), x: tenth(x), y: tenth(y), reach, outline: f.outline };
}
/** does a line count its way against that of the station's leading line? So the Vashi line of Thane's trains, which comes back towards Mumbai */
function turned(net, code, id) {
  const [, , no] = id.match(/^(.)_[DU]_\D+(\d.*)$/) || [];
  const l = net.lines[id] || net.lines[TRACED[code]?.find((t) => t[0] === no)?.[3]]; // a separate track counts the way of the line it is measured from
  const lead = leaderOf(net.lines, code, id[0]);
  if (!l || !lead || l === lead) return false;
  const p = lead.at(lead.st[code], {});
  const q = l.at(l.project(p.x, p.y).s, {});
  return (p.tx * q.tx + p.ty * q.ty) * lead.dir * l.dir < 0;
}
/** a platform as it stands in net.json: [station, track on the left, track on the right, width, side, x and y of the stopping place, reach towards Mumbai, reach away from it] */
function pack(net, r) {
  const id = r.left || r.right;
  const back = turned(net, r.code, id);
  const up = net.lines[id]?.dir < 0 !== back ? -1 : 1;
  const reach = back ? [...r.reach].reverse() : r.reach;
  const side = r.left && r.right ? 0 : (r.left ? 1 : -1) * up;
  return [r.code, r.left, r.right, r.w, side, ...(TERMINI.has(r.code) ? [] : [r.x, r.y, ...reach, ...(r.widths ? [r.widths] : [])])];
}
/** the mapped platforms, and those of running lines the map leaves out; loops replace the running line's platform where trains call on the loop */
export function platforms(net, mappedRows, old) {
  const rows = mappedRows.filter((r) => r.left || r.right).map((r) => pack(net, r));
  const has = new Set(rows.flatMap((r) => [`${r[0]} ${r[1]}`, `${r[0]} ${r[2]}`]));
  const kept = [];
  for (const r of old) {
    const ids = [r[1], r[2]].filter((id) => id && net.lines[id].pf.has(r[0]));
    const missing = ids.filter((id) => !has.has(`${r[0]} ${id}`) && !NO_PLATFORM[r[0]]?.includes(id));
    if (!missing.length) continue;
    missing.forEach((id) => has.add(`${r[0]} ${id}`));
    kept.push(missing.length === ids.length ? [...r.slice(0, 4), 0] : [r[0], missing[0] === r[1] ? r[1] : null, missing[0] === r[2] ? r[2] : null, 5, 0]);
  }
  return { rows: [...rows.filter((r) => !NO_PLATFORM[r[0]]?.some((id) => id === r[1] || id === r[2])), ...kept], kept };
}
/** how much of a platform before and after the stopping place counts for trains and signals */
const used = (row) => row.slice(7, 9).map((v) => Math.min(LONGEST, v));
const NEARER = 20; // metres from the middle of the platform towards the buffers
/** at a Harbour bay the rails can run on well beyond the platform: the train stops at the platform, not at the buffers */
function stopAtPlatform(t, row) {
  if (!row) return;
  const middle = along(t.P, [row[5], row[6]]);
  if ((t.s - middle) * t.bay > 60) t.s = middle + t.bay * NEARER;
}
/** moves the stopping place of every track to where its real platform is, and notes how far that reaches */
export function placeStops(raw, net, loops, rows, pf) {
  const moved = [];
  const placed = rows.filter((r) => r.length > 5);
  const at = (code, id) => placed.find((r) => r[0] === code && (r[1] === id || r[2] === id));
  for (const [id, l] of Object.entries(net.lines))
    for (const code of l.pf) {
      if (l.loop || TERMINI.has(code)) continue;
      const own = at(code, id);
      const same = own ? [own] : placed.filter((r) => r[0] === code && (r[1] || r[2])[0] === id[0]);
      if (!same.length) continue;
      const s = tenth(l.project(mean(same.map((r) => r[5])), mean(same.map((r) => r[6]))).s);
      if (Math.abs(s - l.st[code]) > 60) moved.push(`${code} ${id.slice(2)} ${pf[code]?.[id] || ''}: ${Math.round((s - l.st[code]) * l.dir)} m`);
      raw.lines[id].st[code] = s;
      if (own) (raw.lines[id].ends ||= {})[code] = l.dir > 0 === (turned(net, code, own[1] || own[2]) === turned(net, code, id)) ? used(own) : used(own).reverse();
    }
  for (const t of loops) {
    const own = t.own && !t.bay && at(t.code, loopId(t));
    if (t.bay && t.sys === 'H') stopAtPlatform(t, at(t.code, loopId(t)));
    if (!own) continue;
    t.s = along(t.P, [own[5], own[6]]);
    const long = (t.P.length - 1) * 20;
    t.ends = [tenth(Math.min(used(own)[0], t.s - 80)), tenth(Math.min(used(own)[1], long - t.s - 80))];
  }
  return moved;
}
