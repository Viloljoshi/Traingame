// Lettering and signs on the cab fronts: unit number, emblem, builder, car shed, marker plates, dots, and the wear round them.
import { KIND, pen, vec } from './shape.js';
import { WINDOWS, mirrored } from '../frontShape.js';
import { dirt, ink, number, sign } from './marks.js';

/** patch of the nose from (y0, z0) to (y1, z1); as seen from ahead y grows to the right */
const patch =
  (N, y0, y1, z0, z1, lift = 0) =>
  (u, v) => {
    const q = N.at(y0 + (y1 - y0) * u, z0 + (z1 - z0) * v);
    return lift ? { p: vec.add(q.p, q.n, lift), n: q.n } : q;
  };
const centred = (N, y, z, w, h, lift) => patch(N, y - w / 2, y + w / 2, z - h / 2, z + h / 2, lift);

/** four red dots on the black band, and the two enamel plates hooked over its lower edge */
function dots(ctx, N, z, dy, dz) {
  ctx.S.use(pen('#c01c18', 0.35));
  for (const a of [-dy, dy])
    for (const b of [-dz, dz]) {
      const q = N.at(a, z + b);
      ctx.S.lathe(
        vec.add(q.p, q.n, -0.032),
        q.n,
        [
          [0.0, 0.037],
          [0.012, 0.034],
          [0.014, 0],
        ],
        12,
      );
    }
}
function plates(ctx, N, list) {
  const { S, M } = ctx;
  for (const [name, y, z, w] of list) {
    const c = N.at(y, z);
    const p = (u, v) => [c.p[0] + 0.03 + (0.5 - v) * 0.02, y + (u - 0.5) * w, z + (v - 0.5) * w];
    S.use(pen('#8e8c86', 0.5, 0.3));
    const back = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)];
    S.poly(back.map((q) => [q[0] - 0.006, q[1], q[2]]).reverse());
    S.poly(back.map((q) => [q[0] - 0.002, q[1], q[2]]));
    M.lay((u, v) => ({ p: p(u, v), n: [1, 0, 0] }), name, sign);
  }
}
/** grime round the windscreens, and the dirty water that runs down from them and from the brow */
function grime({ M, kind, fine }, N) {
  if (fine < 2) return;
  const [, , z0, z1, , splay = 0] = WINDOWS[kind].main;
  for (const s of [1, -1]) {
    const [y0, y1] = mirrored(WINDOWS[kind].main, s);
    const [wide, high] = [(y1 - y0) / 6, (z1 - z0) / 9.3]; // the clear part of the picture is the window
    const round = (u, v) => N.at(y0 - wide / 2 + (y1 - y0 + wide) * u + s * splay * (1 - v), z0 - high + (z1 - z0 + 2 * high) * v);
    M.lay(round, 'soot', dirt, { nu: 12, nv: 9, lift: 0.006 });
    const run = (a, b, top, bottom, part) => M.lay(patch(N, s > 0 ? a : -b, s > 0 ? b : -a, bottom, top), 'drips', dirt, { nu: 8, nv: 4, lift: 0.005, part });
    run(kind === 'dome' ? 0.66 : 0.24, 1.5, z0 - 0.03, z0 - 0.42, s > 0 ? [0, 0.8] : [1, 0.2]);
    run(0.1, 1.45, 3.62, z1 + 0.02, s > 0 ? [0.9, 0.1] : [0.05, 0.85]);
  }
}
const SHED = { siemens: { CR: 'shedKurla', WR: 'shedBct' }, retro: { CR: 'shedKalwa', WR: 'shedVirar' } };

const DRAW = {
  sie(ctx, N) {
    const { M, sys } = ctx;
    number(M, centred(N, 0, 2.87, 0.41, 0.145), ink('#1a1a1c'), { nv: 2, set: 'figures' });
    M.lay(centred(N, 0, 2.53, 0.33, 0.28), 'emblem', ink('#d42f1c'), { nv: 2, nu: 2 });
    M.lay(centred(N, 0.05, 1.415, 0.5, 0.12), SHED.siemens[sys] || 'shedKurla', ink('#a3201c'), { nu: 4 });
    dots(ctx, N, 1.78, 0.17, 0.115);
    plates(ctx, N, [
      ['dots', -0.62, 1.76, 0.29],
      ['cross', 0.66, 1.77, 0.27],
    ]);
  },
  icf(ctx, N) {
    const { M, sys, st, id } = ctx;
    if (st.border) {
      M.lay(centred(N, 0, 2.2, 0.5, 0.25), 'ICF', ink('#2a62c4'), { nu: 3, nv: 2 });
      number(M, centred(N, 0, 2.86, 0.34, 0.14), ink('#1c2a52'), { nv: 2, set: 'figures' });
      return;
    }
    const wr = sys === 'WR';
    const z = wr ? 2.86 : 2.62;
    number(M, centred(N, 0, z, 0.42, 0.15), ink('#29261f'), { nv: 2, set: 'figures' });
    M.lay(centred(N, 0, wr ? 2.24 : 2.88, 0.36, 0.26), 'emblem', ink(wr ? '#d62a1a' : '#c8371f'), { nu: 2, nv: 2 });
    if (!wr) M.lay(centred(N, 0, 2.27, id === 'medha' ? 0.44 : 0.37, id === 'medha' ? 0.1 : 0.165), id === 'medha' ? 'MEDHA' : 'ICF', ink('#d2601c'), { nu: 3, nv: 2 });
    for (const s of [-1, 1]) number(M, centred(N, s * 1.28, 1.365, 0.27, 0.075), ink('#c99a3a'), { letter: 'C', nv: 1 });
    dots(ctx, N, 1.79, 0.18, 0.115);
    plates(ctx, N, [
      ['dots', -0.66, 1.6, 0.26],
      ['cross', 0.66, 1.6, 0.27],
    ]);
  },
  dome(ctx, N) {
    const { M, id } = ctx;
    number(M, centred(N, 0, 2.9, 0.62, 0.2), ink('#7a1f17'), { digits: id === 'retro' ? 3 : 4, nv: 2 });
    ctx.S.use(pen('#c5281d', 0.45, 0, KIND.paint));
    for (const z of [3.12, 3.045]) {
      const line = Array.from({ length: 9 }, (_, i) => [-0.32 + i * 0.08, z - 0.035 / (1 + Math.exp(-(i - 4) * 1.6))]);
      for (let i = 0; i < 8; i++) {
        const q = [
          [line[i], -0.017],
          [line[i + 1], -0.017],
          [line[i + 1], 0.017],
          [line[i], 0.017],
        ].map(([[y, h], o]) => N.at(y, h + o));
        ctx.S.smooth(
          q.map((c) => vec.add(c.p, c.n, 0.004)),
          q.map((c) => c.n),
        );
      }
    }
    const gold = ink('#d3a93d');
    M.lay(centred(N, -0.4, 1.3, 0.36, 0.13), id === 'retro' ? 'shedKalwa' : 'shedSanpadaA', gold, { nu: 2 });
    if (id !== 'retro') M.lay(centred(N, 0.4, 1.3, 0.36, 0.13), 'shedSanpadaB', gold, { nu: 2 });
    M.lay(centred(N, -1.27, 1.45, 0.62, 0.23), 'reserved', gold, { nu: 5 });
    M.lay(centred(N, 1.18, 1.72, 0.5, 0.18), 'twelve', gold, { nu: 4 });
    plates(ctx, N, [['cross', 1.2, 1.44, 0.27]]);
  },
  ac(ctx, N) {
    const { M } = ctx;
    number(M, centred(N, 0, 1.6, 0.44, 0.16), ink('#9c1522'), {});
    M.lay(centred(N, 0, 1.15, 1.5, 0.11), ctx.sys === 'WR' ? 'nameWR' : 'nameCR', ink('#f4f2ee'), { nu: 6 });
  },
  wap(ctx, N) {
    number(ctx.M, centred(N, 0, 1.69, 0.72, 0.19), ink('#f2efe6'), { before: '3' });
    ctx.M.lay(centred(N, 0, 1.275, 0.42, 0.12), 'wap', ink('#2b2b2e'), { nu: 2 });
  },
  vande(ctx, N) {
    ctx.M.lay(centred(N, 0, 1.24, 1.3, 0.13), 'vande', ink('#f4f6f8'), { nu: 8 });
  },
};
/** puts the lettering of the front into ctx.M */
export function frontMarks(ctx, N) {
  if (WINDOWS[ctx.kind].main) grime(ctx, N);
  DRAW[ctx.kind](ctx, N);
}
