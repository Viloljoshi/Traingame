// Keeps platforms clear of the tracks around them: narrower where a track runs along the back, shorter where one cuts across an end.
import { Network } from '../src/sim/network.js';
import { EDGE, platformShape } from '../src/world/platformShape.js';

const ROOM = 0.25; // metres a platform may come closer to a track than its edge
const tenth = (v) => Math.round(v * 10) / 10;

/** for every cross-section that a track runs through: where it is, and how wide the platform could be there */
export function hits(net, lines, def, shape, slack = ROOM) {
  const out = [];
  for (const r of shape.rows)
    for (const l of lines) {
      const c = { x: r.x + (r.rx * r.w) / 2, y: r.y + (r.ry * r.w) / 2 };
      const q = l.project(c.x, c.y);
      if (q.s <= 0 || q.s >= l.len) continue;
      const p = l.at(q.s, {});
      if (Math.hypot(p.x - c.x, p.y - c.y) > 30 || Math.abs(p.z - r.z) > 4) continue;
      const off = (p.x - r.x) * r.rx + (p.y - r.y) * r.ry; // from the front edge of the platform to the track
      if (off > r.w / 2 ? off < r.w + EDGE - slack : off > slack - EDGE) out.push({ d: r.d, line: l.id, room: off - EDGE });
    }
  return out;
}
/** a platform with one track that is as wide everywhere as the track behind it leaves room for */
function fitted(def, shape, bad) {
  const room = (d) => Math.min(...bad.filter((b) => b.d === d).map((b) => Math.max(0, b.room)));
  return [...def.slice(0, 9), shape.rows.flatMap((r) => [r.d, tenth(Math.min(r.w, room(r.d)))])];
}
/** returns the platforms of net.json, trimmed */
export function clearPlatforms(raw, say) {
  const net = new Network(raw);
  const all = Object.values(net.lines).filter((l) => !(l.loop && l.dir < 0));
  const beside = (id) => all.filter((l) => l.id[0] === id[0]);
  const foreign = (id) => all.filter((l) => l.id[0] !== id[0]);
  return raw.plats.map((old) => {
    const lines = beside(old[1] || old[2]);
    let def = old;
    // a track of another railway behind a platform: it is as wide as there is room for
    const others = !(old[1] && old[2]) ? foreign(old[1] || old[2]) : [];
    const first = others.length ? platformShape(net, lines, old) : null;
    const behind = first ? hits(net, others, old, first, 0) : [];
    if (behind.length) {
      say(`${old.slice(0, 3).join(' ')}: ${[...new Set(behind.map((b) => b.line))].join(', ')} behind it`);
      const room = behind.map((b) => b.room).filter((v) => v > 2);
      def = old.length > 5 ? fitted(old, first, behind) : [...old.slice(0, 3), tenth(Math.min(old[3], ...room) - 0.15), ...old.slice(4)];
    }
    for (let turn = 0; turn < 3; turn++) {
      const shape = platformShape(net, lines, def);
      const bad = shape ? hits(net, lines, def, shape) : [];
      if (!bad.length) break;
      const near = bad.filter((b) => Math.abs(b.d) < 60 && b.room > 2);
      const single = !(def[1] && def[2]);
      say(`${def.slice(0, 3).join(' ')}: ${[...new Set(bad.map((b) => b.line))].join(', ')} at ${bad[0].d}..${bad.at(-1).d} m`);
      if (single && near.length) def = [...def.slice(0, 3), tenth(Math.min(...near.map((b) => b.room))), ...def.slice(4)];
      else if (def.length > 5) {
        const back = bad.filter((b) => b.d < 0).map((b) => -b.d - 5);
        const front = bad.filter((b) => b.d >= 0).map((b) => b.d - 5);
        def = [...def.slice(0, 7), Math.min(def[7], ...back), Math.min(def[8], ...front)];
      } else break;
    }
    return def;
  });
}
