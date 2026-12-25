// What stands and hangs on a platform: name boards, indicators, coach marks, benches, stalls, taps, bins, lamps.
import { board, chance, mix, plate, shade } from './paint.js';
import { ADVERTS, STALLS, own, panelUv, uv } from './signs.js';

const STEEL = '#55595a';
const COACH = 21; // metres of one coach
/** offsets across the platform where things may stand clear of the edge */
const lanes = (isl, d) => {
  const w = isl.row(d).w;
  const l = isl.edges[0] ? 1.25 : 0.35;
  const r = w - (isl.edges[1] ? 1.25 : 0.35);
  return { w, l, r, mid: (l + r) / 2 };
};
/** the nearest free place for something `len` long and `wide` across, walking away from d */
function place(isl, d, len, wide, at = 'mid', far = 26) {
  for (let e = 0; e <= far; e += 1.7)
    for (const s of e ? [1, -1] : [1]) {
      const q = d + s * e;
      if (q - len / 2 < isl.from + 1 || q + len / 2 > isl.to - 1) continue;
      const { l, r, mid } = lanes(isl, q);
      if (r - l < wide) continue;
      const o = at === 'mid' ? mid : at === 'back' ? (isl.edges[1] ? (isl.edges[0] ? mid : l + wide / 2) : r - wide / 2) : at;
      if (isl.take(q - len / 2, q + len / 2, o - wide / 2, o + wide / 2)) return { d: q, o, p: isl.at(q, o), yaw: isl.yaw(q) };
    }
  return null;
}
const off = (p, yaw, a, o, z = 0) => [p[0] + Math.cos(yaw) * a + Math.sin(yaw) * o, p[1] + Math.sin(yaw) * a - Math.cos(yaw) * o, p[2] + z];

/** everything on one platform; `sides` are its edges with the lines that stop there, `panels` hands out rows on the sheet of indicators */
export function* furnish(k, isl, style, sides, panels) {
  k.light(0.5);
  nameBoards(k, isl, style);
  numbers(k, isl);
  yield;
  indicators(k, isl, sides, panels);
  if (sides.length) marks(k, isl);
  yield;
  stalls(k, isl, style);
  yield;
  seats(k, isl, style);
  yield;
  smallThings(k, isl, style);
  yield;
  lampPosts(k, isl, style);
}
/** the big yellow boards: across the platform at both ends, along it in between */
function nameBoards(k, isl, style) {
  const diamond = style.board === 'diamond';
  const [w, h, art] = diamond ? [1.9, 1.9, own.diamond] : [2.7, 1.35, own.board];
  const put = (d, across, size) => {
    const q = place(isl, d, across ? 0.4 : w * size, across ? Math.min(w * size, isl.wide - 2.4) : 0.4, 'mid', 20);
    if (!q) return;
    const yaw = q.yaw + (across ? 0 : Math.PI / 2);
    const fit = across ? Math.min(size, (lanes(isl, q.d).w - 1) / w) : size;
    if (fit < 0.45) return;
    const low = 1.35;
    for (const s of [-1, 1]) k.frame.box(...off(q.p, yaw, 0, s * w * fit * 0.4), 0.09, 0.09, low + h * fit, yaw, '#6d3a32');
    board(k.name, [q.p[0], q.p[1], q.p[2] + low], yaw, w * fit, h * fit, art, 0.12);
    k.frame.box(q.p[0], q.p[1], q.p[2] + low + h * fit, 0.16, w * fit + 0.08, 0.06, yaw, '#1d1a14');
  };
  const len = isl.to - isl.from;
  if (isl.wide > 2.6) for (const d of [isl.from + 6, isl.to - 6]) put(d, true, 1.25);
  for (const f of len > 150 ? [0.2, 0.4, 0.6, 0.8] : [0.35, 0.65]) put(isl.from + len * f, false, 1);
  // small name plates hang under the roof
  for (const [a, b] of isl.cover)
    for (let d = a + 9; d < b - 4; d += 33) {
      const { mid, w: wide } = lanes(isl, d);
      if (wide < 3) continue;
      const p = isl.at(d, mid, 2.5);
      board(k.name, p, isl.yaw(d) + Math.PI / 2, 3.4, 0.5, own.strip, 0.08);
      for (const s of [-1.4, 1.4]) k.small.bar(off(p, isl.yaw(d), s, 0, 0.5), off(p, isl.yaw(d), s, 0, 1), 0.03, STEEL);
    }
}
/** the platform's number at each edge, and the small signs beside it */
function numbers(k, isl) {
  const hung = ['gap', 'exit', 'ladies', 'cross', 'first', 'water', 'smoke', 'toilet'];
  let i = 0;
  for (const [a, b] of isl.cover)
    for (let d = a + 4; d < b - 2; d += 24, i++) {
      const yaw = isl.yaw(d);
      const w = isl.row(d).w;
      isl.edges.forEach((e, side) => {
        const n = isl.nums[isl.edges[0] && isl.edges[1] ? side : 0];
        if (!e || !n) return;
        const p = isl.at(d, side ? w - 1.15 : 1.15, 2.42);
        board(k.sign, p, yaw, 0.62, 0.62, uv(`n${n}`), 0.06);
        k.small.bar(off(p, yaw, 0, 0, 0.6), off(p, yaw, 0, 0, 1.15), 0.03, STEEL);
        if (i % 2 === 0) board(k.sign, off(p, yaw, 7, 0, 0.1), yaw, 1.1, 0.55, uv(hung[(i / 2 + side * 3) % 8]), 0.05);
      });
    }
  // on posts where there is no roof
  if (isl.cover.length || !isl.nums[0]) return;
  const q = place(isl, (isl.from + isl.to) / 2 + 8, 0.4, 0.4);
  if (!q) return;
  k.frame.box(...q.p, 0.08, 0.08, 2.9, q.yaw, STEEL);
  board(k.sign, off(q.p, q.yaw, 0, 0, 2.2), q.yaw, 0.62, 0.62, uv(`n${isl.nums[0]}`), 0.1);
}
/** double-sided train indicators, two or three along each edge */
function indicators(k, isl, sides, panels) {
  for (const side of sides) {
    const art = panels(side);
    const len = isl.to - isl.from;
    for (const f of len > 220 ? [0.24, 0.5, 0.76] : [0.32, 0.68]) {
      const d = isl.from + len * f;
      const yaw = isl.yaw(d);
      const w = isl.row(d).w;
      const o = side.far ? w - 1.15 : 1.15;
      const p = isl.at(d, o, 2.35);
      k.frame.box(...p, 0.22, 1.78, 0.56, yaw, '#17181a');
      board(k.panel, [p[0], p[1], p[2] + 0.04], yaw, 1.7, 0.48, art, 0.24);
      const top = isl.roofed(d) ? 3.7 : 2.95;
      for (const s of [-0.7, 0.7]) k.frame.bar(off(p, yaw, 0, s, 0.5), off(p, yaw, 0, s, top - 2.35), 0.05, STEEL);
      if (!isl.roofed(d)) {
        const back = isl.at(d, side.far ? w - 2.2 : 2.2);
        k.frame.box(...back, 0.14, 0.14, 3, yaw, STEEL);
        k.frame.bar(off(back, yaw, 0, 0, 2.95), [p[0], p[1], p[2] + 0.62], 0.1, STEEL);
      }
    }
  }
}
export { panelUv };
/** where 12- and 15-car trains stop, and which coach comes to stand where */
function marks(k, isl) {
  isl.edges.forEach((e, side) => {
    if (!e) return;
    const o = (d) => (side ? isl.row(d).w - 0.78 : 0.78);
    for (const [name, reach] of [
      ['car12', 128],
      ['car15', 159.5],
    ])
      for (const way of [1, -1]) {
        const d = way * reach;
        if (d < isl.from + 0.5 || d > isl.to - 0.5) continue;
        const p = isl.at(d, o(d));
        const yaw = isl.yaw(d);
        k.frame.box(...p, 0.07, 0.07, 2.65, yaw, '#e2b51c');
        board(k.sign, off(p, yaw, 0, 0, 1.95), yaw, 0.66, 0.66, uv(name), 0.09);
      }
    for (let i = 0; i < 15; i++) {
      const d = (i - 7) * COACH;
      if (d < isl.from + 2 || d > isl.to - 2) continue;
      const p = isl.at(d, o(d) + (side ? -0.32 : 0.32), isl.roofed(d) ? 2.75 : 2.3);
      const yaw = isl.yaw(d);
      board(k.sign, p, yaw, 0.42, 0.42, uv(`c${i + 1}`), 0.04);
      if (isl.roofed(d)) k.small.bar(off(p, yaw, 0, 0, 0.42), off(p, yaw, 0, 0, 0.95), 0.025, STEEL);
      else k.small.box(p[0], p[1], p[2] - 2.3, 0.05, 0.05, 2.3, yaw, STEEL);
    }
  });
}
/** tea stall, bookstall, juice stall: each its own colours, never the same row twice */
function stalls(k, isl, style) {
  if (isl.wide < 3.9 || isl.to - isl.from < 80) return;
  const n = Math.min(4, Math.round((isl.to - isl.from) / 85) + (isl.wide > 7 ? 1 : 0));
  const huts = [style.hut, mix(style.hut, '#b5382a', 0.45), mix(style.hut, '#2c6a4f', 0.5), mix(style.hut, '#28527a', 0.45)];
  for (let i = 0; i < n; i++) {
    const pick = Math.floor(chance(isl.i, 'stall', i, isl.rows[0].x) * 4);
    const wide = Math.min(2.3, isl.wide - (isl.two ? 2.9 : 1.9));
    const len = 3 + chance(isl.i, i) * 1.8;
    const q = wide > 1.2 && place(isl, isl.from + (isl.to - isl.from) * ((i + 0.55) / n) + chance(i, isl.i) * 14 - 7, len + 0.5, wide, 'back');
    if (q) stall(k, q, len, wide, huts[(i + isl.i) % 4], pick);
  }
}
function stall(k, { p, yaw }, len, wide, hex, pick) {
  const art = uv(STALLS[pick]);
  k.light(0.75);
  k.frame.box(...p, len, wide, 0.95, yaw, hex);
  k.frame.box(p[0], p[1], p[2] + 2.05, len, wide, 0.5, yaw, shade(hex, 0.85));
  for (const a of [-1, 1]) k.frame.box(...off(p, yaw, a * (len / 2 - 0.1), 0, 0.95), 0.2, wide, 1.1, yaw, hex, '');
  k.frame.box(...off(p, yaw, 0, 0, 0.95), len - 0.4, 0.1, 1.1, yaw, shade(hex, 0.7), '');
  for (const s of [-1, 1]) {
    const face = yaw - (s * Math.PI) / 2;
    k.sign.lit = 1;
    plate(k.sign, off(p, yaw, 0, s * (wide / 2 + 0.02), 0.96), face, len - 0.4, 1.58, art);
    k.small.box(...off(p, yaw, 0, s * (wide / 2 + 0.14), 0.9), len - 0.1, 0.3, 0.06, yaw, '#cfcac0');
    k.sheet.quad(
      off(p, yaw, -len / 2, s * (wide / 2), 2.62),
      off(p, yaw, len / 2, s * (wide / 2), 2.62),
      off(p, yaw, len / 2, s * (wide / 2 + 0.5), 2.42),
      off(p, yaw, -len / 2, s * (wide / 2 + 0.5), 2.42),
      shade(hex, 1.1),
    );
  }
  k.sheet.quad(
    off(p, yaw, -len / 2, -wide / 2, 2.62),
    off(p, yaw, len / 2, -wide / 2, 2.62),
    off(p, yaw, len / 2, wide / 2, 2.62),
    off(p, yaw, -len / 2, wide / 2, 2.62),
    shade(hex, 1.05),
  );
  k.glow.box(...off(p, yaw, 0, 0, 2), len * 0.6, 0.08, 0.05, yaw, '#fff0cc');
  // crates and a stool beside it
  k.small.box(...off(p, yaw, len / 2 + 0.3, 0.1), 0.4, 0.5, 0.35 + pick * 0.15, yaw, ['#b5382a', '#2f6fa8', '#d8a21e', '#5d8f4a'][pick]);
  k.light(0.5);
}
function seats(k, isl, style) {
  const granite = chance(isl.i, isl.rows[0].y) > 0.5;
  let i = 0;
  for (let d = isl.from + 11; d < isl.to - 8; d += 12.5, i++) {
    const q = place(isl, d, 2.1, isl.two ? 0.95 : 0.6, 'back', 4);
    if (!q) continue;
    const hex = granite ? '#6b6763' : i % 3 ? '#a9b0b2' : shade(style.col, 1.15);
    const both = isl.two && isl.wide > 4;
    for (const s of both ? [-1, 1] : [isl.edges[0] ? -1 : 1]) {
      const mid = both ? s * 0.25 : 0;
      k.small.box(...off(q.p, q.yaw, 0, mid, 0.42), 1.9, 0.42, 0.06, q.yaw, hex);
      if (!granite) k.small.box(...off(q.p, q.yaw, 0, both ? s * 0.03 : -s * 0.2, 0.5), 1.9, 0.05, 0.42, q.yaw, hex);
    }
    for (const a of [-0.75, 0.75]) k.small.box(...off(q.p, q.yaw, a, 0), 0.12, both ? 0.8 : 0.38, 0.42, q.yaw, granite ? '#8c867c' : '#4b4f50', '');
  }
}
const BINS = ['#2f7d4a', '#2c5f9e'];
function smallThings(k, isl, style) {
  const len = isl.to - isl.from;
  let i = 0;
  // green and blue bins in pairs
  for (let d = isl.from + 24; d < isl.to - 10; d += 46, i++) {
    const q = place(isl, d, 1.2, 0.5, 'back', 8);
    if (!q) continue;
    BINS.forEach((hex, j) => {
      const p = off(q.p, q.yaw, j * 0.56 - 0.28, 0);
      k.small.tube(p[0], p[1], p[2] + 0.18, 0.2, 0.62, hex, 8, 0.23);
      k.small.box(...off(p, q.yaw, 0, 0, 0.8), 0.3, 0.3, 0.05, q.yaw, shade(hex, 0.7));
    });
    k.small.bar(off(q.p, q.yaw, -0.56, 0, 0.9), off(q.p, q.yaw, 0.56, 0, 0.9), 0.04, STEEL);
  }
  // drinking water: tiled block with taps, near the middle and near one end
  for (const f of len > 180 ? [0.3, 0.72] : [0.6]) {
    const q = place(isl, isl.from + len * f, 2.5, Math.min(1, isl.wide - 2.7) > 0.6 ? 0.9 : 0.6, 'back');
    if (!q) continue;
    k.frame.box(...q.p, 2.3, 0.75, 0.82, q.yaw, '#c9d6d8');
    k.frame.box(...off(q.p, q.yaw, 0, 0, 0.82), 2.3, 0.16, 0.75, q.yaw, '#dfe6e4');
    for (const s of [-1, 1]) {
      plate(k.sign, off(q.p, q.yaw, 0, s * 0.1, 1.05), q.yaw - (s * Math.PI) / 2, 1, 0.5, uv('water'));
      for (const a of [-0.8, -0.3, 0.3, 0.8]) k.small.box(...off(q.p, q.yaw, a, s * 0.16, 0.98), 0.05, 0.16, 0.05, q.yaw, '#c9a24a');
    }
  }
  // posters on two legs, timetable cases, ticket machines
  for (let d = isl.from + 34, j = 0; d < isl.to - 20; d += 41, j++) {
    if (isl.wide < 3.2) break;
    const q = place(isl, d, 2, 0.35, 'back', 10);
    if (!q) continue;
    if (j % 4 === 2) {
      for (const a of [-0.45, 0.45]) {
        const p = off(q.p, q.yaw, a, 0);
        k.frame.box(...p, 0.62, 0.42, 1.55, q.yaw, '#d9dcd8');
        for (const s of [-1, 1]) plate(k.sign, off(p, q.yaw, 0, s * 0.23, 0.75), q.yaw - (s * Math.PI) / 2, 0.56, 0.62, uv('atvm'));
      }
      continue;
    }
    for (const a of [-0.85, 0.85]) k.small.box(...off(q.p, q.yaw, a, 0), 0.07, 0.07, 2, q.yaw, style.col);
    const art = j % 4 === 1 ? 'map' : ADVERTS[(j * 3 + isl.i) % 8];
    board(k.sign, off(q.p, q.yaw, 0, 0, 0.95), q.yaw + Math.PI / 2, art === 'map' ? 1 : 1.75, art === 'map' ? 1 : 0.95, uv(art), 0.06);
  }
  hangings(k, isl);
}
/** clocks, loudspeakers and cameras under the roofs */
function hangings(k, isl) {
  let i = 0;
  for (const [a, b] of isl.cover)
    for (let d = a + 7; d < b - 3; d += 19, i++) {
      const { mid, w } = lanes(isl, d);
      const yaw = isl.yaw(d);
      const o = w > 5 ? mid + (i % 2 ? 1 : -1) : mid;
      const p = isl.at(d, o, 2.85);
      if (i % 5 === 2) {
        board(k.sign, off(p, yaw, 0, 0, -0.2), yaw, 0.6, 0.6, uv('clock'), 0.14);
        k.small.bar(off(p, yaw, 0, 0, 0.4), off(p, yaw, 0, 0, 0.8), 0.04, STEEL);
      } else if (i % 2) {
        for (const s of [-1, 1]) k.small.box(...off(p, yaw, s * 0.16, 0, 0.35), 0.3, 0.2, 0.22, yaw, '#d8d5cb');
      } else {
        k.small.box(...off(p, yaw, 0, 0, 0.4), 0.34, 0.13, 0.13, yaw, '#e6e4dd');
        k.small.bar(off(p, yaw, 0, 0, 0.5), off(p, yaw, 0, 0, 0.85), 0.04, STEEL);
      }
    }
}
/** lamps on posts where the platform lies open */
function lampPosts(k, isl, style) {
  for (let d = isl.from + 8, i = 0; d < isl.to - 4; d += 22, i++) {
    if (isl.roofed(d)) continue;
    const q = place(isl, d, 0.4, 0.4, 'back', 6);
    if (!q) continue;
    k.frame.tube(...q.p, 0.085, 5.6, '#a6adae', 7, 0.05);
    k.small.box(...q.p, 0.34, 0.34, 0.5, q.yaw, style.base);
    for (const s of isl.two ? [-1, 1] : [isl.edges[0] ? -1 : 1]) {
      k.small.bar(off(q.p, q.yaw, 0, 0, 5.5), off(q.p, q.yaw, 0, s * 1.2, 5.75), 0.06, '#a6adae');
      k.glow.box(...off(q.p, q.yaw, 0, s * 1.3, 5.68), 0.26, 0.6, 0.06, q.yaw, '#fff3d6');
    }
  }
}
