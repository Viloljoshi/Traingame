// Sorts the raw answers of OpenStreetMap into roads, houses, water and greens.
import fs from 'node:fs';
import path from 'node:path';
import { proj } from '../geo.mjs';

const FLOOR = 3.1;
/** floors by the kind of building where the map gives neither height nor floors */
const FLOORS = {
  house: 2,
  hut: 1,
  shed: 1,
  industrial: 2,
  warehouse: 2,
  school: 3,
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
const WET_WIDTH = { river: 26, stream: 6, canal: 8, drain: 3.5 };

export const area = (P) => P.reduce((s, p, i) => s + P[(i || P.length) - 1][0] * p[1] - p[0] * P[(i || P.length) - 1][1], 0) / 2;
export const middle = (P) => [0, 1].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length);
const thin = (P, d) => P.filter((p, i, a) => i === 0 || i === a.length - 1 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > d);
const lineOf = (g) => g.filter(Boolean).map((q) => proj(q.lat, q.lon));

/** guesses the height of a building from its footprint. @param {number} r 0..1 fixed for the building */
export function heightOf(tags, A, r) {
  const h = parseFloat(tags.height) || 0;
  if (h) return h;
  const known = parseInt(tags['building:levels'], 10) || FLOORS[tags.building];
  if (known) return known * FLOOR + 1;
  if (A < 60) return FLOOR + 1;
  if (A < 160) return (2 + Math.floor(r * 3)) * FLOOR + 1;
  if (A < 900) return (3 + Math.floor(r * 5) + (r > 0.9 ? 9 : 0)) * FLOOR + 1;
  return ((A < 2500 ? 3 : 2) + Math.floor(r * 3)) * FLOOR + 1;
}
const ROOFS = [/gr[ea]y|gery/, /white|whitw/, /bl.?ue|bule|^bue/, /silver|metal/, /red|maroon/, /brown/, /orange/, /green|teal|cyan/, /yellow/];
/** the colour of the roof as mapped: 0 unknown, 1 grey, 2 white, 3 blue, 4 silver, 5 red, 6 brown, 7 orange, 8 green, 9 yellow */
export const roofOf = (tags) => ROOFS.findIndex((re) => re.test((tags['roof:colour'] || '').toLowerCase())) + 1;
/** @param {(tags: object, line: number[][], id: number) => void} each called once for every way and every outer ring of an area */
export function readAll(dir, each) {
  const seen = new Set();
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json')))
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f))).elements) {
      if (seen.has(e.type + e.id)) continue;
      seen.add(e.type + e.id);
      const rings = e.type === 'relation' ? (e.members || []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry) : e.geometry ? [e.geometry] : [];
      for (const g of rings) {
        const line = lineOf(g);
        if (line.length > 1) each(e.tags || {}, line, e.id);
      }
    }
}
export function sorted(dir) {
  const res = { roads: [], houses: [], pools: [], rivers: [], marsh: [], greens: [] };
  readAll(dir, (t, line, id) => {
    if (t.highway) {
      if (t.tunnel !== 'yes') res.roads.push({ tags: t, line });
    } else if (t.building) {
      if (line.length > 3 && !/^(train_station|roof)$/.test(t.building) && !t.railway) res.houses.push({ tags: t, P: thin(line, 1.2).slice(0, -1), id });
    } else if (t.waterway) res.rivers.push({ P: thin(line, 3), w: parseFloat(t.width) || WET_WIDTH[t.waterway] || 4 });
    else if (line.length > 3) {
      const kind = t.natural || t.leisure || t.landuse;
      const P = thin(line, 3);
      if (kind === 'water') res.pools.push(P);
      else if (kind === 'wetland' || kind === 'salt_pond') res.marsh.push(P);
      else if (kind && kind !== 'coastline') res.greens.push({ kind, P });
    }
  });
  return res;
}
