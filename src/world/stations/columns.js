// Posts that carry roofs: rolled steel, riveted lattice, pipes, old rails and concrete, each with its painted foot.
import { shade } from './paint.js';

const plus = (p, a, o, yaw, z = 0) => [p[0] + Math.cos(yaw) * a + Math.sin(yaw) * o, p[1] + Math.sin(yaw) * a - Math.cos(yaw) * o, p[2] + z];
const KINDS = {
  H(k, p, h, yaw, hex) {
    for (const s of [-1, 1]) k.frame.box(...plus(p, s * 0.11, 0, yaw), 0.025, 0.2, h, yaw, hex, '');
    k.frame.box(...p, 0.2, 0.022, h, yaw, shade(hex, 0.8), '');
  },
  rail(k, p, h, yaw, hex) {
    k.frame.box(...p, 0.14, 0.07, h, yaw, hex, '');
    k.frame.box(...p, 0.03, 0.17, h, yaw, shade(hex, 0.8), '');
    k.small.box(...plus(p, 0, 0, yaw, h - 0.7), 0.34, 0.3, 0.12, yaw, shade(hex, 1.15));
  },
  pipe(k, p, h, yaw, hex) {
    k.frame.tube(...p, 0.13, h, hex, 8);
    k.small.tube(...plus(p, 0, 0, yaw, h - 0.3), 0.13, 0.3, shade(hex, 1.1), 8, 0.28);
  },
  conc(k, p, h, yaw, hex) {
    k.frame.box(...p, 0.42, 0.42, h, yaw, hex, '');
    k.small.box(...plus(p, 0, 0, yaw, h - 0.35), 0.62, 0.62, 0.35, yaw, shade(hex, 0.92));
  },
  lattice(k, p, h, yaw, hex) {
    const r = 0.14;
    for (const [a, o] of [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ])
      k.frame.box(...plus(p, a, o, yaw), 0.055, 0.055, h, yaw, hex, '');
    const n = Math.max(3, Math.round(h / 0.42));
    for (let i = 0; i < n; i++) {
      const [z0, z1] = [(i / n) * h, ((i + 1) / n) * h];
      const f = i % 2 ? 1 : -1;
      for (const s of [-r, r]) {
        k.small.quad(plus(p, -r * f, s, yaw, z0), plus(p, -r * f, s, yaw, z0 + 0.05), plus(p, r * f, s, yaw, z1 + 0.05), plus(p, r * f, s, yaw, z1), hex);
        k.small.quad(plus(p, s, -r * f, yaw, z0), plus(p, s, -r * f, yaw, z0 + 0.05), plus(p, s, r * f, yaw, z1 + 0.05), plus(p, s, r * f, yaw, z1), hex);
      }
    }
  },
};
/** a post of a platform roof at p, h high; the foot is painted the station's way, now and then with a seat round it */
export function column(k, p, h, yaw, style, { seat = false } = {}) {
  (KINDS[style.post] || KINDS.H)(k, p, h, yaw, style.col);
  k.frame.box(...p, 0.46, 0.46, 0.75, yaw, style.base);
  k.small.box(...plus(p, 0, 0, yaw, 0.75), 0.4, 0.4, 0.1, yaw, '#e9e4d6');
  if (!seat) return;
  for (const [a, o, l, w] of [
    [0, 0.52, 1.5, 0.46],
    [0, -0.52, 1.5, 0.46],
    [0.52, 0, 0.46, 0.6],
    [-0.52, 0, 0.46, 0.6],
  ]) {
    k.small.box(...plus(p, a, o, yaw, 0.4), l, w, 0.07, yaw, '#8a4a3a');
  }
  k.small.box(...p, 1.1, 1.1, 0.4, yaw, shade(style.base, 1.15));
}
