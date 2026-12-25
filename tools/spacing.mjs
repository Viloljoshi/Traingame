// Lists every stretch where two running lines are closer together than two trains need.
import { net as makeNet } from '../tests/helpers.js';
const net = makeNet();
const L = Object.values(net.lines);
const NEED = +(process.argv[2] || 3.9);
for (let i = 0; i < L.length; i++)
  for (let j = i + 1; j < L.length; j++) {
    const [a, b] = [L[i], L[j]];
    let run = null;
    let hint;
    for (let s = 0; s < a.len; s += 10) {
      const p = a.at(s, {});
      const q = b.project(p.x, p.y, hint);
      hint = q.d < 100 ? q.s : undefined;
      const e = b.at(q.s, {});
      const side = Math.abs((e.x - p.x) * p.ty - (e.y - p.y) * p.tx);
      const along = Math.abs((e.x - p.x) * p.tx + (e.y - p.y) * p.ty);
      if (side < NEED && along < 12 && Math.abs(e.z - p.z) < 4) {
        run ||= { a: s, m: 99 };
        run.b = s;
        run.m = Math.min(run.m, side);
      } else if (run && s - run.b > 60) {
        out(a, b, run);
        run = null;
      }
    }
    if (run) out(a, b, run);
  }
function out(a, b, r) {
  const n = a.stations.reduce((x, y) => (Math.abs(y[1] - r.a) < Math.abs(x[1] - r.a) ? y : x));
  console.log(`${a.id} ${b.id} ${a.dir === b.dir ? 'same' : 'OPP '} ${r.a}-${r.b} min ${r.m.toFixed(2)} len ${r.b - r.a} near ${n[0]} ${(r.a - n[1]).toFixed(0)}`);
}
