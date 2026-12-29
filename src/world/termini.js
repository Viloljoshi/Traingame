// Where a line ends at a station: red buffer stops in front of the concourse.
import { frame } from './stations/paint.js';

/** does another line run on past this end */
const goesOn = (lines, line, p) =>
  lines.some((l) => {
    if (l === line || (l.loop && l.loop === line.loop)) return false;
    const q = l.project(p.x, p.y);
    const at = l.at(q.s, {});
    return Math.hypot(at.x - p.x, at.y - p.y) < 2.2 && q.s > 15 && q.s < l.len - 15;
  });

/**
 * Buffer stops at the ends of the lines that finish at a station.
 * @param {import('./stations/kit.js').Kits} k
 * @param {object[]} lines lines of this railway
 * @param {object[]} islands platforms of the station
 */
export function buffers(k, lines, islands) {
  const seen = [];
  for (const line of lines.filter((l) => !l.yard))
    for (const s of [0, line.len]) {
      if (line.loop && line.bay !== (s ? 1 : -1)) continue; // a loop that joins other tracks at this end
      const p = line.at(s, {});
      const beside = islands.some((isl) => !isl.upper && isl.rows.some((r) => Math.hypot(r.x - p.x, r.y - p.y) < 24 + r.w));
      if (!beside || seen.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 2.5) || goesOn(lines, line, p)) continue;
      seen.push({ x: p.x, y: p.y });
      const f = frame(p.x, p.y, p.z, Math.atan2(p.ty, p.tx) + (s ? 0 : Math.PI));
      k.light(0.5);
      k.frame.box(...f.at(1.6, 0, -0.3), 1.6, 2.7, 1.1, f.yaw, '#8d867a');
      k.frame.box(...f.at(1, 0, 0.75), 0.4, 2.5, 0.5, f.yaw, '#c8261c');
      for (const o of [-0.9, 0.9]) k.frame.box(...f.at(0.6, o, 0.82), 0.5, 0.4, 0.36, f.yaw, '#2c2a28');
      for (const o of [-0.75, 0.75]) k.frame.bar(f.at(3.6, o, 0), f.at(1.2, o, 1.1), 0.16, '#c8261c');
      k.small.box(...f.at(1, 0, 1.25), 0.1, 0.5, 0.5, f.yaw, '#f0ede2');
      k.glow.box(...f.at(0.9, 0, 1.4), 0.06, 0.2, 0.2, f.yaw, '#ff3a22');
    }
}
