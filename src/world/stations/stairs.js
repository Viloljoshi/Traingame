// Stairs, escalators and lifts between the bridges and the platforms or the street.
import { mix, plate, shade, steps } from './paint.js';
import { uv } from './signs.js';

const LANDING = 1.3;
/** how far down a stair has come, 0 to 1, after `t` of its length: two flights with a landing */
function fall(t, len) {
  const flat = LANDING / len;
  const run = (1 - flat) / 2;
  if (t < run) return (t / run) * 0.5;
  if (t < run + flat) return 0.5;
  return 0.5 + ((t - run - flat) / run) * 0.5;
}
/** a stair as a set of cross-sections: `at(t, o, z)` gives the point at t of its length, o across from its middle, z above the steps */
function shape(s, isl) {
  if (s.g) {
    const [x0, y0, x1, y1] = s.g;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const [tx, ty] = [(x1 - x0) / len, (y1 - y0) / len];
    const drop = s.z - s.y;
    return {
      len,
      drop,
      foot: s.y,
      yaw: () => Math.atan2(ty, tx),
      at: (t, o, z) => [x0 + tx * len * t + ty * o, y0 + ty * len * t - tx * o, s.z - drop * fall(t, len) + z],
      flat: (t, o, z) => [x0 + tx * len * t + ty * o, y0 + ty * len * t - tx * o, z],
    };
  }
  const len = Math.abs(s.lo - s.hi);
  const foot = isl.row(s.lo).z;
  const drop = s.z - foot;
  const place = (t, o) => {
    const r = isl.row(s.hi + (s.lo - s.hi) * t);
    return [r.x + r.rx * (s.o + o), r.y + r.ry * (s.o + o)];
  };
  const way = s.lo > s.hi ? 0 : Math.PI;
  return {
    len,
    drop,
    foot,
    yaw: (t) => isl.yaw(s.hi + (s.lo - s.hi) * t) + way,
    at: (t, o, z) => [...place(t, o), s.z - drop * fall(t, len) + z],
    flat: (t, o, z) => [...place(t, o), z],
  };
}
/** one stair; `s` as in public/data/station_looks.json */
export function* stair(k, s, isl, style) {
  const q = shape(s, isl);
  const half = s.w / 2;
  const lit = 0.55;
  k.light(lit);
  // an escalator takes the inner half of a wide stair
  const split = s.e ? [-half, half - 1.35] : [-half, half];
  const n = Math.round(q.drop / 0.158);
  const T = steps(0, 1, Math.round(q.len / 0.3));
  for (let i = 0; i + 1 < T.length; i++) {
    const [a, b] = [T[i], T[i + 1]];
    const [p, r] = [q.at(a, split[0], 0), q.at(a, split[1], 0)];
    const [u, v] = [q.at(b, split[0], 0), q.at(b, split[1], 0)];
    const z = p[2];
    k.small.quad([p[0], p[1], z], [u[0], u[1], z], [v[0], v[1], z], [r[0], r[1], z], i % 2 ? '#9b958a' : '#a39d91');
    if (z - u[2] > 0.02) {
      k.small.quad([u[0], u[1], z], [u[0], u[1], u[2]], [v[0], v[1], u[2]], [v[0], v[1], z], '#7d776c');
      k.small.quad(
        [u[0], u[1], z + 0.004],
        [v[0], v[1], z + 0.004],
        [r[0] * 0.2 + v[0] * 0.8, r[1] * 0.2 + v[1] * 0.8, z + 0.004],
        [p[0] * 0.2 + u[0] * 0.8, p[1] * 0.2 + u[1] * 0.8, z + 0.004],
        '#d8b334',
      );
    }
  }
  yield;
  sides(k, s, q, style, half, n);
  if (s.e) escalator(k, q, half - 1.3, half - 0.1);
  if (s.r) cover(k, s, q, style, half);
  foot(k, s, q, style, half);
}
/** parapets of painted sheet or lattice, stringers underneath, handrails */
function sides(k, s, q, style, half) {
  const m = Math.max(6, Math.round(q.len / 1.3));
  const T = steps(0, 1, m);
  const panel = style.panel || [shade(s.c, 0.95)];
  for (const side of [-1, 1])
    for (let i = 0; i < m; i++) {
      const [a, b, o] = [T[i], T[i + 1], side * (half + 0.03)];
      const hex = panel[(i >> 1) % panel.length];
      k.sheet.lit = 0.5;
      k.sheet.quad(q.at(a, o, -0.05), q.at(b, o, -0.05), q.at(b, o, 1.12), q.at(a, o, 1.12), hex, [
        [(a * q.len) / 4, 0],
        [(b * q.len) / 4, 0],
        [(b * q.len) / 4, 0.29],
        [(a * q.len) / 4, 0.29],
      ]);
      k.frame.bar(q.at(a, o, -0.2), q.at(b, o, -0.2), 0.34, style.col, 0.1);
      k.frame.bar(q.at(a, o, 1.14), q.at(b, o, 1.14), 0.07, style.col);
      k.small.bar(q.at(a, side * (half - 0.09), 0.92), q.at(b, side * (half - 0.09), 0.92), 0.045, '#b9bdbd');
    }
  for (let i = 0; i < m; i++) k.frame.quad(q.at(T[i], -half, -0.22), q.at(T[i + 1], -half, -0.22), q.at(T[i + 1], half, -0.22), q.at(T[i], half, -0.22), '#8b8477');
}
function cover(k, s, q, style, half) {
  const m = Math.max(4, Math.round(q.len / 2.6));
  const T = steps(0, 1, m);
  const [e, rise] = [half + 0.35, 0.45];
  const stripes = style.stripe;
  for (let i = 0; i <= m; i++) {
    for (const o of [-half, half]) k.frame.bar(q.at(T[i], o, 1.1), q.at(T[i], o, 2.7), 0.08, style.col);
    k.frame.bar(q.at(T[i], -e, 2.68), q.at(T[i], 0, 2.68 + rise), 0.07, style.col);
    k.frame.bar(q.at(T[i], e, 2.68), q.at(T[i], 0, 2.68 + rise), 0.07, style.col);
    if (i === m) break;
    const hex = stripes ? stripes[i % 2] : shade(s.c, i % 3 ? 1 : 0.93);
    const [u, v] = [(T[i] * q.len) / 4, (T[i + 1] * q.len) / 4];
    for (const side of [-1, 1])
      k.sheet.quad(q.at(T[i], side * e, 2.72), q.at(T[i + 1], side * e, 2.72), q.at(T[i + 1], 0, 2.72 + rise), q.at(T[i], 0, 2.72 + rise), hex, [
        [u, 0],
        [v, 0],
        [v, e / 4],
        [u, e / 4],
      ]);
    if (i % 2 === 0) k.glow.bar(q.at((T[i] + T[i + 1]) / 2 - 0.03, 0, 2.6), q.at((T[i] + T[i + 1]) / 2 + 0.03, 0, 2.6), 0.06, '#f3f8ff');
  }
}
function escalator(k, q, o0, o1) {
  const m = Math.max(6, Math.round(q.len / 1.2));
  const T = steps(0, 1, m);
  for (let i = 0; i < m; i++) {
    const [a, b] = [T[i], T[i + 1]];
    k.small.quad(q.at(a, o0 + 0.12, 0.05), q.at(b, o0 + 0.12, 0.05), q.at(b, o1 - 0.12, 0.05), q.at(a, o1 - 0.12, 0.05), i % 2 ? '#2f3234' : '#3b3f41');
    for (const o of [o0, o1]) {
      k.small.bar(q.at(a, o, 0.35), q.at(b, o, 0.35), 0.6, '#aeb4b6', 0.1);
      k.small.bar(q.at(a, o, 1), q.at(b, o, 1), 0.07, '#17191a', 0.09);
      k.sign.quad(q.at(a, o, 0.62), q.at(b, o, 0.62), q.at(b, o, 0.98), q.at(a, o, 0.98), '#c9d8da', uv('glass'));
    }
  }
}
/** brickwork under the low part, a trestle under the landing, warning strips where people step off */
function foot(k, s, q, style, half) {
  const T = [1, 0.9, 0.8, 0.7];
  for (let i = 0; i + 1 < T.length; i++)
    for (const o of [-half + 0.02, half - 0.02])
      k.frame.quad(q.flat(T[i], o, q.foot - 0.1), q.flat(T[i + 1], o, q.foot - 0.1), q.at(T[i + 1], o, -0.2), q.at(T[i], o, -0.2), mix(style.wall, '#a58f78', 0.3));
  const face = [q.flat(0.7, -half, q.foot), q.flat(0.7, half, q.foot), q.at(0.7, half, -0.2), q.at(0.7, -half, -0.2)];
  k.frame.quad(...face, shade(style.wall, 0.85));
  const yaw = q.yaw(0.7);
  const m = q.flat(0.695, 0, q.foot);
  if (q.drop > 5) plate(k.sign, [m[0] - Math.cos(yaw) * 0.03, m[1] - Math.sin(yaw) * 0.03, m[2]], yaw + Math.PI, 0.95, 2, uv('door'));
  for (const t of [0.12, 0.5])
    for (const o of [-half + 0.1, half - 0.1]) {
      const base = q.flat(t, o, q.foot - 0.05);
      k.frame.box(...base, 0.24, 0.24, q.at(t, o, -0.3)[2] - base[2], q.yaw(t), style.col, '');
    }
  k.frame.bar(q.at(0.5, -half, -0.45), q.at(0.5, half, -0.45), 0.26, style.col, 0.16);
  const [a, b] = [1 + 0.35 / q.len, 1 + 0.65 / q.len];
  if (s.g) return;
  k.small.quad(q.flat(a, -half, q.foot + 0.004), q.flat(b, -half, q.foot + 0.004), q.flat(b, half, q.foot + 0.004), q.flat(a, half, q.foot + 0.004), '#dcae1f');
}
/** lift tower of steel and glass from the platform to the bridge */
export function lift(k, l, isl, style) {
  const r = isl.row(l.d);
  const yaw = Math.atan2(r.ty, r.tx);
  const p = isl.at(l.d, l.o);
  const h = l.z + 3.1 - r.z;
  const [w, d] = [2.2, 2.3];
  const c = (a, o) => [p[0] + Math.cos(yaw) * a + Math.sin(yaw) * o, p[1] + Math.sin(yaw) * a - Math.cos(yaw) * o, p[2]];
  k.light(0.6);
  for (const a of [-1, 1]) for (const o of [-1, 1]) k.frame.box(...c((a * d) / 2, (o * w) / 2), 0.16, 0.16, h, yaw, '#b9c0c4', '');
  const floors = Math.round(h / 1.5);
  for (let i = 0; i <= floors; i++) {
    const z = p[2] + (h * i) / floors;
    k.frame.box(p[0], p[1], z - 0.05, d, w, 0.1, yaw, i === floors ? '#7f8a90' : '#b9c0c4');
    if (i === floors) break;
    for (const [e, y] of [
      [yaw, d / 2],
      [yaw + Math.PI, d / 2],
      [yaw + Math.PI / 2, w / 2],
      [yaw - Math.PI / 2, w / 2],
    ])
      plate(k.sign, [p[0] + Math.cos(e) * y, p[1] + Math.sin(e) * y, z + 0.05], e, 2, h / floors - 0.1, uv(i === 0 && e === yaw ? 'door' : 'glass'), '#d5e4e6');
  }
  plate(k.sign, [p[0] + Math.cos(yaw) * (d / 2 + 0.04), p[1] + Math.sin(yaw) * (d / 2 + 0.04), p[2] + 2.3], yaw, 0.6, 0.6, uv('wheel'));
  k.frame.box(p[0], p[1], p[2] + h, d + 0.3, w + 0.3, 0.14, yaw, style.col);
}
