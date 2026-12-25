// Lists stretches steeper than a Mumbai main line can be. usage: node tools/grades.mjs [percent]
import { net as makeNet } from '../tests/helpers.js';
const max = +(process.argv[2] || 1.35) / 100;
for (const l of Object.values(makeNet().lines)) {
  let from = null,
    hi = 0,
    lo = 1e9,
    top = -1e9;
  const out = [];
  for (let s = 60; s <= l.len - 60; s += 20) {
    const g = Math.abs(l.at(s + 60, {}).z - l.at(s - 60, {}).z) / 120;
    if (g > max) {
      from ??= s;
      hi = Math.max(hi, g);
      const z = l.at(s, {}).z;
      lo = Math.min(lo, z);
      top = Math.max(top, z);
    } else if (from !== null) {
      let b = '',
        d = 1e9;
      for (const [c, x] of l.stations)
        if (Math.abs(x - from) < d) {
          d = Math.abs(x - from);
          b = c;
        }
      out.push(`${from}-${s} ${b} ${(hi * 100).toFixed(1)}% z${lo.toFixed(0)}-${top.toFixed(0)}`);
      from = null;
      hi = 0;
      lo = 1e9;
      top = -1e9;
    }
  }
  console.log(l.id, out.length, out.slice(0, 14).join(' | '));
}
