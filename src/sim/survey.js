// Before the first train runs: lay every crossing any service uses, and put the signals where they protect them.
import { hubsOf, platformsFor } from './hubs.js';
import { Path, platEnds } from './network.js';

const SHORT = 16; // metres a signal stands before the rails it protects
const TAIL = 275; // a waiting twelve-coach train reaches this far back from its signal
const TOGETHER = 110; // signals closer than this on one line are made into one

/** the station where the rails of a trip end: for an express the edge of the map; a train that changes direction on its way is two trips, and the first ends there */
export const endOf = (t) => (t.k === 'X' ? t.l.at(-1)[1] : t.at || t.to);
/** every different route in the timetable, once */
export function routes(net, trips, sys) {
  const seen = new Map();
  for (const t of trips) {
    if (t.sys !== sys) continue;
    const end = endOf(t);
    // and those by way of the other platforms a train may be given on the day
    const other = hubsOf(sys).flatMap((hub) => platformsFor(hub, t, net.order[sys]));
    for (const legs of [t.l, ...other.map((q) => q.legs)]) seen.set(JSON.stringify([legs, end]), { legs, end });
  }
  return [...seen.values()];
}
/** a signal may not stand where a stopped train would lie across somebody else's crossing: it goes back to before the points */
function protect(line, stretches) {
  let changed = false;
  const platformAt = (at) =>
    Object.entries(line.st).some(([c, s]) => {
      const [back, front] = platEnds(c, line);
      return line.pf.has(c) && at < s + front && at > s - back - 40;
    });
  for (const f of stretches.sort((a, b) => b.lo - a.lo)) {
    const at = f.lo - SHORT;
    if (platformAt(at) || at < 10) continue;
    for (const g of line.sig) {
      if (g.s <= at + 1 || g.s >= f.hi + TAIL || (g.s > f.hi + 6 && (g.kind === 'S' || platformAt(g.s)))) continue;
      g.s = at;
      changed = true;
    }
  }
  if (!changed) return;
  line.sig.sort((a, b) => a.s - b.s);
  line.sig = line.sig.filter((g, i, all) => !i || g.s - all[i - 1].s > TOGETHER || g.kind === 'S');
  line.sig.forEach((g, i) => (g.i = i));
  line.occ = new Uint8Array(line.sig.length + 1);
  line.hold = new Uint8Array(line.sig.length + 1);
}
/**
 * Lays the crossings of a railway once; later calls do nothing. Signals of a running line stay where they are when its platform is lent to the other direction (`lent`):
 * the home signal keeps trains out, and the starter at the end of the platform is still needed.
 */
export function survey(net, trips, sys) {
  net.surveyed ||= new Set();
  if (net.surveyed.has(sys)) return;
  net.surveyed.add(sys);
  for (const r of routes(net, trips, sys)) new Path(net, r.legs, [r.legs[0][1]], r.end, r.legs[0][1]);
  const byLine = new Map();
  for (const j of net.jns.values())
    for (const f of j.foul) if (!f.whole && !f.lent && f.line.sys === sys && !f.line.loop) byLine.set(f.line, [...(byLine.get(f.line) || []), f]);
  for (const [line, stretches] of byLine) protect(line, stretches);
  for (const j of net.jns.values()) for (const f of j.foul) if (!f.whole) f.blk = f.line.block(f.lo - 1);
}
