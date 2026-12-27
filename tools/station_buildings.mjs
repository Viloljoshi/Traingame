// Finds a place beside the tracks for the buildings in the station notes.
import { inRect, rect, round, spread } from './station_plan.mjs';
import { clean, standing } from './station_roofs.mjs';

const CITY = new Set(['flats', 'factory', 'school', 'hospital', 'market']); // the scenery has most of these from the map already
const WALLS = ['#d9c9a3', '#e2d6bb', '#cfc4ae', '#d8c0a0', '#dfdccb', '#c9b893'];
const REACH = 130; // metres to either side of the line

const area = (P) => Math.abs(P.reduce((a, p, i) => a + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0) / 2);
function inside(P, x, y) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
}
/** how much of a footprint the houses of the scenery already fill */
function built(q, box) {
  const all = [...spread(box, 4)];
  const near = q.scenery.houses.filter((P) => Math.hypot(P[0][0] - box.x, P[0][1] - box.y) < box.l + box.w + 60);
  return all.filter(([x, y]) => near.some((P) => inside(P, x, y))).length / all.length;
}
/** the largest rectangle inside a footprint where nothing is in the way */
function room(q, box) {
  const [n, m] = [box.l, box.w].map((v) => Math.max(3, Math.min(48, Math.round(v / 1.5))));
  const [dl, dw] = [box.l / n, box.w / m];
  const near = q.around.flatMap((p) => p.blocks).filter((b) => Math.hypot(b.x - box.x, b.y - box.y) < (b.l + b.w + box.l + box.w) / 2 + 2);
  const decks = q.around.flatMap((p) => p.decks);
  const free = (i, j) => {
    const [a, o] = [((i + 0.5) / n - 0.5) * box.l, ((j + 0.5) / m - 0.5) * box.w];
    const [x, y] = [box.x + box.tx * a + box.ty * o, box.y + box.ty * a - box.tx * o];
    const slack = Math.max(dl, dw) / 2;
    return q.clear(x, y, 2.4 + slack, 1.9 + slack) && !decks.some((d) => d?.locate(x, y, slack)) && !near.some((b) => inRect(b, x, y, slack * 0.6));
  };
  const tall = new Array(m).fill(0);
  let best = { size: 0 };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) tall[j] = free(i, j) ? tall[j] + 1 : 0;
    for (let j = 0; j < m; j++)
      for (let k = j, low = Infinity; k < m && tall[k]; k++) {
        low = Math.min(low, tall[k]);
        const size = low * (k - j + 1);
        if (size > best.size) best = { size, i0: i - low + 1, i1: i + 1, j0: j, j1: k + 1 };
      }
  }
  if (!best.size) return null;
  const [a, o] = [((best.i0 + best.i1) / 2 / n - 0.5) * box.l, ((best.j0 + best.j1) / 2 / m - 0.5) * box.w];
  return rect(box.x + box.tx * a + box.ty * o, box.y + box.ty * a - box.tx * o, box.tx, box.ty, (best.i1 - best.i0) * dl, (best.j1 - best.j0) * dw);
}
/** a hall on stilts over the tracks */
function onStilts(q, box, words) {
  if (!/deck|stilt|over the|above/i.test(words)) return null;
  const posts = standing(q, box);
  return posts.length > 5 ? { ...box, posts, z: Math.max(...q.decks.filter(Boolean).map((d) => d.rows[0].z), q.rail0) + 7.6 } : null;
}
function onPlatform(q, box, subway = false) {
  for (let i = 0; i < q.decks.length; i++) {
    const deck = q.decks[i];
    const at = deck?.locate(box.x, box.y, 0);
    if (!at || at.w < (subway ? 5 : 7) || deck.upper) continue;
    const keep = subway ? 1.7 : 2.6; // metres left for people along the edge
    const [o0, o1] = [keep, deck.two ? at.w - keep : at.w - 0.2];
    const [w, l] = [Math.min(o1 - o0, box.w), Math.min(box.l, 26)];
    const [x, y] = deck.point(at.d, (o0 + o1) / 2);
    const r = deck.row(at.d);
    const place = rect(x, y, r.tx, r.ty, l, w);
    if (w < 2 || at.d - l / 2 < deck.from + 3 || at.d + l / 2 > deck.to - 3) continue;
    if ([...spread(place, 1.2)].some(([a, b]) => q.blocks.some((k) => inRect(k, a, b, 1)))) continue;
    return { ...place, z: r.z, i, d: at.d };
  }
  return null;
}
/** which way the front looks: towards the street, away from the tracks */
const front = (q, x, y) => Math.sign((x - q.s.x) * q.away[1] - (y - q.s.y) * q.away[0] || 1);

/** @returns {object[]} buildings with their place, size and what they look like */
export function planBuildings(q, log) {
  const out = [];
  for (const [n, b] of q.note.buildings.entries()) {
    if (!b.u || !b.v || Math.min(...b.v.map(Math.abs)) > REACH || Math.abs(b.u[0] + b.u[1]) / 2 > 420) continue;
    const [A, B, C] = [
      [b.u[0], b.v[0]],
      [b.u[1], b.v[0]],
      [b.u[0], b.v[1]],
    ].map(q.xy);
    const [l, w] = [Math.hypot(B[0] - A[0], B[1] - A[1]), Math.hypot(C[0] - A[0], C[1] - A[1])];
    if (l < 2 || w < 2) continue;
    const box = rect((B[0] + C[0]) / 2, (B[1] + C[1]) / 2, (B[0] - A[0]) / l, (B[1] - A[1]) / l, l, w);
    const words = `${b.name} ${b.look || ''}`;
    if (CITY.has(b.kind) && (l * w > 5200 || built(q, box) > 0.3)) continue;
    let place = room(q, box);
    if (!place || place.w < 2.2 || place.l < 2.4) {
      place = CITY.has(b.kind) ? null : onPlatform(q, box, b.kind === 'subway') || onStilts(q, box, words);
      const up = q.bridges.find((p) => p.kind === 'deck' && p.walk.project(box.x, box.y).d < p.w / 2 + 4);
      if (!place && up) continue; // a hall on the deck is part of the deck
      if (!place) {
        log.push(`${q.code}: no room for ${b.kind} "${b.name}"`);
        continue;
      }
    }
    if (out.some((o) => [...spread(place, 2)].filter(([x, y]) => inRect({ ...o.box }, x, y)).length > 4)) continue;
    q.blocks.push(place);
    const data = {
      k: b.kind,
      n: b.name,
      x: round(place.x, 10),
      y: round(place.y, 10),
      a: round(Math.atan2(place.ty, place.tx), 1e4),
      l: round(place.l, 10),
      w: round(place.w, 10),
      h: Math.max(1, Math.min(25, Math.round(b.storeys || 1))),
      z: round(place.z ?? q.rail(place.x, place.y) - 0.75),
      r: clean(b.roof) || '#a8a59c',
      c: b.wall || (b.kind === 'booking' || b.kind === 'cabin' ? q.style.wall : WALLS[(n + q.code.charCodeAt(0)) % WALLS.length]),
      f: front(q, place.x, place.y),
      s: shape(words, b),
    };
    if (place.posts) data.p = place.posts;
    if (place.i !== undefined) data.i = place.i;
    if (place.i !== undefined) data.d = round(place.d, 10);
    out.push(Object.defineProperty(data, 'box', { value: place, enumerable: false }));
  }
  return out;
}
const shape = (t, b) => {
  const s = t.toLowerCase();
  const tags = [];
  if (/dome/.test(s)) tags.push('dome');
  if (/gable|pitched|steep|ridge/.test(s)) tags.push('gable');
  if (/tile/.test(s)) tags.push('tile');
  if (/sheet|shed|corrugat/.test(s)) tags.push('sheet');
  if (/arch|stone|gothic|18\d\d|19[0-3]\d/.test(s)) tags.push('arch');
  if (/glass/.test(s)) tags.push('glass');
  if (/round|vault|barrel/.test(s)) tags.push('round');
  if (/tower|minaret|shikhara|spire/.test(s)) tags.push('tower');
  if (
    area([
      [0, 0],
      [b.u[1] - b.u[0], 0],
      [b.u[1] - b.u[0], b.v[1] - b.v[0]],
      [0, b.v[1] - b.v[0]],
    ]) > 1500
  )
    tags.push('big');
  return tags;
};
