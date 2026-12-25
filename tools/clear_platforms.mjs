// Keeps platforms clear of the tracks around them: narrower where a track runs along the back, shorter where one cuts across an end.
import { Network } from '../src/sim/network.js';
import { EDGE, platformShape } from '../src/world/platformShape.js';

const ROOM = 0.25; // metres a platform may come closer to a track than its edge
const tenth = (v) => Math.round(v * 10) / 10;

/** for every cross-section that a track runs through: where it is, and how wide the platform could be there */
export function hits(net, lines, def, shape) {
  const out = [];
  for (const r of shape.rows)
    for (const l of lines) {
      const c = { x: r.x + (r.rx * r.w) / 2, y: r.y + (r.ry * r.w) / 2 };
      const q = l.project(c.x, c.y);
      if (q.s <= 0 || q.s >= l.len) continue;
      const p = l.at(q.s, {});
      if (Math.hypot(p.x - c.x, p.y - c.y) > 30 || Math.abs(p.z - r.z) > 4) continue;
      const off = (p.x - r.x) * r.rx + (p.y - r.y) * r.ry; // from the front edge of the platform to the track
      if (off > r.w / 2 ? off < r.w + EDGE - ROOM : off > ROOM - EDGE) out.push({ d: r.d, line: l.id, room: off - EDGE });
    }
  return out;
}
/** returns the platforms of net.json, trimmed */
export function clearPlatforms(raw, say) {
  const net = new Network(raw);
  const beside = (id) => Object.values(net.lines).filter((l) => l.id[0] === id[0] && !(l.loop && l.dir < 0));
  return raw.plats.map((old) => {
    const lines = beside(old[1] || old[2]);
    let def = old;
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
