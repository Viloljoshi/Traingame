// Puts one station together from its measured looks, in small steps so that no frame of the game has to wait for it. Needs no browser.
import { STEP, platformShape } from '../platformShape.js';
import { buffers } from '../termini.js';
import { Course, bridge } from './bridges.js';
import { building } from './buildings.js';
import { furnish } from './furniture.js';
import { hall } from './halls.js';
import { Kits } from './kit.js';
import { extras } from './landmarks.js';
import { Island, slab, walls } from './platforms.js';
import { roof } from './roofs.js';
import { mix } from './paint.js';
import { panelUv } from './signs.js';
import { reachTracks, sidesOf } from './otherSides.js';
import { lift, stair } from './stairs.js';

const PLAIN = {
  col: '#4b7480',
  base: '#7c3b34',
  wall: '#dccfae',
  skirt: '#7c3b34',
  fence: 'wall',
  edge: 'plain',
  floor: 'flag',
  strip: 1,
  side: 'truss',
  post: 'H',
  hut: '#c8b48c',
};

/** rows of net.plats that belong to a station of one railway, in the order the looks count them; harbour: the platforms of the Harbour line, else those of the others */
export const platformsOf = (net, code, harbour = false) => net.plats.filter((p) => p[0] === code && (p[1] || p[2]) && ((p[1] || p[2])[0] === 'H') === harbour);

/** platform of another railway, or one the running lines do not touch, from its row of numbers in the looks */
function otherShape({ d, r, a, f }) {
  const rows = [];
  for (let i = 0; i < r.length; i += 4) rows.push({ d: d + (i / 4) * STEP, x: r[i], y: r[i + 1], z: r[i + 2], w: r[i + 3], rx: a[0], ry: a[1], tx: a[2], ty: a[3] });
  return { rows, from: rows[0].d, to: rows.at(-1).d, two: !!(f[0] && f[1]), up: false, faces: [] };
}
/** the platforms of a station, and its looks with everything in the right place on them; guests: lines of other railways that stop at the `others` */
function islandsOf(net, lines, code, look, guests) {
  const own = platformsOf(net, code, !!look.harbour).map((def, i) => {
    const s = platformShape(net, lines, def);
    if (!s) return null;
    const nums = s.faces.map((f) => String(f.line.no ?? net.pf[code]?.[f.line.id] ?? ''));
    return new Island(s, i, { edges: [true, s.two], nums, upper: !!look.high });
  });
  const aside = new Map(); // how far the edge a platform is measured from had to move
  const more = look.others.map((o, j) => {
    const i = own.length + j;
    const edges = o.f.map(Boolean);
    const shape = otherShape(o);
    const { rows, moved } = reachTracks(shape.rows, edges, guests);
    if (moved) aside.set(i, moved);
    const isl = new Island({ ...shape, rows }, i, { edges, nums: o.n });
    isl.faces = sidesOf(isl, guests);
    return isl;
  });
  return { all: [...own, ...more], look: aside.size ? shifted(look, aside) : look };
}
/** the looks with what stands on a platform told from its moved edge */
function shifted(look, aside) {
  const by = (q, d) => aside.get(q.i)?.(d) ?? 0;
  return {
    ...look,
    stairs: look.stairs.map((s) => (aside.has(s.i) ? { ...s, o: s.o + by(s, s.lo) } : s)),
    lifts: look.lifts.map((l) => (aside.has(l.i) ? { ...l, o: l.o + by(l, l.d) } : l)),
    roofs: look.roofs.map((r) => (r.o && aside.has(r.i) ? { ...r, o: r.o.map((o) => o + by(r, (r.a + r.b) / 2)) } : r)),
  };
}
/** the place of a map point on a platform, or null when it is beside it */
export function locate(isl, x, y, slack = 0) {
  let best = null;
  for (const r of isl.rows) {
    const along = (x - r.x) * r.tx + (y - r.y) * r.ty;
    if (Math.abs(along) > STEP / 2 + 0.3) continue;
    const o = (x - r.x) * r.rx + (y - r.y) * r.ry;
    if (o < -slack || o > r.w + slack) continue;
    if (!best || Math.abs(along) < best.near) best = { d: r.d + along, o, z: r.z, w: r.w, near: Math.abs(along) };
  }
  return best;
}
/** what the builders ask about the ground: its height, that of the rails, and where a bridge passes over tracks */
function surroundings(islands, rail, index) {
  const level = (x, y) => {
    let best = [Infinity, rail];
    for (const isl of islands)
      if (!isl.upper)
        for (let i = 0; i < isl.rows.length; i += 4) {
          const r = isl.rows[i];
          const d = (r.x - x) ** 2 + (r.y - y) ** 2;
          if (d < best[0]) best = [d, r.z - 0.98];
        }
    return best[1];
  };
  return {
    level,
    /** no running track so close that something beside it would touch a train */
    free: (x, y) => !index || index.clearance(x, y, -99, 999) > 2.05,
    ground(x, y) {
      for (const isl of islands) {
        const p = !isl.upper && locate(isl, x, y, 0.2);
        if (p) return p.z;
      }
      return level(x, y) - 0.85;
    },
    tracks(course) {
      const out = [];
      for (const isl of islands)
        isl.edges.forEach((e, side) => {
          if (!e || out.length > 6) return;
          let best = null;
          for (const r of isl.rows) {
            const o = side ? r.w + 1.9 : -1.9;
            const p = course.project(r.x + r.rx * o, r.y + r.ry * o);
            if (p.off < 4 && (!best || p.off < best.off)) best = p;
          }
          if (best && best.s > 3 && best.s < course.len - 3 && !out.some((s) => Math.abs(s - best.s) < 4)) out.push(best.s);
        });
      return out;
    },
  };
}
/** marks everything that stands on the platforms, so that furniture keeps away from it */
function reserve(islands, look) {
  for (const s of look.stairs) {
    const isl = s.i === undefined ? null : islands[s.i];
    if (!isl) continue;
    isl.busy.push([Math.min(s.hi, s.lo) - 0.8, Math.max(s.hi, s.lo) + 0.8, s.o - s.w / 2 - 0.15, s.o + s.w / 2 + 0.15]);
    // people leave the platform at the foot of the stair
    isl.stairs.push(Math.max(isl.from + 1, Math.min(isl.to - 1, s.lo + Math.sign(s.lo - s.hi) * 0.7)));
  }
  for (const l of look.lifts) islands[l.i]?.busy.push([l.d - 1.5, l.d + 1.5, l.o - 1.4, l.o + 1.4]);
  const stand = (x, y, r) => {
    for (const isl of islands) {
      const p = isl && locate(isl, x, y, 0.4);
      if (p) isl.busy.push([p.d - r, p.d + r, p.o - r, p.o + r]);
    }
  };
  for (const b of look.bridges) for (const [, ...v] of b.t) for (let i = 0; i < v.length; i += 2) stand(v[i], v[i + 1], 0.45);
  for (const h of look.halls) for (let i = 0; i < h.p.length; i += 2) stand(h.p[i], h.p[i + 1], 0.45);
  for (const b of look.builds) {
    const isl = b.i === undefined ? null : islands[b.i];
    const p = isl && locate(isl, b.x, b.y, 2);
    if (p) isl.busy.push([p.d - b.l / 2 - 0.8, p.d + b.l / 2 + 0.8, p.o - b.w / 2 - 0.2, p.o + b.w / 2 + 0.2]);
  }
}
/** the stretches of each platform that lie in the shade of a roof, a hall or a deck */
function covers(islands, look) {
  for (const r of look.roofs) islands[r.i]?.cover.push([r.a, r.b]);
  const over = look.halls.map((h) => {
    const [c, s] = [Math.cos(h.a), Math.sin(h.a)];
    return (x, y) => Math.abs((x - h.x) * c + (y - h.y) * s) < h.l / 2 && Math.abs((x - h.x) * s - (y - h.y) * c) < h.w / 2;
  });
  for (const b of look.bridges.filter((o) => o.k === 'deck' && o.w > 9)) {
    const course = new Course(b);
    over.push((x, y) => course.project(x, y).off < b.w / 2);
  }
  for (const isl of islands) {
    if (!isl) continue;
    isl.high = []; // roofs far above, where nothing can hang from
    let run = null;
    for (const r of isl.rows) {
      const [x, y] = [r.x + (r.rx * r.w) / 2, r.y + (r.ry * r.w) / 2];
      const under = over.some((f) => f(x, y));
      if (under) run ? (run[1] = r.d) : isl.high.push((run = [r.d, r.d]));
      else run = null;
    }
  }
}
/** openings in the walls behind the platforms: at stairs and at the doors of buildings */
const gatesOf = (look) => [
  ...look.stairs.filter((s) => s.g).map((s) => (look.high ? [s.g[0], s.g[1], 3] : [s.g[2], s.g[3], 4])), // from a platform on a viaduct the stair is entered at its top
  ...look.builds.filter((b) => /booking|entrance|heritage/.test(b.k) && !b.p).map((b) => [b.x, b.y, Math.max(6, b.l / 2 + 1)]),
];

const doorsOf = (look, islands) => [
  ...look.stairs
    .map((s) =>
      s.g ? [s.g[0], s.g[1], s.w / 2 + 0.25] : islands[s.i] ? [...islands[s.i].at(s.hi, s.o).slice(0, 2), s.w / 2 + 0.25, islands[s.i].nums.find(Boolean)] : null,
    )
    .filter(Boolean),
  ...look.lifts.filter((l) => islands[l.i]).map((l) => [...islands[l.i].at(l.d, l.o).slice(0, 2), 2.2]),
];
/** pillars and floor of a platform on a viaduct */
function viaduct(k, isl, legs = [], info) {
  k.light(0.1);
  for (let i = 0; i + 1 < isl.rows.length; i++) {
    const [a, b] = [isl.rows[i], isl.rows[i + 1]];
    const at = (r, o, z) => [r.x + r.rx * o, r.y + r.ry * o, r.z + z];
    k.frame.quad(at(a, 0, -1.8), at(b, 0, -1.8), at(b, b.w, -1.8), at(a, a.w, -1.8), '#99917f');
  }
  for (let i = 0; i < legs.length; i += 4) {
    const top = isl.rows[0].z - 1.8;
    const [p, q] = [
      [legs[i], legs[i + 1]],
      [legs[i + 2], legs[i + 3]],
    ];
    for (const [x, y] of [p, q]) k.frame.box(x, y, info.ground(x, y), 0.7, 0.7, top - info.ground(x, y), isl.yaw(isl.from), '#a89f8e', '');
    k.frame.bar([...p, top - 0.3], [...q, top - 0.3], 0.7, '#a89f8e', 0.7);
  }
}
/**
 * Builds a station step by step.
 * @param {object} net the network
 * @param {object[]} lines the lines of the railway the station belongs to
 * @param {string} code
 * @param {object} look its entry in public/data/station_looks.json
 * @param {{busy?: boolean, index?: import('../trackIndex.js').TrackIndex, guests?: object[]}} [o] busy: trains stop here, so there are indicators and people;
 * guests: the lines of other railways that stop at platforms of their own here
 * @returns {Generator<void, {kits: Kits, islands: object[], sides: object[]}>}
 */
export function* raise(net, lines, code, asMeasured, { busy = true, index = null, guests = [] } = {}) {
  const s = net.stations[code];
  const k = new Kits(s.x, s.y);
  const { all, look } = islandsOf(net, lines, code, asMeasured, guests);
  const style = { ...PLAIN, ...look.look };
  style.col = mix(style.col, '#7d8284', 0.25); // paint that has stood in the sun
  const islands = all.filter(Boolean);
  const info = surroundings(islands, look.at[2], index);
  reserve(all, look);
  covers(all, look);
  yield;
  const gates = gatesOf(look);
  const doors = doorsOf(look, all);
  const sides = all.flatMap((isl, i) => (isl && busy ? isl.faces.map((f) => ({ ...f, isl, i })) : []));
  const panels = (side) => panelUv(sides.indexOf(side), sides.length);
  for (const isl of islands) {
    yield* slab(k, isl, style);
    yield* walls(k, isl, style, gates, info.free);
    if (isl.upper) viaduct(k, isl, look.high[isl.i], info);
  }
  for (const r of look.roofs) if (all[r.i]) yield* roof(k, all[r.i], r, style);
  for (const h of look.halls) yield* hall(k, h, style, info);
  const courses = look.bridges.map((b) => new Course(b));
  for (let i = 0; i < look.bridges.length; i++) {
    yield* bridge(
      k,
      look.bridges[i],
      doors,
      courses.filter((_, j) => j !== i),
      style,
      info,
    );
    yield;
  }
  for (const t of look.stairs) if (t.g || all[t.i]) yield* stair(k, t, all[t.i], style);
  for (const l of look.lifts) if (all[l.i]) lift(k, l, all[l.i], style);
  yield;
  for (const isl of islands) {
    yield* furnish(
      k,
      isl,
      style,
      sides.filter((q) => q.isl === isl),
      panels,
    );
  }
  for (const b of look.builds) yield* building(k, b, style, info);
  buffers(k, lines, islands);
  extras(k, style, islands, look.builds, info);
  return { kits: k, islands, sides };
}
