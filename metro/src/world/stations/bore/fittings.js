// Furniture and signs of a hall below ground.
import { TOP } from '../plan.js';
import { bench, bins, clock, display, hanging, lift, panel } from '../furniture.js';
import { LOW, ceilingOf } from './ceilings.js';

/** @param {import('../kit.js').Kits} k, @param {object} p plan, @param {object} art */
export function* fittings(k, p, art) {
  const c = ceilingOf(p);
  const n = Math.floor((p.L - 2) / p.pitch);
  const busy = (d, r) => p.flights.some((f) => d > Math.min(f.d, f.to) - r && d < Math.max(f.d, f.to) + r);
  const top = (d) => c.height(d, 0);
  lift(k, 0, 0, TOP, top(0) + 0.3, art, { w: 2.3 });
  for (let i = -n; i < n; i++) {
    const mid = (i + 0.5) * p.pitch;
    for (const s of [-1, 1]) {
      const cell = s > 0 ? 'up' : 'down';
      if (i % 2) display(k, mid + p.bay / 2, s * 4.75, LOW - 0.78, art, cell, LOW);
      else hanging(k, mid + p.bay / 2, s * 4.75, LOW - 0.5, 2.1, 0.3, s > 0 ? art.platUp : art.platDown, s > 0 ? art.platUp : art.platDown, LOW, 1.7);
    }
    if (busy(mid, 3) || Math.abs(mid) < 3) continue;
    const kind = ((i % 4) + 4) % 4;
    if (kind % 2 === 0) {
      bench(k, mid - 1.3, 0.34, TOP, 1, 1, '#aeb6ba');
      bench(k, mid - 1.3, -0.34, TOP, -1, 1, '#aeb6ba');
      bins(k, mid + 1.2, 0, TOP);
    } else {
      panel(k, mid, 0, TOP, 1.7, 1.27, art.plan, art.plan);
      panel(k, mid + 2.6, 0, TOP, 2.2, 1.1, art.ads[(i + 8) % 8], art.ads[(i + 11) % 8], 1.5);
    }
    if (kind === 0) hanging(k, mid, 0, LOW - 0.35, 3.2, 0.8, art.name, art.name, top(mid), 1.4);
    if (kind === 1) hanging(k, mid, 0, LOW - 0.2, 4.6, 0.53, art.change, art.change, top(mid), 1.7);
    if (kind === 2) clock(k, mid + 2.2, 0, LOW - 0.3, art, top(mid));
    yield;
  }
  for (const e of [-1, 1]) for (const s of [-1, 1]) fireBoxAtEnd(k, p, e, s, art);
}
/** the hose cabinets stand against the end walls, which face along the line */
function fireBoxAtEnd(k, p, e, s, art) {
  const d = e * (p.L - 0.14);
  k.small.look({ lit: 1, rough: 0.4, grime: 0 }).box(d, s * 3.4, TOP + 0.35, 0.24, 0.8, 1.1, '#c1261f');
  k.sign.look({ lit: 1, rough: 0.5, grime: 0 }).banner(d - e * 0.125, s * 3.4, TOP + 0.7, 0.56, 0.56, -e, art.icon.fire);
  bins(k, e * (p.L - 0.6), s * 2.3, TOP);
}
