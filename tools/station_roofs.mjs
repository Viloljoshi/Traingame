// Ties the roofs in the station notes to the platforms they cover.
import { inRect, rect, round, spread, Walk } from './station_plan.mjs';

/** satellite pictures are hazy: a little more light and colour brings the sheets back to what they are */
export function clean(hex, light = 1.14, strong = 1.3) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return null;
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const m = (c[0] + c[1] + c[2]) / 3;
  const cool = [-3, 0, 5]; // the pictures are a shade too yellow
  return `#${c
    .map((v, i) =>
      Math.max(0, Math.min(245, Math.round((m + (v - m) * strong) * light + cool[i])))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
/** real width of a roof; one that slants takes up more room across than it is wide */
const breadth = (r) => r.width || r.v[1] - r.v[0];
const overTracks = (r) => /^tracks too/.test(r.over || '');
const other = (q, pf) => (pf || []).length > 0 && pf.every((p) => /^[A-Z]{2,}\d/.test(p) && !p.startsWith(q.code)); // platforms of the station next door

function middle(r) {
  if (r.line?.length > 1) return r.line;
  const v = (r.v[0] + r.v[1]) / 2;
  return [
    [r.u[0], v],
    [r.u[1], v],
  ];
}
/** the platform most of a roof lies over, with the stretch along and across it */
function under(q, r) {
  const walk = new Walk(middle(r).map(q.xy));
  const wide = breadth(r);
  let best = null;
  q.decks.forEach((deck, i) => {
    if (!deck) return;
    const hit = [];
    for (let s = 0; s <= walk.len; s += 2.5) {
      const p = walk.at(s);
      const at = deck.locate(p.x, p.y, Math.max(2.5, wide * 0.3));
      if (at) hit.push(at);
    }
    const named = deck.nums.some((n) => r.pf?.includes(n)) ? 1.6 : 1;
    const score = (hit.length / (Math.floor(walk.len / 2.5) + 1)) * named;
    if (score > 0.35 && (!best || score > best.score)) best = { score, i, deck, hit };
  });
  return best;
}
function onPlatform(q, r, { i, deck, hit }) {
  const [a, b] = [Math.min(...hit.map((h) => h.d)), Math.max(...hit.map((h) => h.d))];
  const roof = { i, a: round(Math.max(deck.from + 0.5, a), 10), b: round(Math.min(deck.to - 0.5, b), 10), k: r.kind, c: clean(r.colour), r: +!!r.ribs };
  if (roof.b - roof.a < 4) return null;
  if (r.stripes) roof.s = r.stripes;
  if (r.solar) roof.p = 1;
  const width = breadth(r);
  if (width < deck.width * 0.6 && deck.width > 7) {
    const o = hit.reduce((s, h) => s + h.o, 0) / hit.length;
    const o0 = Math.max(0.1, Math.min(deck.width - width, o - width / 2));
    roof.o = [round(o0, 10), round(Math.min(deck.width, o0 + width), 10)];
  }
  if (roof.k === 'deck' || roof.k === 'shed') roof.k = deck.width > 9 ? 'gable' : 'butterfly';
  if (roof.k === 'cantilever' && deck.two) roof.k = 'butterfly';
  return roof;
}
/** places for posts under a rectangle, in rows of 9 by 5 metres, moved a little where a track is in the way */
export function standing(q, box) {
  const { l, w, tx, ty } = box;
  const posts = [];
  const [n, m] = [Math.max(1, Math.round(l / 9)), Math.max(1, Math.round(w / 5))];
  for (let i = 0; i <= n; i++) {
    const row = [];
    for (let j = 0; j <= m; j++) {
      const [s, o] = [(i / n - 0.5) * (l - 1), (j / m - 0.5) * (w - 1)];
      const [x, y] = [box.x + tx * s + ty * o, box.y + ty * s - tx * o];
      const spot = [0, 0.8, -0.8, 1.6, -1.6, 2.2, -2.2].map((e) => [x + ty * e, y - tx * e]).find((p) => q.clear(...p, 2.75, 2.2));
      if (spot && !row.some((p) => Math.hypot(p[0] - spot[0], p[1] - spot[1]) < 4)) row.push(spot);
    }
    posts.push(...row);
  }
  return posts.flat().map((v) => round(v, 10));
}
/** a roof over tracks and platforms alike, standing on its own posts */
function hall(q, r) {
  const line = middle(r).map(q.xy);
  const [a, b] = [line[0], line.at(-1)];
  const [l, w] = [Math.hypot(b[0] - a[0], b[1] - a[1]), breadth(r)];
  const box = rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l, l, w);
  const over = [...spread(box, 2)].some(([x, y]) => q.index.clearance(x, y, -99, 999) < 2.4);
  return {
    x: round(box.x, 10),
    y: round(box.y, 10),
    a: round(Math.atan2(box.ty, box.tx), 1e4),
    l: round(l, 10),
    w: round(w, 10),
    k: r.kind,
    c: clean(r.colour),
    r: +!!r.ribs,
    over: +over,
    p: standing(q, box),
  };
}
/** platforms that only the satellite picture shows: a roofed strip where the game has none */
export function missingPlatforms(q) {
  const groups = new Map();
  for (const r of q.note.roofs || []) {
    if (
      !r.u ||
      !r.v ||
      !r.pf?.length ||
      r.upper ||
      overTracks(r) ||
      r.kind === 'deck' ||
      breadth(r) > 17 ||
      other(q, r.pf) ||
      /^NG|[a-z]{4}/.test(r.pf[0]) ||
      under(q, r)
    )
      continue;
    const key = r.pf.join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const out = [];
  for (const list of groups.values()) {
    list.sort((a, b) => a.u[0] - b.u[0]);
    // roofs of one platform far apart, or in different rows, are different pieces
    const runs = [[list[0]]];
    for (const r of list.slice(1)) {
      const last = runs.at(-1).at(-1);
      const mid = (p) => (p.v[0] + p.v[1]) / 2;
      if (r.u[0] - last.u[1] < 130 && Math.abs(mid(r) - mid(last)) < 9) runs.at(-1).push(r);
      else runs.push([r]);
    }
    for (const run of runs) {
      const half = Math.max(2.4, Math.min(6, run.reduce((a, r) => a + breadth(r) / 2, 0) / run.length));
      const line = run.flatMap((r) => middle(r));
      const first = [line[0][0] - 9, line[0][1]];
      const last = [line.at(-1)[0] + 9, line.at(-1)[1]];
      const P = [first, ...line, last];
      const outline = [...P.map(([u, v]) => [u, v - half]), ...P.map(([u, v]) => [u, v + half]).reverse()].map(q.xy);
      out.push({ refs: run[0].pf, outline: [...outline, outline[0]] });
    }
  }
  return out;
}
/** @returns {{roofs: object[], halls: object[]}} */
export function planRoofs(q, log) {
  const roofs = [];
  const halls = [];
  for (const r of q.note.roofs || []) {
    if (!r.u || !r.v || r.upper || other(q, r.pf)) continue;
    const at = under(q, r);
    const width = breadth(r);
    if (at && !overTracks(r) && width < at.deck.width + 7 && r.kind !== 'deck') {
      const roof = onPlatform(q, r, at);
      if (roof) roofs.push(roof);
      continue;
    }
    const c = q.xy([(r.u[0] + r.u[1]) / 2, (r.v[0] + r.v[1]) / 2]);
    if (q.bridges.some((b) => b.kind === 'deck' && b.walk.project(...c).d < b.w / 2 + 6)) continue; // the deck brings its own roof
    if (width < 4 || r.u[1] - r.u[0] < 6) continue;
    halls.push(hall(q, r));
  }
  for (const r of q.note.roofs || [])
    if (r.pf?.length && !r.upper && !other(q, r.pf) && !under(q, r) && r.kind !== 'deck') log.push(`${q.code}: roof ${r.pf} ${r.u} ${r.v} is over no platform`);
  return { roofs: merge(roofs), halls };
}
/** no two roofs over the same place: the later one gives way */
function merge(roofs) {
  const out = [];
  for (const r of roofs.sort((a, b) => a.i - b.i || a.a - b.a)) {
    const last = out.filter((p) => p.i === r.i && !(p.o && r.o && (p.o[1] <= r.o[0] + 0.5 || r.o[1] <= p.o[0] + 0.5))).at(-1);
    if (last && last.b > r.a - 1.5) {
      if (r.b < last.b + 5) continue;
      r.a = round(last.b + 0.02);
    }
    out.push(r);
  }
  return out;
}
/** roofs stop where a stair rises through them */
export function cutRoofs({ roofs, halls }, q) {
  const out = [];
  for (const r of roofs) {
    let left = [[r.a, r.b]];
    for (const s of q.stairs.filter((p) => p.i === r.i)) {
      const reach = [Math.min(s.hi, s.lo), Math.max(s.hi, s.lo)];
      const low = s.lo > s.hi ? [reach[0] - 0.4, s.lo - 3.4] : [s.lo + 3.4, reach[1] + 0.4];
      if (r.o && (s.o + s.w / 2 < r.o[0] || s.o - s.w / 2 > r.o[1])) continue;
      left = left.flatMap(([a, b]) => [
        [a, Math.min(b, low[0])],
        [Math.max(a, low[1]), b],
      ]);
    }
    for (const [a, b] of left) if (b - a > 4) out.push({ ...r, a: round(a), b: round(b) });
  }
  const posts = (h) => {
    const P = [];
    for (let k = 0; k < h.p.length; k += 2) if (!q.blocks.some((b) => inRect(b, h.p[k], h.p[k + 1], 0.3))) P.push(h.p[k], h.p[k + 1]);
    return { ...h, p: P };
  };
  return { roofs: out, halls: halls.map(posts) };
}
