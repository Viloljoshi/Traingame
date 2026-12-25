// Moves neighbouring tracks apart where the traced map has them closer than two trains need, or on the same rails.
// The order of the tracks is taken from the nearest place where they are clearly apart. Run after build_net.mjs, before build_loops.mjs.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Network } from '../src/sim/network.js';

const FILE = fileURLToPath(new URL('../public/data/net.json', import.meta.url));
const APART = 4.3; // metres between track centres; the Indian broad gauge minimum is 4.265
const CLEAR = 3.4; // far enough apart to trust which one is on the left
const REACH = 4; // samples (20 m each) over which a shift is eased in and out
const ROUNDS = 60;

const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
/** from 340 m beyond Karjat the Khopoli branch really is one track for both directions */
const single = (line, s) => /^C_[DU]F$/.test(line.id) && Math.abs(line.st.KHPI - s) < Math.abs(line.st.KHPI - line.st.KJT) - 340;

/** signed distance of line b to the right of line a at each of a's points; NaN where b is not alongside */
function offsets(a, b) {
  const out = new Float64Array(a.n).fill(NaN);
  let hint;
  for (let i = 0; i < a.n; i++) {
    const s = i * 20;
    const p = a.at(s, {});
    const q = b.project(p.x, p.y, hint);
    hint = q.d < 60 ? q.s : undefined;
    if (q.d > 40 || single(a, s)) continue;
    const e = b.at(q.s, {});
    const [dx, dy] = [e.x - p.x, e.y - p.y];
    if (Math.abs(dx * p.tx + dy * p.ty) > 12 || Math.abs(e.z - p.z) > 4) continue;
    out[i] = dx * p.ty - dy * p.tx;
  }
  return out;
}
/** which side b belongs on at each point: +1 right, -1 left */
function sides(off) {
  const n = off.length;
  const side = new Int8Array(n);
  const reach = new Int32Array(n).fill(1e9);
  for (const [from, to, step] of [
    [0, n, 1],
    [n - 1, -1, -1],
  ]) {
    let last = 0;
    let gone = 1e9;
    for (let i = from; i !== to; i += step) {
      if (Math.abs(off[i]) > CLEAR) [last, gone] = [Math.sign(off[i]), 0];
      else gone++;
      if (last && gone < reach[i]) [side[i], reach[i]] = [last, gone];
    }
  }
  return side;
}
const ease = (d) => {
  const wide = d.map((_, i) => Math.max(...d.slice(Math.max(0, i - REACH), i + REACH + 1)));
  let v = wide;
  for (let k = 0; k < 2; k++)
    v = v.map((_, i) => {
      const w = v.slice(Math.max(0, i - REACH / 2), i + REACH / 2 + 1);
      return w.reduce((a, b) => a + b, 0) / w.length;
    });
  return v;
};
/** one round: how far each point of each line must move to its right */
function round(net, sidesOf) {
  const lines = Object.values(net.lines);
  let worst = 0;
  const moves = lines.map((a) => {
    const sum = new Array(a.n).fill(0);
    for (const b of lines) {
      if (a === b || a.sys !== b.sys) continue;
      const off = offsets(a, b);
      const key = a.id + b.id;
      sidesOf[key] ||= sides(off);
      const need = Array.from(off, (o, i) => (Number.isNaN(o) || !sidesOf[key][i] ? 0 : Math.max(0, APART - o * sidesOf[key][i])));
      const most = Math.max(...need);
      if (most < 0.02) continue;
      worst = Math.max(worst, most);
      const soft = ease(need);
      for (let i = 0; i < a.n; i++) sum[i] -= soft[i] * 0.5 * sidesOf[key][i];
    }
    return sum;
  });
  lines.forEach((l, k) => {
    const pts = raw.lines[l.id].pts;
    moves[k].forEach((m, i) => {
      if (!m) return;
      pts[i * 3] += Math.round(l.ty[i] * m * 100);
      pts[i * 3 + 1] -= Math.round(l.tx[i] * m * 100);
    });
  });
  return worst;
}
const sidesOf = {};
for (let k = 0; k < ROUNDS; k++) {
  const worst = round(new Network(raw), sidesOf);
  if (k % 5 === 0) process.stdout.write(`round ${k}: closest pair still ${worst.toFixed(2)} m short\n`);
  if (worst < 0.05) break;
}
fs.writeFileSync(FILE, JSON.stringify(raw));
