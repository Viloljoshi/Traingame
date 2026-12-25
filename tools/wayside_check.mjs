// Looks at every mast, signal and board on both lines, and at neighbouring tracks that lie at different heights.
import { net as makeNet, trips } from '../tests/helpers.js';
import { Path } from '../src/sim/network.js';
import { TrackIndex } from '../src/world/trackIndex.js';
import { alongside } from '../src/world/alongside.js';
import { portal, postOffset } from '../src/world/wayside.js';
const N = makeNet();
let t0 = performance.now();
const seen = new Set();
for (const t of trips) {
  const k = JSON.stringify([t.l, t.to]);
  if (!seen.has(k)) {
    seen.add(k);
    new Path(N, t.l, [t.l[0][1]], t.k === 'X' ? t.l.at(-1)[1] : t.to, t.l[0][1]);
  }
}
console.log('paths', seen.size, 'turnouts', N.jns.size, (performance.now() - t0) | 0, 'ms');
t0 = performance.now();
const all = Object.values(N.lines),
  ix = new TrackIndex(all, [...N.jns.values()]);
console.log('index', (performance.now() - t0) | 0, 'ms');
const at = (l, s) => {
  let b = '',
    d = 1e9;
  for (const [c, x] of l.stations)
    if (Math.abs(x - s) < d) {
      d = Math.abs(x - s);
      b = c;
    }
  return `${l.id} ${s | 0} near ${b}`;
};
let old = 0,
  none = 0,
  bad = [],
  steps = new Map();
for (const l of all) {
  const sys = all.filter((x) => x.sys === l.sys);
  for (let s = 50; s < l.len; s += 50) {
    if (l.flag(s) === 2) continue;
    const p = l.at(s, {});
    const al = alongside(sys, l, s, 48);
    let i0 = al.findIndex((q) => q.line === l),
      i1 = i0;
    while (i0 > 0 && al[i0].off - al[i0 - 1].off < 17) i0--;
    while (i1 < al.length - 1 && al[i1 + 1].off - al[i1].off < 17) i1++;
    const g = al.slice(i0, i1 + 1);
    if (!g.some((q) => q.line.id < l.id)) {
      for (const o of [g[0].off - 2.75, g.at(-1).off + 2.75]) {
        const c = ix.clearance(p.x + p.ty * o, p.y - p.tx * o, p.z - 4, p.z + 5.5);
        if (c < 2) {
          old++;
          if (/MBQ|DIVA|MUMB/.test(at(l, s))) console.log('  in the way today:', at(l, s), c.toFixed(2));
        }
      }
      if (!portal(sys, ix, l, s)) none++;
    }
    for (const q of al)
      if (q.line !== l && Math.abs(q.off) < 8 && Math.abs(q.z - p.z) > 0.5 && !l.flag(s) && !q.line.flag(q.s)) {
        const k = l.id + '/' + q.line.id;
        const r = steps.get(k) || [0, 0];
        steps.set(k, [r[0] + 1, Math.max(r[1], Math.abs(q.z - p.z))]);
      }
  }
  for (const g of l.sig) {
    const b = postOffset(ix, l, g.s);
    if (b.d < 2.02) bad.push(`${at(l, g.s)} ${g.kind} ${b.d.toFixed(2)}${l.flag(g.s) === 2 ? ' tunnel' : ''}`);
  }
}
console.log('mast feet on a track today', old, '| no room for a portal', none, '| signals without room', bad.length, bad.slice(0, 12));
console.log('neighbours at different heights', [...steps].map(([k, v]) => `${k}:${v[0]}x${v[1].toFixed(1)}`).join(' '));
