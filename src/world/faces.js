// The fronts of the cabs. Looking at the train from ahead, the picture's right is the train's left (+y).
//  sie  : old Siemens: yellow face, two tall windows in black rubber, indicators behind the glass
//  icf  : the raked yellow face with separate upper lights (Bombardier, Medha, ICF), and the blue, silver and red AC prototype
//  dome : direct-current rakes: cream front with a maroon sweep, domed roof, one round headlamp, roller blind
//  ac   : one wide windscreen in a black mask
//  vande: the long streamlined nose
//  wap  : the locomotive of the long-distance trains
import { WINDOWS, mirrored, outline } from './frontShape.js';
import { cabRoom } from './rolling/cabRoom.js';
import { box2, divide, planes, range } from './rolling/carve.js';
import { IRON, bandLamp, barGuard, buffer, chain, flasher, headlight, horn, hose, pill, prowGuard, rail, screwCoupling, wiper } from './rolling/fittings.js';
import { frontMarks } from './rolling/frontMarks.js';
import { KIND, pen, vec } from './rolling/shape.js';
import { CUT, cutFor, gasket, lightStop, lining, nose, paint, rim } from './rolling/skin.js';

export { CUT, cutFor };

const body = (c, rough = 0.3) => pen(c, rough, 0, KIND.paint);
const rr = (...a) => planes(outline(...a));
const UP = 9; // outlines that run on over the top

/** where the lamps are on each front, metres: [behind the foremost point, to the left, up] */
export const LAMPS = {
  sie: { head: [0.32, 0, 3.7], tail: [0.02, 1.27, 1.78], flash: [0.42, -0.98, 3.66] },
  icf: { head: [0.62, 0, 3.72], tail: [0.05, 1.27, 1.79], flash: [0.72, -0.58, 3.78] },
  dome: { head: [0.12, 0, 3.52], tail: [-0.07, 0.62, 1.66], flash: [0.3, -1.12, 3.5] },
  ac: { head: [0.72, 0, 3.7], tail: [0.18, 1.22, 1.6], flash: [0.8, -0.6, 3.74] },
  wap: { head: [0.62, 0, 3.52], tail: [0.05, 1.15, 1.66], flash: [0.8, -0.5, 3.8] },
  vande: { head: [0.95, 0, 1.75], tail: [0.75, 1.05, 1.68], flash: [2.4, 0, 3.7] },
};

/** the sweep of maroon on the domed fronts: height of its edge at a distance from the middle */
const SWEEP = [
  [0, 1.2],
  [0.05, 1.34],
  [0.13, 1.52],
  [0.25, 1.73],
  [0.39, 1.9],
  [0.55, 2.01],
  [0.74, 2.09],
  [0.95, 2.14],
  [1.25, 2.16],
  [1.52, 2.18],
  [1.8, 2.5],
  [2.0, 2.56],
  [4, 2.56],
];
const sweep = () =>
  [1, -1].flatMap((s) =>
    SWEEP.slice(1).map(([y1, z1], i) => {
      const [y0, z0] = SWEEP[i];
      return planes([
        [s * y0, 0],
        [s * y1, 0],
        [s * y1, z1],
        [s * y0, z0],
      ]);
    }),
  );
/** the corner of the skirt is cut away under the side */
const undercut = [1, -1].map((s) => [(d) => s * d[0] - 1.98, (d) => 0.862 - d[1], (d) => 0.72 + (s * d[0] - 1.98) * 0.42 - d[1]]);
const pocket = box2(-0.42, 0.42, 0, 1.17);

/** the colours of each front as [region, colour], first match wins */
const PAINT = {
  sie: (st) => [
    [[...rr(-1.5, 1.5, 1.5, UP, 0.26), (d) => 0.95 - d[2]], st.faceCol],
    [[...range(1, 3.4, UP), (d) => d[2] - 0.95], st.roof],
    [rr(-2.5, 2.5, 1.335, UP, 0.42), st.top],
    [range(1, 1.2, 1.73), st.maskCol],
    [box2(-1.5, 1.5, 0, 0.98), '#a69c8c'],
  ],
  icf: (st) =>
    st.border
      ? [
          [[...rr(-1.45, 1.45, 1.47, UP, 0.14), (d) => 1.12 - d[2]], st.faceCol],
          [rr(-1.5, 1.5, 1.425, UP, 0.18), st.top],
          [rr(-1.72, 1.72, 1.29, UP, 0.24), st.border],
          [rr(-2.3, 2.3, 1.24, UP, 0.42), st.top],
          [range(1, 1.02, 1.62), st.low],
          [range(1, 0.955, 1.02), st.line],
          [box2(2.3, 9, 1.66, 1.8), st.line],
          [box2(-9, -2.3, 1.66, 1.8), st.line],
          [range(1, 0, 0.955), st.gear],
        ]
      : [
          [[...rr(-1.5, 1.5, 1.5, UP, 0.22), (d) => 1.05 - d[2]], st.faceCol],
          [[...range(1, 3.42, UP), (d) => d[2] - 1.05], st.roof],
          [rr(-2.42, 2.42, 1.465, UP, 0.4), st.top],
          [range(1, 1.27, 1.73), st.maskCol],
        ],
  dome: (st) => [
    [range(1, 3.2, UP), st.roof],
    [box2(-1.52, 1.52, 0, 1.15), st.gear],
    ...sweep().map((q) => [q, st.maskCol]),
    [range(1, 0, 1.2), st.maskCol],
    [range(1, 0, UP), st.faceCol],
  ],
  ac: (st) => [
    [rr(-1.6, 1.6, 1.8, 3.62, 0.4), '#0b0d10'],
    [[...range(1, 3.44, UP), (d) => d[2] - 1.15], st.roof],
    [rr(-2.3, 2.3, 1.36, UP, 0.5), st.top],
    [range(1, 0.98, 1.6), st.maskCol],
    [range(1, 0, 0.98), '#55595c'],
  ],
  wap: (st) => [
    [[...range(1, 3.44, UP), (d) => d[2] - 0.9], st.roof],
    [range(1, 1.36, 2.02), st.maskCol],
    [range(1, 0, 0.98), '#3a3b3c'],
  ],
  vande: (st) => [
    [rr(-1.34, 1.34, 1.84, 3.62, 0.5), '#0a0c0f'],
    [rr(-3.4, 3.4, 1.52, UP, 0.5), st.top],
    [range(1, 1.0, 1.46), st.low],
    [range(1, 0, 1.0), '#3a3e42'],
  ],
};
const BAND = { sie: [-1.42, 1.42, 1.57, 1.985, 0.19], icf: [-1.45, 1.45, 1.575, 2.0, 0.2] };

/** the panes of a front: outline and what stands round it */
function panes(kind, st, fine) {
  const w = WINDOWS[kind];
  const round = ([y0, y1, z0, z1, r, splay = 0]) => outline(y0, y1, z0, z1, r, splay, fine === 2 ? 8 : fine ? 4 : 1);
  const pair = (q, extra) => [1, -1].map((s) => ({ o: round(mirrored(q, s)), ...extra }));
  if (kind === 'wap') return pair(w.main, { frame: '#15171a', w: 0.06, h: 0.02, clear: true });
  if (kind === 'sie') return pair(w.main, { frame: '#161615', w: 0.085, h: 0.03, clear: true, sash: '#74736c' });
  if (kind === 'dome')
    return [
      { o: outline(...mirrored(w.main, 1)), frame: '#1a1c20', w: 0.06, h: 0.02, clear: true },
      { o: outline(...mirrored(w.main, -1)), frame: st.frame, w: 0.035, h: 0.016, tint: '#1c3a2c' },
      { o: outline(...w.blind), frame: st.faceCol, w: 0.1, h: 0.035, dark: true },
    ];
  if (kind === 'icf') {
    const frame = st.border ? '#8d9194' : '#b4babc';
    return [...pair(w.main, { frame, w: 0.052, h: 0.02, clear: true, sash: '#17181a' }), ...pair(w.upper, { frame, w: 0.042, h: 0.018, dark: true, sash: '#17181a' })];
  }
  return [{ o: round(w.single), frame: '#0c0d0e', w: 0.05, h: 0.012, clear: true }];
}

/** openings, glass and their frames */
function glaze(ctx, N, list, holes) {
  const { S, G, fine } = ctx;
  const pts = (o, inset) => o.map(([y, z]) => ((q) => ({ p: vec.add(q.p, q.n, -inset), n: q.n }))(N.at(y, z)));
  list.forEach((w, i) => {
    const cells = holes[i];
    if (fine < 2) {
      paint(S, pen('#141a1d', 0.12, 0.1), cells, 0.002);
      if (fine) {
        S.use(pen(w.frame, 0.55));
        gasket(S, pts(w.o, 0), w.w, w.h, 2);
      }
      return;
    }
    S.use(pen(w.frame, 0.6));
    gasket(S, pts(w.o, 0), w.w, w.h, 4);
    rim(
      S,
      pts(w.o, 0).map((q) => q.p),
      pts(w.o, 0.07).map((q) => q.p),
    );
    if (w.sash) {
      S.use(pen(w.sash, 0.7));
      gasket(S, pts(w.o, -0.002), w.w + 0.028, w.h * 0.45, 2);
    }
    if (w.dark) paint(S, pen('#08090a', 0.9), cells, -0.11);
    const pivot = ctx.pivots?.find((p) => Math.sign(p[0]) === Math.sign(w.o[0][0]));
    const tint = w.tint || '#131c1f';
    const hide = w.tint ? 0.75 : w.dark ? 0.12 : 0.3;
    for (const f of cells) {
      const k = f.map((c) => {
        const [u, v] = pivot && w.clear ? [c.d[0] - pivot[0], c.d[1] - pivot[1]] : [0.99, 0.99];
        const b = (q) => Math.max(0, Math.min(1, q / 2 + 0.5));
        const q = { ...pen(tint, 0.05), m: [Math.round(b(u) * 255), Math.round(b(v) * 255), Math.round(hide * 255), w.clear ? 1 : 0] };
        G.use(q);
        return G.v(vec.add(c.p, c.n, -0.02), c.n);
      });
      for (let j = 1; j + 1 < k.length; j++) G.tri(k[0], k[j], k[j + 1]);
    }
  });
}
/** the black band let into the panel, with its lamps */
function band(ctx, N, cells) {
  const { S, kind, fine, st } = ctx;
  const deep = fine === 2 ? 0.028 : 0;
  paint(S, pen('#0d0e10', kind === 'sie' ? 0.5 : 0.28, 0, KIND.paint), cells, -deep || 0.001);
  if (!fine) return;
  const o = outline(...BAND[kind]);
  const ring = (d) => o.map(([y, z]) => ((q) => vec.add(q.p, q.n, -d))(N.at(y, z)));
  S.use(pen('#121315', 0.5));
  if (fine === 2) rim(S, ring(-0.001), ring(deep));
  const bezel = pen(st.border || st.wrap ? '#a9adaa' : kind === 'sie' ? '#4b443c' : '#8a8d88', 0.42, 0.55);
  for (const s of [-1, 1]) bandLamp(S, N.X(1.42, 1.79) + 0.012, s * 1.16, 1.79, s, bezel);
}
/** headstock below the skirt, opening for the coupler, buffers, coupling and guard */
function lowerGear(ctx, N) {
  const { S, kind, st, x0, fine } = ctx;
  const q = pen(st.gear, kind === 'sie' || kind === 'dome' ? 0.7 : 0.4, 0.25, KIND.paint);
  S.use(pen('#0b0b0c', 0.9));
  S.box(x0 - 0.34, 0, 0.72, 0.03, 0.86, 0.5);
  S.use(q);
  if (kind === 'ac' || kind === 'vande') {
    S.use(IRON);
    S.tube([x0 - 0.4, 0, 1.0], [x0 + 0.06, 0, 1.0], 0.12, 14);
    S.box(x0 + 0.02, 0, 0.86, 0.12, 0.34, 0.28, 0.04);
  } else {
    for (const s of [-1, 1]) S.box(x0 - 0.2, s * 0.44, 0.7, 0.32, 0.03, 0.5);
    S.box(x0 - 0.2, 0, 0.7, 0.32, 0.86, 0.03);
    const old = kind === 'sie' || kind === 'dome';
    const worn = (kind === 'dome' ? ['#aaa08c', '#978b77', '#40352b'] : old ? ['#7a5440', '#5d3a29', '#2c1c15'] : [st.gear, st.gear, '#6f6d68']).map((c) =>
      pen(c, old ? 0.6 : 0.4, 0.2, KIND.frame),
    );
    for (const s of [-1, 1]) buffer(S, N.X(1.1, 1.08) - 0.01, s * 0.978, 1.08, q, { worn, len: kind === 'dome' ? 0.5 : 0.62, r: kind === 'dome' ? 0.21 : 0.232 });
    screwCoupling(S, x0 - 0.02, 1.0, kind === 'sie' || kind === 'dome' ? pen('#3b332c', 0.6, 0.4) : pen(st.gear, 0.4, 0.4));
    if (fine === 2)
      for (const [y, tap, swing] of [
        [0.52, '#a3261c', 0.22],
        [-0.52, '#2d6a3a', -0.22],
        [0.66, '#2a2a2a', 0.3],
        [-0.66, '#2a2a2a', -0.3],
      ])
        hose(S, x0 - 0.02, y, 0.84, tap, { swing: swing * 0.7, drop: 0.3 });
  }
  const guard = pen(st.guard, kind === 'sie' ? 0.75 : 0.42, 0.3, KIND.paint);
  if (kind === 'dome') barGuard(S, x0 - 0.06, guard);
  else if (kind !== 'vande') prowGuard(S, x0 - (kind === 'ac' ? 0.42 : 0.05), guard, st.wrap ? pen('#a81c18', 0.5, 0, KIND.paint) : guard, { bars: 9 });
  else {
    S.use(pen('#26292c', 0.5));
    S.box(x0 - 1.1, 0, 0.28, 1.2, 2.5, 0.5, 0.18);
  }
  if (fine === 2 && kind === 'icf') {
    const links = pen('#57544f', 0.5, 0.5);
    S.use(links);
    for (const s of [-1, 1]) chain(S, [x0 + 0.2, s * 1.42, 0.72], [x0 + 0.5, s * 0.55, 0.5], 0.14, 13);
  }
}
/** a panel laid on the nose, following its curve; `o` its outline [y, z] */
function cover(S, N, o, lift) {
  const mid = o.reduce((m, p) => [m[0] + p[0] / o.length, m[1] + p[1] / o.length], [0, 0]);
  const at = (p, k) => {
    const q = N.at(mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k);
    return { p: vec.add(q.p, q.n, lift), n: q.n };
  };
  for (const [a, b] of [
    [1, 0.5],
    [0.5, 0],
  ])
    o.forEach((p, i) => {
      const r = o[(i + 1) % o.length];
      const f = b ? [at(p, a), at(r, a), at(r, b), at(p, b)] : [at(p, a), at(r, a), at(p, 0)];
      S.smooth(
        f.map((q) => q.p),
        f.map((q) => q.n),
      );
    });
}
const TOPS = {
  sie(ctx, N) {
    const { S, st, fine } = ctx;
    headlight(S, N.X(0, 3.56) + 0.05, 3.69, pen(st.faceCol, 0.5, 0, KIND.paint), { w: 0.52, h: 0.3, deep: 0.6, bars: 3, bezel: pen('#4a4238', 0.6, 0.4) });
    if (!fine) return;
    flasher(S, N.X(-0.96, 3.46) + 0.08, -0.96, 3.44, pen('#1a1918', 0.65), 1.1);
    horn(S, N.x0 - 0.62, -1.16, 3.96, '#1c1b1b', { s: 0.85, foot: 0.3 });
    horn(S, N.x0 - 0.62, 1.08, 3.92, '#1c1b1b', { s: 0.85, foot: 0.24, d: [1, 0.12, 0.05] });
    S.use(pen('#d8d4c6', 0.45));
    S.box(N.X(0.5, 3.56) + 0.03, 0.5, 3.5, 0.2, 0.2, 0.095, 0.012); // camera on its bracket
    S.use(IRON);
    S.tube([N.X(0.5, 3.56) + 0.12, 0.54, 3.55], [N.X(0.5, 3.56) + 0.14, 0.54, 3.55], 0.028, 8);
    if (fine === 2) for (const s of [-1, 1]) rail(S, N.at, s * 0.1, 2.035, s * 1.4, 2.045, pen('#d29a10', 0.45, 0, KIND.paint), 0.07, 0.012);
  },
  icf(ctx, N) {
    const { S, st, fine } = ctx;
    const own = st.wrap || st.border;
    headlight(S, N.X(0, 3.6) + 0.06, 3.73, pen(st.lampCol, 0.35), {
      w: 0.52,
      h: 0.29,
      deep: 0.62,
      bars: 4,
      bezel: own ? pen(st.border ? st.lampCol : '#a9adaa', 0.4, 0.3) : IRON,
    });
    if (!fine) return;
    flasher(S, N.X(-0.56, 3.62) + 0.06, -0.56, 3.63, pen(st.wrap || (st.border ? '#3f86ba' : '#1e2124'), 0.45), 1.05);
    for (const s of [-1, 1])
      horn(S, N.x0 - 1.12, s * 1.08, 3.94, st.wrap ? '#b9669f' : st.border ? '#1f4a86' : '#24272b', { s: st.wrap ? 1.12 : 0.9, wrap: st.wrap, foot: 0.22 });
    if (fine < 2) return;
    const y = pen(st.faceCol, 0.4, 0, KIND.paint);
    for (const s of [-1, 1]) rail(S, N.at, s * 0.42, 2.085, s * 1.28, 2.085, y, 0.045);
    rail(S, N.at, 0, 2.48, 0.012, 2.7, y, 0.035, 0.0085);
  },
  dome(ctx, N) {
    const { S, st, fine } = ctx;
    const x = N.X(0, 3.36) + 0.02;
    const shell = pen(st.lampCol, 0.55, 0.2);
    S.use(shell);
    S.lathe(
      [x - 0.55, 0, 3.52],
      [1, 0, 0],
      [
        [0, 0.27],
        [0.55, 0.27],
        [0.58, 0.285],
        [0.61, 0.28],
        [0.61, 0.24],
        [0.57, 0.235],
        [0.565, 0],
      ],
      32,
    );
    headlight(S, x + 0.08, 3.52, pen('#20211f', 0.4), { w: 0.42, h: 0.2, deep: 0.1, bars: 1, bezel: pen('#3f403c', 0.5, 0.3) });
    S.use(pen('#7c1712', 0.5, 0, KIND.paint));
    const t = [N.X(0.62, 1.66), 0.62, 1.66];
    S.lathe(
      t,
      [1, 0, 0],
      [
        [0, 0.17],
        [0.05, 0.165],
        [0.075, 0.12],
        [0.07, 0.1],
        [0.06, 0.098],
      ],
      22,
    );
    S.use(pen('#b0170f', 0.2, 0, KIND.tail));
    S.lathe(
      t,
      [1, 0, 0],
      [
        [0.06, 0.1],
        [0.085, 0.07],
        [0.095, 0],
      ],
      18,
    );
    if (!fine) return;
    flasher(S, N.X(-1.12, 3.34) + 0.1, -1.12, 3.33, shell, 1);
    domeDetails(ctx, N);
  },
  ac(ctx, N) {
    const { S, fine } = ctx;
    headlight(S, N.X(0, 3.58) + 0.06, 3.71, pen('#17191b', 0.35), { w: 0.52, h: 0.22, deep: 0.62, bars: 0 });
    for (const s of [-1, 1]) {
      S.use(pen('#0c0e10', 0.2));
      cover(S, N, pill(s * 1.04, 1.6, 0.66, 0.26, 6), 0.008);
      S.use(pen('#3a3e41', 0.4, 0.4));
      const edge = pill(s * 1.04, 1.6, 0.66, 0.26, 6).map(([y, z]) => N.at(y, z));
      gasket(S, edge, 0.022, 0.014, 2);
      for (const [k, circuit, col] of [
        [-0.13, KIND.marker, '#e8ece8'],
        [0.13, KIND.tail, '#a3140d'],
      ]) {
        S.use(pen(col, 0.15, 0.2, circuit));
        const q = N.at(s * (1.04 + k), 1.6);
        S.lathe(
          q.p,
          q.n,
          [
            [0.004, 0.092],
            [0.022, 0.066],
            [0.03, 0],
          ],
          16,
        );
      }
    }
    if (fine) flasher(S, N.X(-0.62, 3.62) + 0.05, -0.62, 3.64, pen('#1b1d1f', 0.45), 0.9);
  },
  wap(ctx, N) {
    const { S, st } = ctx;
    headlight(S, N.X(0, 3.4) + 0.07, 3.5, pen(st.lampCol, 0.4), { w: 0.56, h: 0.27, deep: 0.5, bars: 0 });
    for (const s of [-1, 1]) {
      const x = N.X(1.15, 1.7) + 0.012;
      S.use(pen('#24272a', 0.4));
      S.box(x - 0.04, s * 1.1, 1.56, 0.1, 0.46, 0.24, 0.03);
      for (const [k, circuit, col] of [
        [-0.1, KIND.marker, '#e8ece8'],
        [0.11, KIND.tail, '#a3140d'],
      ]) {
        S.use(pen(col, 0.15, 0.2, circuit));
        S.lathe(
          [x + 0.01, s * (1.1 + k), 1.68],
          [1, 0, 0],
          [
            [0, 0.085],
            [0.02, 0.06],
            [0.026, 0],
          ],
          14,
        );
      }
      if (ctx.fine) horn(S, N.x0 - 0.95, s * 0.75, 3.98, '#3a3d3f', { s: 0.9, foot: 0.12 });
    }
    if (ctx.fine) flasher(S, N.X(-0.6, 3.5) - 0.02, -0.6, 3.72, pen('#24272a', 0.5), 0.8);
    if (ctx.fine === 2) for (const s of [-1, 1]) rail(S, N.at, s * 0.2, 2.13, s * 1.3, 2.13, pen('#caa22a', 0.45), 0.05, 0.011);
  },
  vande(ctx, N) {
    const { S } = ctx;
    for (const s of [-1, 1])
      for (const [y, circuit, col, r] of [
        [0.82, KIND.head, '#e8ece8', 0.09],
        [1.02, KIND.marker, '#e8ece8', 0.07],
        [1.19, KIND.tail, '#a3140d', 0.06],
      ]) {
        const q = N.at(s * y, 1.72);
        S.use(pen(col, 0.12, 0.2, circuit));
        S.lathe(
          q.p,
          q.n,
          [
            [0.004, r],
            [0.018, r * 0.7],
            [0.024, 0],
          ],
          14,
        );
      }
  },
};
/** hoods over the windows, frame of the blind, speaker grille, hanging horns, moulding under the dome */
function domeDetails(ctx, N) {
  const { S, st } = ctx;
  const cream = pen(st.faceCol, 0.45, 0, KIND.paint);
  S.use(cream);
  const ledge = [];
  for (let i = 0; i <= 26; i++) {
    const y = -1.6 + (3.2 * i) / 26;
    const q = N.at(y, 3.205 + 0.02 * Math.cos(y));
    ledge.push(vec.add(q.p, q.n, 0.008));
  }
  S.pipe(ledge, 0.02, 6);
  for (const s of [-1, 1]) {
    const [y0, y1] = [0.64, 1.5].map((y) => y * s);
    const lip = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const y = y0 + (y1 - y0) * u;
      const drop = 0.075 * (Math.abs(u - 0.5) * 2) ** 6;
      lip.push([N.X(y, 3.12), y, 3.145 - drop]);
    }
    for (let i = 0; i < 8; i++) {
      const [a, b] = s > 0 ? [lip[i], lip[i + 1]] : [lip[i + 1], lip[i]];
      const out = (p) => [p[0] + 0.15, p[1], p[2] - 0.035];
      S.poly([a, out(a), out(b), b]);
      S.poly([b, out(b), out(a), a].map((p) => [p[0], p[1], p[2] - 0.006]));
    }
    S.box(N.X(1.07, 2.28) + 0.03, s * 1.07, 2.25, 0.07, 0.84, 0.03, 0.006);
  }
  S.use(pen('#a5966a', 0.5, 0.2));
  const g = [N.X(0, 1.86), 0, 1.86];
  S.lathe(
    g,
    [1, 0, 0],
    [
      [0, 0.19],
      [0.03, 0.185],
      [0.035, 0.14],
      [0.015, 0.135],
    ],
    24,
  );
  S.use(pen('#17130f', 0.9));
  S.lathe(
    g,
    [1, 0, 0],
    [
      [0.014, 0.137],
      [0.015, 0],
    ],
    20,
  );
  S.use(pen('#a5966a', 0.5, 0.2));
  for (let k = -2; k <= 2; k++) {
    const w = Math.sqrt(0.137 ** 2 - (k * 0.05) ** 2);
    S.bar([g[0] + 0.028, -w, 1.86 + k * 0.05], [g[0] + 0.028, w, 1.86 + k * 0.05], 0.008);
    S.bar([g[0] + 0.03, k * 0.05, 1.86 - w], [g[0] + 0.03, k * 0.05, 1.86 + w], 0.008);
  }
  for (const y of [-0.92, -0.56]) horn(S, N.X(y, 1.7) + 0.12, y, 1.76, '#7e4a34', { d: [0.12, 0, -1], s: 0.72, wrap: '#5b8fb0', foot: 0 });
  const eye = 3.58; // where the lifting eye stands on the dome
  S.use(IRON);
  S.bar([N.X(-0.74, 1.78) + 0.04, -1.0, 1.78], [N.X(-0.74, 1.78) + 0.04, -0.48, 1.78], 0.03);
  S.pipe(
    [
      [0, -0.72, 0],
      [0, -0.74, 0.12],
      [0, -0.65, 0.17],
      [0, -0.56, 0.12],
      [0, -0.58, 0],
    ].map(([, y, z]) => [N.X(-0.65, eye), y, eye + z]),
    0.012,
    5,
  ); // lifting eye
}
const WIPERS = {
  wap: [
    [0.7, 2.24, 0.42, Math.PI - 0.5, 0.5],
    [-0.7, 2.24, 0.42, Math.PI + 0.5, 0.5],
  ],
  sie: [
    [0.82, 3.33, 0.46, -0.42, 0.62],
    [-0.82, 3.33, 0.46, -0.36, 0.62],
  ],
  icf: [
    [0.86, 3.105, 0.36, -0.55, 0.5],
    [-0.86, 3.105, 0.36, -0.55, 0.5],
  ],
  ac: [
    [0.5, 1.93, 0.5, Math.PI - 0.7, 0.62],
    [-0.5, 1.93, 0.5, Math.PI + 0.7, 0.62],
  ],
  dome: [[1.05, 3.09, 0.3, -0.35, 0.4]],
};

/**
 * Builds a whole front into the shapes given.
 * @param {{S: object, G: object, M: object}} parts body, glass and markings (M may be missing)
 * @param {{id: string, st: object, L: number, W: number, fine: number, sys: string}} o rake, its colours, body length and width, level of detail 2 to 0
 */
export function buildFace(parts, o) {
  const kind = o.st.face;
  const x0 = o.L / 2;
  const ctx = { ...parts, ...o, kind, x0, pivots: WIPERS[kind] };
  const N = nose(kind, x0, o.W, o.fine);
  const list = panes(kind, o.st, o.fine);
  const flat = kind === 'ac' || kind === 'vande';
  const regions = [
    ...list.map((w, i) => [planes(w.o), i]),
    ...(BAND[kind] ? [[rr(...BAND[kind]), 'band']] : []),
    ...(flat ? [] : [[pocket, null]]),
    ...undercut.map((q) => [q, null]),
    ...PAINT[kind](o.st),
  ];
  const holes = list.map(() => []);
  for (const [what, cells] of divide(N.cells, regions, o.st.top)) {
    if (what === null) continue;
    if (o.fine === 2 && typeof what !== 'number') lightStop(parts.S, cells);
    if (typeof what === 'number') holes[what] = cells;
    else if (what === 'band') band(ctx, N, cells);
    else {
      paint(parts.S, body(what, what === o.st.roof ? 0.6 : 0.3), cells);
      if (o.fine === 2) lining(parts.S, pen('#a9a895', 0.8, 0, KIND.saloon, 0.35), cells);
    }
  }
  glaze(ctx, N, list, holes);
  if (o.fine) TOPS[kind](ctx, N);
  else farLamps(ctx, N);
  if (o.fine) lowerGear(ctx, N);
  if (o.fine === 2) {
    for (const w of WIPERS[kind] || []) wiper(parts.S, N.at, ...w);
    cabRoom(ctx, N);
    dripRail(ctx, N);
  }
  if (parts.M) frontMarks(ctx, N);
}
/** from far off only the lamps themselves are left of everything on the front */
function farLamps({ S, kind, st }, N) {
  const spot = (y, z, r, col, circuit) => {
    S.use(pen(col, 0.3, 0, circuit));
    const x = N.X(y, z) + 0.05;
    S.poly(
      Array.from({ length: 6 }, (_, i) => [x, y + r * Math.cos(i * 1.047), z + r * Math.sin(i * 1.047)]),
      [1, 0, 0],
    );
  };
  const { head, tail } = LAMPS[kind];
  S.use(pen(kind === 'vande' ? st.top : st.lampCol, 0.5));
  if (kind !== 'vande') S.box(N.X(0, head[2]) - 0.2, 0, head[2] - 0.15, 0.46, 0.54, 0.3);
  if (kind !== 'vande') spot(0, head[2], 0.13, '#dfe0d8', KIND.head);
  for (const s of [-1, 1]) {
    spot(s * tail[1], tail[2], 0.09, '#a3140d', KIND.tail);
    spot(s * (tail[1] - 0.24), tail[2], 0.09, '#dcdeda', kind === 'vande' ? KIND.head : KIND.marker);
  }
}
/** the gutter turns down the corner beside the cab door, as steep as the front itself */
function dripRail({ S, kind, st, W }, N) {
  if (kind === 'vande' || kind === 'dome' || kind === 'wap') return;
  const hw = (z) => W / 2 - (z > 2.3 ? (z - 2.3) ** 2 * 0.085 : 0);
  S.use(body(st.top, 0.35));
  const back = N.x0 - CUT;
  const x = (z) => Math.min(N.X(hw(z), z) - 0.06, back + 1.0);
  for (const s of [-1, 1])
    S.pipe(
      [
        [back, s * (hw(3.36) + 0.006), 3.36],
        [x(3.36) - 0.1, s * (hw(3.36) + 0.006), 3.36],
        [x(3.24), s * (hw(3.24) + 0.006), 3.24],
        [x(2.6), s * (hw(2.6) + 0.006), 2.6],
        [x(1.95), s * (hw(1.95) + 0.006), 1.95],
      ],
      0.012,
      5,
    );
}
