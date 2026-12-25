// Platform roofs: butterfly, cantilever, gable and slab, bay by bay, with frames, purlins, gutters, tube lights and fans.
import { chance, mix, plate, shade } from './paint.js';
import { column } from './columns.js';
import { own } from './signs.js';

const BAY = 5.6;
const LAMP = '#f3f8ff';
const TILE = 4; // metres of sheet in one repeat of its picture

/** heights across a roof above the platform: [offset, height] from one eave to the other, and where its posts stand */
function section(kind, o0, o1, back) {
  const w = o1 - o0;
  const c = (o0 + o1) / 2;
  if (kind === 'slab') {
    return {
      line: [
        [o0, 4.05],
        [o1, 4.05],
      ],
      posts: w > 6.5 ? [o0 + w * 0.24, o1 - w * 0.24] : [c],
    };
  }
  if (kind === 'gable') {
    const top = 3.6 + Math.min(1.55, w * 0.16);
    return {
      line: [
        [o0, 3.6],
        [c, top],
        [o1, 3.6],
      ],
      posts: w > 7.5 ? [o0 + w * 0.22, o1 - w * 0.22] : [c],
    };
  }
  if (kind === 'cantilever') {
    // the posts stand on the side away from the track
    const near = back > 0 ? o1 - Math.min(1.1, w * 0.22) : o0 + Math.min(1.1, w * 0.22);
    return {
      line:
        back > 0
          ? [
              [o0, 4.3],
              [near, 3.62],
              [o1, 3.85],
            ]
          : [
              [o0, 3.85],
              [near, 3.62],
              [o1, 4.3],
            ],
      posts: [near],
    };
  }
  const rise = Math.min(0.85, w * 0.09);
  const posts = w > 10.5 ? [c - w * 0.17, c + w * 0.17] : [c];
  return {
    line: [
      [o0, 3.55 + rise],
      [c, 3.55],
      [o1, 3.55 + rise],
    ],
    posts,
  };
}
const heightAt = (line, o) => {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    if (o <= b[0] || i + 2 === line.length) return a[1] + ((b[1] - a[1]) * (o - a[0])) / (b[0] - a[0]);
  }
  return line[0][1];
};
const sheetHex = (roof, style, n) => {
  if (roof.s) return roof.s[n % roof.s.length];
  if (style.stripe && roof.r) return style.stripe[n % 2];
  const v = chance(roof.i, roof.a, n);
  const hex = v > 0.9 ? mix(roof.c, '#ffffff', 0.3) : v < 0.1 ? mix(roof.c, '#7a4a34', 0.3) : roof.c;
  return shade(hex, 0.94 + v * 0.1);
};

/** one roof of a platform */
export function* roof(k, isl, r, style) {
  const n = Math.max(1, Math.round((r.b - r.a) / BAY));
  const back = isl.edges[0] ? 1 : -1;
  const cuts = [];
  for (let j = 0; j <= n; j++) {
    const d = r.a + ((r.b - r.a) * j) / n;
    const q = isl.row(d);
    const [o0, o1] = r.o ? [Math.min(r.o[0], q.w - 1.5), Math.min(r.o[1], q.w)] : [isl.edges[0] ? 0.12 : 0, q.w - (isl.edges[1] ? 0.12 : 0)];
    const s = section(r.k, o0, o1, back);
    cuts.push({ d, q, yaw: Math.atan2(q.ty, q.tx), ...s, at: (o, z) => [q.x + q.rx * o, q.y + q.ry * o, q.z + z] });
  }
  for (let j = 0; j < cuts.length; j++) {
    const c = cuts[j];
    k.light(0.42);
    rib(k, c, r, style);
    for (const o of c.posts) {
      if (!isl.take(c.d - 0.35, c.d + 0.35, o - 0.35, o + 0.35) && isl.busy.some((b) => c.d > b[0] && c.d < b[1] && o > b[2] && o < b[3] && b[1] - b[0] > 1)) continue;
      column(k, c.at(o, 0), heightAt(c.line, o), c.yaw, r.k === 'slab' ? { ...style, post: 'conc', col: '#cfc9ba' } : style, {
        seat: c.posts.length < 3 && j % 3 === 1 && c.q.w > 6,
      });
    }
    if (j + 1 < cuts.length) bay(k, isl, c, cuts[j + 1], r, style, j);
    if (j % 6 === 5) yield;
  }
  for (const c of [cuts[0], cuts.at(-1)]) end(k, c, r, style, c === cuts[0]);
}
/** the steel across the platform that carries the sheets */
function rib(k, c, r, style) {
  if (r.k === 'slab') {
    k.frame.bar(c.at(c.line[0][0] + 0.2, 3.85), c.at(c.line[1][0] - 0.2, 3.85), 0.42, '#c5bfb0', 0.3);
    return;
  }
  const hex = style.col;
  for (let i = 0; i + 1 < c.line.length; i++) k.frame.bar(c.at(c.line[i][0], c.line[i][1] - 0.13), c.at(c.line[i + 1][0], c.line[i + 1][1] - 0.13), 0.14, hex, 0.08);
  if (r.k === 'gable') k.frame.bar(c.at(c.line[0][0] + 0.2, 3.45), c.at(c.line[2][0] - 0.2, 3.45), 0.1, hex);
  // knees from the post to the wings
  for (const o of c.posts)
    for (const s of [-1, 1]) {
      const reach = o + s * Math.min(1.5, Math.abs((s < 0 ? c.line[0][0] : c.line.at(-1)[0]) - o) * 0.7);
      k.frame.bar(c.at(o, heightAt(c.line, o) - 0.95), c.at(reach, heightAt(c.line, reach) - 0.18), 0.09, hex, 0.07);
    }
}
function bay(k, isl, a, b, r, style, j) {
  const hex = sheetHex(r, style, j);
  k.light(0.34);
  if (r.k === 'slab') {
    const [o0, o1] = [a.line[0][0], a.line[1][0]];
    const [p0, p1] = [b.line[0][0], b.line[1][0]];
    k.frame.quad(a.at(o0, 4.05), b.at(p0, 4.05), b.at(p1, 4.05), a.at(o1, 4.05), '#d5d0c2');
    k.frame.quad(a.at(o0, 4.33), b.at(p0, 4.33), b.at(p1, 4.33), a.at(o1, 4.33), hex);
    for (const [o, p] of [
      [o0, p0],
      [o1, p1],
    ])
      k.frame.quad(a.at(o, 3.95), b.at(p, 3.95), b.at(p, 4.42), a.at(o, 4.42), '#cdc7b8');
  } else {
    let run = 0;
    for (let i = 0; i + 1 < a.line.length; i++) {
      const [p, q, s, t] = [a.line[i], a.line[i + 1], b.line[i], b.line[i + 1]];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [u0, u1, v0, v1] = [a.d / TILE, b.d / TILE, run / TILE, (run + len) / TILE];
      run += len;
      k.sheet.quad(a.at(...p), b.at(...s), b.at(...t), a.at(...q), hex, [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ]);
      const m = Math.max(1, Math.round(len / 1.15));
      for (let e = 0; e <= m; e++) {
        const [o, z] = [p[0] + ((q[0] - p[0]) * e) / m, p[1] + ((q[1] - p[1]) * e) / m - 0.05];
        const [o2, z2] = [s[0] + ((t[0] - s[0]) * e) / m, s[1] + ((t[1] - s[1]) * e) / m - 0.05];
        purlin(k, a, b, o, z, o2, z2, style.col);
      }
    }
    // gutter along the valley, fascia along the eaves
    for (const e of [0, a.line.length - 1]) {
      const [p, q] = [a.line[e], b.line[e]];
      k.frame.quad(a.at(p[0], p[1] - 0.2), b.at(q[0], q[1] - 0.2), b.at(q[0], q[1] + 0.03), a.at(p[0], p[1] + 0.03), style.col);
    }
    if (r.k !== 'gable') {
      const [p, q] = [a.line[1], b.line[1]];
      k.frame.bar(a.at(p[0], p[1] - 0.12), b.at(q[0], q[1] - 0.12), 0.16, shade(style.col, 0.8), 0.3);
    }
  }
  if (r.p) solar(k, a, b);
  lamps(k, isl, a, b, r, j);
}
/** rows of solar panels lying on the sheets */
function solar(k, a, b) {
  const [p, q] = [a.line[0], a.line[1]];
  for (const [f, g] of [
    [0.12, 0.48],
    [0.54, 0.9],
  ]) {
    const at = (c, t) => c.at(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + 0.12);
    k.small.quad(at(a, f), at(b, f), at(b, g), at(a, g), '#1c2a4a');
  }
}
function purlin(k, a, b, o, z, o2, z2, hex) {
  const h = 0.07;
  k.small.quad(a.at(o - 0.03, z - h), b.at(o2 - 0.03, z2 - h), b.at(o2 + 0.03, z2 - h), a.at(o + 0.03, z - h), hex);
  k.small.quad(a.at(o, z - h), b.at(o2, z2 - h), b.at(o2, z2), a.at(o, z), hex);
}
/** tube lights along both sides and slow ceiling fans over the middle */
function lamps(k, isl, a, b, r, j) {
  const mid = (a.d + b.d) / 2;
  const q = isl.row(mid);
  const yaw = Math.atan2(q.ty, q.tx);
  const [o0, o1] = [a.line[0][0], a.line.at(-1)[0]];
  const w = o1 - o0;
  const at = (o, z) => [q.x + q.rx * o, q.y + q.ry * o, q.z + z];
  const line =
    r.k === 'slab'
      ? [
          [o0, 3.95],
          [o1, 3.95],
        ]
      : a.line;
  for (const f of w > 4.2 ? [0.27, 0.73] : [0.42]) {
    const o = o0 + w * f;
    const z = heightAt(line, o) - 0.42;
    k.glow.box(...at(o, z), 1.22, 0.06, 0.05, yaw, LAMP);
    k.small.box(...at(o, z + 0.05), 1.3, 0.12, 0.05, yaw, '#d9d9d3');
    for (const s of [-0.5, 0.5])
      k.small.bar(
        [...at(o, z + 0.1)].map((v, i) => v + (i === 0 ? q.tx * s : i === 1 ? q.ty * s : 0)),
        [...at(o, z + 0.42)].map((v, i) => v + (i === 0 ? q.tx * s : i === 1 ? q.ty * s : 0)),
        0.02,
        '#8d8d88',
      );
  }
  if (j % 2 || w < 3.4) return;
  const o = o0 + w * (j % 4 ? 0.36 : 0.64);
  const top = heightAt(line, o);
  const p = at(o, 2.95);
  k.small.bar(at(o, top - 0.1), p, 0.03, '#d9d5c8');
  k.small.tube(p[0], p[1], p[2] - 0.08, 0.12, 0.16, '#cfcabb', 6);
  for (let i = 0; i < 3; i++) {
    const e = i * 2.094 + j;
    const [c, s] = [Math.cos(e), Math.sin(e)];
    const f = (l, m, z) => [p[0] + c * l - s * m, p[1] + s * l + c * m, p[2] + z];
    k.small.quad(f(0.1, -0.06, 0), f(0.66, -0.08, 0.02), f(0.66, 0.08, -0.02), f(0.1, 0.06, 0), '#e6e2d6');
  }
}
/** closing sheet at the end of a roof, with the station's name on it where that is the custom */
function end(k, c, r, style, first) {
  if (r.k === 'slab') return;
  k.light(0.3);
  const out = first ? -0.05 : 0.05;
  const [tx, ty] = [c.q.tx * out, c.q.ty * out];
  const at = (o, z) => {
    const p = c.at(o, z);
    return [p[0] + tx, p[1] + ty, p[2]];
  };
  const [lo, hi] = [c.line[0][0], c.line.at(-1)[0]];
  const colours = style.ends || [shade(r.c, 0.92)];
  const m = Math.max(4, Math.round((hi - lo) / 0.8));
  const drop = 0.62;
  for (let i = 0; i < m; i++) {
    const [o, p] = [lo + ((hi - lo) * i) / m, lo + ((hi - lo) * (i + 1)) / m];
    const low = (v) => (r.k === 'gable' ? 3.5 : heightAt(c.line, v) - drop);
    k.sheet.quad(at(o, low(o)), at(p, low(p)), at(p, heightAt(c.line, p)), at(o, heightAt(c.line, o)), colours[i % colours.length], [
      [o / 4, 0],
      [p / 4, 0],
      [p / 4, 0.2],
      [o / 4, 0.2],
    ]);
  }
  if (hi - lo < 4 || !style.ends) return;
  const mid = (lo + hi) / 2;
  const p = at(mid, r.k === 'gable' ? 3.62 : heightAt(c.line, mid) - 0.56);
  plate(k.name, [p[0] + tx, p[1] + ty, p[2]], c.yaw + (first ? Math.PI : 0), Math.min(4.4, (hi - lo) * 0.7), Math.min(0.42, (hi - lo) * 0.07), own.strip);
}
