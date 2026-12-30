// Finds out which outlines of the map are towers or landmarks, how high they really are and how they look.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { proj, ROOT } from '../geo.mjs';
import { area, middle } from './read.mjs';
import { hash } from './filler.mjs';
import { KNOWN, NOT, PUBLIC, DRAWN, TOWERS } from './landmarks.mjs';

const FLOOR = 3.15;
const TALL = 44; // metres from which a building belongs to the skyline
const FAIR = [2.4, 6.2]; // metres a floor may have: a height outside that is a slip of the mapper's
const SITE = [350, 2600]; // square metres of a building site on which a tower goes up
const ESTATE = 4e5; // square metres; bigger ones are whole quarters with streets and shops of their own
const PLOT = [900, 60000]; // square metres of a ground that can be one building
const FILLS = 0.22; // share of its ground a building must cover to be the one meant
const NAMELESS = 60; // square metres under which a public building is not worth a shape of its own

/** what the repository keeps of the answers of fetch_towers.mjs */
export const kept = () => JSON.parse(zlib.gunzipSync(fs.readFileSync(`${ROOT}/metro/data-src/towers.json.gz`)));
export const inside = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
};
/** the height in metres that floors and height tags of a building agree on, or 0 */
export function trueHeight(tags) {
  const floors = parseInt(tags['building:levels'], 10) || 0;
  const text = String(tags.height || '');
  let h = parseFloat(text) || 0;
  if (/ft|feet|'/.test(text)) h *= 0.3048;
  if (/cm/.test(text)) h /= 100;
  if (!floors) return h > 330 ? 0 : h;
  return h && h / floors > FAIR[0] && h / floors < FAIR[1] ? h : floors * FLOOR + 2;
}
const place = (at, x, y) => {
  if (!at) return true;
  const [a, b] = proj(at[0], at[1]);
  return Math.hypot(a - x, b - y) < at[2] * 1000;
};
const between = (h, r) => (Array.isArray(h) ? h[0] + (h[1] - h[0]) * r : h);

export class Finder {
  /** @param {{complexes: {name: string, P: number[][]}[]}} o */
  constructor({ complexes }) {
    this.sets = complexes.flatMap((c) => {
      const hit = KNOWN.find(([re]) => re.test(c.name));
      return hit && hit[1].a ? [{ ...c, k: hit[1], left: hit[1].n ?? 99, x: middle(c.P)[0], y: middle(c.P)[1], A: Math.abs(area(c.P)) }] : [];
    });
    /** malls and the like of which the map names only the ground */
    this.grounds = complexes.flatMap((c) => {
      const hit = !NOT.test(c.name) && KNOWN.find(([re]) => re.test(c.name));
      const A = Math.abs(area(c.P));
      return hit && !hit[1].a && A > PLOT[0] && A < PLOT[1] ? [{ ...c, A }] : [];
    });
    this.sets.sort((p, q) => p.A - q.A);
    this.found = [];
  }
  /** gives the name of such a ground to the big house on it. @returns {object[]} the grounds without one, on which the outline itself is built up */
  christen(houses) {
    const best = new Map();
    for (const h of houses) {
      const [x, y] = middle(h.P);
      const g = this.grounds.find((q) => Math.abs(q.P[0][0] - x) < 900 && Math.abs(q.P[0][1] - y) < 900 && inside(q.P, x, y));
      if (!g) continue;
      const A = Math.abs(area(h.P));
      if (!best.has(g) || best.get(g).A < A) best.set(g, { h, A });
    }
    for (const [g, { h, A }] of best) if (A > g.A * FILLS && !h.tags.name) h.tags.name = g.name;
    return this.grounds.filter((g) => !best.has(g) || best.get(g).A <= g.A * FILLS);
  }
  /** @returns {object|null} h, s, c, g, sign of a tower or landmark, or null for any other house */
  look(tags, P, id) {
    const A = Math.abs(area(P));
    const [x, y] = middle(P);
    const r = hash(id, 7);
    const own = trueHeight(tags);
    const name = tags['name:en'] || tags.name || '';
    const by = this.byName(name, own, r, x, y, A) || this.byPlace(own, r, x, y, A);
    if (by) return by;
    if (own >= TALL) return this.plain(tags, own, r);
    if (tags.building === 'construction' && A > SITE[0] && A < SITE[1]) return { h: 34 + r * 78, s: 'site', c: '#bdb7ab', g: r > 0.4 ? '#2f7d5a' : '#3a6f9e' };
    return this.publicly(tags, name, own, A, r);
  }
  byName(name, own, r, x, y, A) {
    const hit = name && !NOT.test(name) && KNOWN.find(([re, k]) => re.test(name) && place(k.at, x, y));
    if (!hit || A < 120) return null;
    const { h, s, c, g, sign, a } = hit[1];
    if (a && own && own < 30 && !sign) return null; // a low house of the same estate
    this.found.push(name);
    return { h: own >= TALL && a ? own : between(h, r) || own || TALL, s, c, g, sign };
  }
  byPlace(own, r, x, y, A) {
    const set = this.sets.find((q) => q.left > 0 && A >= q.k.a[0] && A <= q.k.a[1] && place(q.k.at, x, y) && inside(q.P, x, y));
    if (!set || (own && own < 20)) return null;
    set.left--;
    this.found.push(set.name);
    const { h, s, c, g } = set.k;
    return { h: own >= TALL && Array.isArray(h) ? own : between(h, r), s, c, g };
  }
  plain(tags, h, r) {
    const office = /office|commercial|hotel/.test(tags.building);
    const [c, g] = TOWERS[Math.floor(r * TOWERS.length)];
    if (office) return { h, s: 'glass', c: '#cdd2d3', g: r > 0.5 ? '#4a7890' : '#4b8583' };
    return { h, s: h > 150 || r > 0.86 ? 'lux' : 'res', c: tags['building:colour']?.startsWith('#') ? tags['building:colour'] : c, g };
  }
  publicly(tags, name, own, A, r) {
    if (!name || A < NAMELESS) return null;
    const what = [tags.shop === 'mall' && 'mall', tags.building, tags.religion, tags.amenity, tags.leisure].filter(Boolean);
    const hit = PUBLIC.find(([re]) => what.some((w) => re.test(w)));
    if (
      !hit ||
      (/^(yes|apartments|house|residential)$/.test(tags.building) && !/place_of_worship|hospital|college|university/.test(tags.amenity || '') && tags.shop !== 'mall')
    )
      return null;
    const { s, c, g, h } = hit[1];
    const floors = 3 + Math.floor(r * 4);
    return { h: own || h || floors * 3.4, s, c, g, sign: /^(mall|slab|glass)$/.test(s) && /^[\x20-\x7e]+$/.test(name) ? name.slice(0, 34).toUpperCase() : undefined };
  }
  /** outlines of the estates in which nothing but their own towers stands */
  get estates() {
    return this.sets.filter((s) => /^(res|lux|neo)$/.test(s.k.s) && s.A < ESTATE).map((s) => s.P);
  }
  /** those the map does not show yet */
  static drawn() {
    return DRAWN.map(([name, [lat, lon, side, turn], k]) => {
      const [x, y] = proj(lat, lon);
      const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      const at = (a, b) => [x + ((a * c - b * s) * side) / 2, y + ((a * s + b * c) * side) / 2];
      return { name, P: [at(-1, -0.8), at(1, -0.8), at(1, 0.8), at(-1, 0.8)], k };
    });
  }
}
/** colours and signs are written once and named by number. */
export function packer() {
  const lists = { colours: [], signs: [] };
  const num = (list, v) => {
    if (v === undefined) return -1;
    if (!list.includes(v)) list.push(v);
    return list.indexOf(v);
  };
  const R = Math.round;
  const STYLES = ['res', 'lux', 'glass', 'neo', 'site', 'spire', 'stone', 'mall', 'slab', 'dome', 'mosque', 'temple', 'church', 'bowl', 'hall'];
  const rows = [];
  return {
    /** @param {{P: number[][], z: number, k: object, r: number, face: number}} b face: which side looks at the line */
    add({ P, z, k, r, face }) {
      const s = STYLES.indexOf(k.s);
      if (s < 0) throw new Error(`no such style ${k.s}`);
      const flat = P.flatMap((p, i) => [0, 1].map((a) => R(p[a] * 10) - (i ? R(P[i - 1][a] * 10) : 0)));
      rows.push([s, R(k.h * 10), R(z * 10), R(r * 255), num(lists.colours, k.c), num(lists.colours, k.g), num(lists.signs, k.sign), face, ...flat]);
    },
    get all() {
      return { styles: STYLES, ...lists, rows };
    },
  };
}
