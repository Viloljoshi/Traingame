// The small things along a railway: joints in the rails, cable troughs, cabinets, boards for speed, whistle and gradient, spare rails, and the numbers on the masts.
import { chance, sections, SURFACES } from '../../audio/railSurface.js';
import { BODY, postOffset } from '../wayside.js';
import { gradient, right, speeds, whistleBoards, yawOf } from './boards.js';
import { beside, GAUGE, placed } from './turnout.js';

const TROUGH = 3.05; // metres from the track centre to the cable trough
const STEEL = '#4d4038';

/** @returns {number[]} where the rails of a line are joined with fishplates between a and b: the places where the wheels are heard to knock */
export function jointsOf(line, a, b) {
  const out = [];
  for (const q of sections(line)) {
    const { joint } = SURFACES[q.kind];
    if (!joint || q.b <= a || q.a >= b) continue;
    for (let i = Math.ceil(q.a / joint); i * joint < q.b; i++) {
      const s = i * joint + (chance(line, i * joint) - 0.5) * 1.2;
      if (s >= a && s < b) out.push(s);
    }
  }
  return out;
}
/** two plates and their bolts on either rail; at a signal the ends are kept apart by a pale insulating piece */
function fishplates(m, line, s, insulated) {
  const p = placed(line, s);
  const yaw = yawOf(p);
  const put = (o, along, z, l, w, h, hex) => {
    const q = beside(p, o);
    m.box(q.x + p.tx * along, q.y + p.ty * along, q.z + z, l, w, h, yaw, hex, p.roll);
  };
  for (const rail of [-GAUGE, GAUGE]) {
    for (const way of [-1, 1]) {
      put(rail + way * 0.045, 0, -0.125, 0.62, 0.026, 0.085, insulated ? '#8a4a34' : STEEL);
      for (const e of [-0.17, 0.17]) put(rail + way * 0.067, e, -0.1, 0.035, 0.03, 0.035, '#2f2722');
    }
    put(rail, 0, -0.03, insulated ? 0.02 : 0.012, 0.07, 0.0315, insulated ? '#e6dfcd' : '#1c1816');
  }
}
/** the grey cabinet of a signal with its cables to the rails, where there is room for it */
function cabinet(ctx, line, s) {
  if (ctx.tunnels.inside(line, s, 8) || line.flag(s) === 1) return;
  const { o } = postOffset(ctx.index, line, s);
  const p = line.at(s, {});
  const q = right(p, o + Math.sign(o) * 0.12, -1.9);
  if (ctx.index.clearance(q.x, q.y, p.z - 4, p.z + 5.5) < BODY + 0.4) return;
  const yaw = yawOf(p);
  ctx.m.box(q.x, q.y, p.z - 0.8, 0.8, 0.42, 0.35, yaw, '#a8a294');
  ctx.m.box(q.x, q.y, p.z - 0.45, 0.72, 0.36, 1.1, yaw, '#8e9796');
  ctx.m.box(q.x, q.y, p.z + 0.65, 0.8, 0.44, 0.05, yaw, '#737b7a');
  for (const rail of [-GAUGE, GAUGE]) {
    const e = right(p, rail, 0.35);
    ctx.m.bar([q.x, q.y, p.z - 0.3], [e.x, e.y, p.z - 0.16], 0.022, '#191919');
  }
}
/** the concrete channel with the signal cables, on the outer side of the outermost track */
function trough(ctx, line, S) {
  const free = (p) =>
    line.flag(p.d) === 0 && !ctx.tunnels.inside(line, p.d, 12) && ctx.index.clearance(...Object.values(place(right(p, -TROUGH))), p.z - 4, p.z + 5.5) > TROUGH - 0.12;
  const profile = [[-TROUGH - 0.17, -0.86], [-TROUGH - 0.17, -0.52], [-TROUGH + 0.17, -0.52], [-TROUGH + 0.17, -0.86]]; // prettier-ignore
  let run = [];
  for (const p of [...S, null]) {
    if (p && free(p)) run.push({ ...p, roll: 0 });
    else {
      if (run.length > 2) ctx.m.sweep(run, profile, ['#8b867b', '#a39d90', '#8b867b']);
      run = [];
    }
  }
}
const place = ({ x, y }) => ({ x, y });
/** rails left over from the last relaying, on two old sleepers beside the track */
function spares(ctx, line, k, a, b) {
  if (chance(line, k + 0.43) > 0.3) return;
  const s = a + 60 + (b - a - 120) * chance(line, k + 0.77);
  const spots = [-9, -4.5, 0, 4.5, 9].map((e) => line.at(s + e, {}));
  const side = chance(line, k + 0.19) < 0.5 ? -1 : 1;
  const clear = (p, o) => ctx.index.clearance(...Object.values(place(right(p, o))), p.z - 4, p.z + 5.5) > Math.abs(o) - 0.1;
  if (spots.some((p, i) => line.flag(s + (i - 2) * 4.5) || ctx.tunnels.inside(line, s, 20) || !clear(p, side * 2.75) || !clear(p, side * 3.3))) return;
  for (const p of [spots[1], spots[3]]) {
    const q = right(p, side * 2.95);
    ctx.m.box(q.x, q.y, p.z - 0.76, 0.25, 1.1, 0.16, yawOf(p), '#5a4a3b');
  }
  const steel = ['#6a4332', '#5b3a2c', '#734a36'];
  for (let i = 0; i < 2 + Math.round(chance(line, k + 0.9)); i++)
    ctx.m.sweep(
      spots.map((p) => right(p, side * (2.72 + i * 0.24))),
      [[-0.07, -0.6], [-0.035, -0.44], [0.035, -0.44], [0.07, -0.6]], // prettier-ignore
      steel[i],
    );
}
/**
 * Everything beside and on a stretch of line that the motorman passes close by.
 * @param {{m: object, inside: object, plates: object, index: object, tunnels: object}} ctx where to draw, `inside` for what lies in a tunnel @param {object} line @param {number} k number of the stretch @param {number} a @param {number} b metres @param {object[]} S places along it
 */
export function lineside(ctx, line, k, a, b, S) {
  const onDeck = (s) => line.flag(s) === 1;
  const mesh = (s) => (ctx.tunnels.inside(line, s) ? ctx.inside : ctx.m);
  for (const s of jointsOf(line, a, b)) fishplates(mesh(s), line, s, false);
  for (const g of line.sig) {
    if (g.s < a || g.s >= b) continue;
    fishplates(mesh(g.s), line, g.s + 1, true);
    if (!onDeck(g.s)) cabinet(ctx, line, g.s);
  }
  if (line.loop) return;
  speeds(ctx, line, a, b);
  whistleBoards(ctx, line, a, b);
  gradient(ctx, line, a + 170);
  trough(ctx, line, S);
  spares(ctx, line, k, a, b);
}
/** the number of a mast, kilometre and place in it, on a small plate that both ways can read @param {object} ctx @param {object} p place of the line, @param {number} o metres to the mast @param {number} s */
export function mastNumber(ctx, p, o, s) {
  const text = `${Math.floor(s / 1000)}/${Math.round((s % 1000) / 50) + 1}`;
  for (const way of [1, -1]) {
    const q = { ...right(p, o, -0.15 * way), z: p.z + 1.75, tx: p.tx * way, ty: p.ty * way };
    ctx.m.box(q.x, q.y, q.z - 0.13, 0.015, text.length * 0.1 + 0.06, 0.26, yawOf(p), '#1d4f8c');
    ctx.plates.write(q, text, 0.2, '#ffffff');
  }
}
