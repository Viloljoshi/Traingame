// Station tracks beyond the running lines: bays, loops and reversing platforms, traced on the real OpenStreetMap track geometry,
// and every platform with its number, place and length. Reads data-src/net_level.json (written by build_net, space_lines and
// level_lines), writes public/data/net.json.
// Usage: node tools/build_loops.mjs   (after platform_faces.mjs; then build_world.mjs and assign_platforms.mjs)
import fs from 'node:fs';
import { ROOT, src } from './lib.mjs';
import { Network, platHalf } from '../src/sim/network.js';
import { clearPlatforms } from './clear_platforms.mjs';
import { Tracer } from './trace_rails.mjs';
import { endFifthAndSixth, detour } from './reroute_lines.mjs';
import { easeCorners, evenOut } from './profile.mjs';
import { mapped, numbers, platforms, placeStops } from './platform_rows.mjs';
import { SHARED, TRACED, BENT, LONG, MAIL_ENDS, DETOUR, SNAP, FIFTH_ENDS, BAY, NOT_A_LOOP, UNMAPPED } from './station_config.mjs';

const JOIN = 700; // metres around a station in which a line laid on another rail joins its old course
const read = () => JSON.parse(fs.readFileSync(src('net_level.json')));
const FACES = JSON.parse(fs.readFileSync(src('platform_faces.json')));
const raw = read();
delete raw.loops;
delete raw.pf;
const map = new Network(read());

endFifthAndSixth(raw, map, FIFTH_ENDS);
for (const [code, { line, seed }] of Object.entries(DETOUR)) {
  const slip = detour(raw, line, new Tracer(map, map).trace(code, ['-', ...seed]));
  process.stdout.write(`${code}: ${line} goes round by the other platform, ${slip.toFixed(1)} m longer\n`);
}
for (const [code, list] of Object.entries(SNAP))
  for (const how of list) {
    const tracer = new Tracer(map, map);
    detour(raw, how.line, how.beside ? tracer.railBeside(code, how) : tracer.rail(code, how));
    const at = raw.lines[how.line].st[code];
    raw.lines[how.line] = easeCorners(raw.lines[how.line], at - JOIN, at + JOIN);
  }
raw.lines = evenOut(raw.lines);
// a platform the map leaves out: the line beside it has a platform there after all
for (const [code, list] of Object.entries(UNMAPPED))
  for (const id of list.flatMap((p) => [p.left, p.right])) {
    const l = raw.lines[id];
    if (l && !l.pf.includes(code)) l.pf = [...l.pf, code];
  }
const net = new Network(raw);
const tracer = new Tracer(map, net);

const APART = 4.35; // metres between the centres of a loop and the line beside it
/** beside its platform a loop keeps its distance from the running lines */
function giveRoom(t) {
  const key = t.code + t.no;
  const half = (MAIL_ENDS[key] ? Math.max(...MAIL_ENDS[key]) : LONG[key] ? 300 : platHalf(t.code)) + 60;
  const push = t.P.map((q, i) => {
    if (Math.abs(i * 20 - t.s) > half) return [0, 0];
    for (const l of Object.values(net.lines)) {
      if (l.id[0] !== t.sys) continue;
      const r = l.project(q[0], q[1]);
      const m = l.at(r.s, {});
      const d = Math.hypot(q[0] - m.x, q[1] - m.y);
      if (d > 2 && d < APART) return [((q[0] - m.x) / d) * (APART - d), ((q[1] - m.y) / d) * (APART - d)];
    }
    return [0, 0];
  });
  t.P = t.P.map((q, i) => {
    const near = push.slice(Math.max(0, i - 2), i + 3);
    const [dx, dy] = near.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
    return [q[0] + dx, q[1] + dy, ...q.slice(2)];
  });
}
function encode(points, ref) {
  let hint;
  return points.flatMap(([x, y]) => {
    const q = ref.project(x, y, hint);
    hint = q.s;
    return [Math.round(x * 100), Math.round(y * 100), Math.round(ref.at(q.s, {}).z * 100)];
  });
}

const loops = [
  ...Object.entries(SHARED).flatMap(([code, m]) => Object.keys(m).map((no) => tracer.shared(code, no))),
  ...Object.entries(BENT).flatMap(([code, m]) => Object.entries(m).map(([no, how]) => tracer.bent(code, no, how))),
  ...Object.entries(TRACED).flatMap(([code, list]) => list.map((t) => tracer.trace(code, t))),
]
  .filter((t) => !NOT_A_LOOP.has(t.code + t.no))
  .map((t) => ({ ...t, bay: BAY[t.code + t.no] ?? t.bay }));
loops.filter((t) => t.own).forEach(giveRoom);

const outlines = mapped(net, tracer, FACES, loops);
const { pf, guess } = numbers(net, tracer, outlines);
const { rows, kept } = platforms(net, outlines, raw.plats);
const moved = placeStops(raw, net, loops, rows, pf);
raw.pf = pf;
raw.plats = rows;
const drawn = (r) => UNMAPPED[r.code]?.some((q) => q.refs.join() === r.refs.join());
raw.others = outlines.filter((r) => !r.left && !r.right && !drawn(r)).map(({ code, sys, refs, outline }) => ({ code, sys, refs, outline })); // platforms of other railways and of long-distance trains
raw.loops = loops.map((t) => ({
  code: t.code,
  no: t.no,
  sys: t.sys === 'W' ? 'WR' : 'CR',
  own: t.own,
  on: t.on,
  bay: t.bay,
  s: t.s,
  ends: t.ends || MAIL_ENDS[t.code + t.no],
  lead: LONG[t.code + t.no] || (BENT[t.code]?.[t.no] && [0, 1e4]),
  n: t.P.length,
  pts: encode(t.P, t.ref),
}));
raw.plats = clearPlatforms(raw, (text) => process.stdout.write(`trimmed ${text}\n`));
fs.writeFileSync(process.env.DRAFT || `${ROOT}/public/data/net.json`, JSON.stringify(raw));

const say = (text) => process.stdout.write(`${text}\n`);
for (const t of loops) {
  const long = (t.P.length - 1) * 20;
  const short = Math.min(t.s, long - t.s) < platHalf(t.code) ? '  SHORT' : '';
  say(
    `${t.code.padEnd(5)}${t.no.padEnd(3)} ${String(long).padStart(5)} m  centre ${t.s}, reach ${t.ends?.join(' / ') || '-'}, ${t.bay ? 'bay' : 'through'}, joins ${t.joins.map((j) => j || '-').join(' / ')}${short}`,
  );
}
say(`platforms: ${rows.length}, not on the map: ${kept.map((r) => r.slice(0, 3).join(' ')).join(', ')}`);
say(`platforms of others: ${raw.others.map((r) => `${r.code} ${r.refs.join(';') || '?'}`).join(', ')}`);
say(`numbers worked out from track order: ${guess.length}\n${guess.join(', ')}`);
say(`stopping places moved: ${moved.join(', ')}`);
