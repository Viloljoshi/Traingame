// Moves the Harbour tracks apart where the map draws them closer than two trains need. Tracks that cross each other are left alone there.
import { Line } from '../../src/sim/network.js';

const APART = 4.3; // metres between track centres
const CLEAR = 3.4; // far enough apart to say which one is on the left
const REACH = 4; // points over which a shift is eased in and out
const ROUNDS = 40;
const LEVEL = 3; // metres of height between them: one passes over the other
const CROSS = 7; // points before and after a crossing that stay as they are

/** how far line b lies to the right of line a at each of a's points; NaN where it is not alongside */
function offsets(a, b) {
  let hint;
  return Array.from({ length: a.n }, (_, i) => {
    const p = a.at(i * 20, {});
    const q = b.project(p.x, p.y, hint);
    hint = q.d < 60 ? q.s : undefined;
    if (q.d > 40 || q.s <= 1 || q.s >= b.len - 1) return NaN;
    const e = b.at(q.s, {});
    if (Math.abs(e.z - p.z) > LEVEL) return NaN;
    return (e.x - p.x) * p.ty - (e.y - p.y) * p.tx;
  });
}
/** which side the other line is on at each point: +1 right, -1 left, 0 where it changes sides or is on the same rails */
function sides(off) {
  const known = off.map((o) => (Math.abs(o) > CLEAR ? Math.sign(o) : 0));
  const next = (i, step) => {
    for (let k = i; k >= 0 && k < off.length && !Number.isNaN(off[k]); k += step) if (known[k]) return [known[k], Math.abs(k - i)];
    return [0, Infinity];
  };
  return off.map((o, i) => {
    if (Number.isNaN(o)) return 0;
    const [[a, m], [b, n]] = [next(i, -1), next(i, 1)];
    if (a && b && a !== b) return 0;
    for (let k = Math.max(0, i - CROSS); k <= Math.min(off.length - 1, i + CROSS); k++) if (known[k] && (a || b) && known[k] !== (m < n ? a : b)) return 0;
    return a || b;
  });
}
function ease(need) {
  let v = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - REACH), i + REACH + 1)));
  for (let k = 0; k < 2; k++)
    v = v.map((_, i) => {
      const w = v.slice(Math.max(0, i - 2), i + 3);
      return w.reduce((a, b) => a + b, 0) / w.length;
    });
  return v;
}
/**
 * @param {object} data the new lines, changed in place @param {object} level the finished network they lie beside; its tracks do not move
 * @param {(text: string) => void} say
 */
export function keepApart(data, level, say) {
  const old = Object.values(level.lines).filter((l) => !l.loop);
  const side = {};
  let worst = 0;
  for (let k = 0; k < ROUNDS; k++) {
    worst = 0;
    const lines = Object.entries(data).map(([id, d]) => new Line(id, d));
    const moves = lines.map((a) => {
      const sum = new Array(a.n).fill(0);
      for (const b of [...lines, ...old]) {
        if (a === b) continue;
        const off = offsets(a, b);
        const s = (side[a.id + b.id] ||= sides(off));
        const need = off.map((o, i) => (Number.isNaN(o) || !s[i] ? 0 : Math.max(0, APART - o * s[i])));
        const most = Math.max(...need);
        if (most < 0.02) continue;
        worst = Math.max(worst, most);
        const share = b.sys === a.sys ? 0.5 : 1;
        ease(need).forEach((v, i) => (sum[i] -= v * share * s[i]));
      }
      return sum;
    });
    lines.forEach((l, q) =>
      moves[q].forEach((m, i) => {
        data[l.id].pts[i * 3] += Math.round(l.ty[i] * m * 100);
        data[l.id].pts[i * 3 + 1] -= Math.round(l.tx[i] * m * 100);
      }),
    );
    if (worst < 0.05) break;
  }
  say(`closest pair of tracks still ${worst.toFixed(2)} m short of ${APART} m`);
}
