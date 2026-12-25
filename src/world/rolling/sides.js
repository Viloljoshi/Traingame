// The long sides of a coach: the livery cut into the sheet, openings with real thickness, doors, windows with their mesh, shutters
// or glass, grab rails and lettering. Drawn for the left side and mirrored; lettering is laid on each side by itself.
import { outline } from '../frontShape.js';
import { divide, planes, range } from './carve.js';
import { dirt, ink, number, sign } from './marks.js';
import { KIND, pen } from './shape.js';
import { bent, gasket, halfW, lining, paint, rim, wall } from './skin.js';

export const FLOOR = 1.16;
export const LINING = 0.1; // thickness of the body side
const DOOR = { z0: 1.13, z1: 3.1 };
const CABDOOR = { z0: 1.2, z1: 3.08 };
const body = (c, rough = 0.34) => pen(c, rough, 0, KIND.paint);
const cream = pen('#c9c8b6', 0.55, 0, KIND.saloon, 0.62);
/** window glass: tint and how much of what is behind it hides */
export const pane = (tint, hide) => ({ ...pen(tint, 0.05), m: [255, 255, Math.round(hide * 255), 0] });

const hash = (n) => {
  const s = Math.sin(n * 91.7) * 43758.5453;
  return s - Math.floor(s);
};
/** doors that stand in a coloured portal on the newer liveries: every other one, counted from the cab */
const portal = (d) => d.t === 'd' && d.k % 2 === 0;

/** the livery of a side as [region, colour] on [x, z]; the first region that holds a spot wins */
export function sideColours(st, lay, sys, fine = 2) {
  const { side, top, low, line } = st;
  if (side === 'two')
    return [
      [range(1, 2.56, 9), top],
      [range(1, 2.525, 2.56), line],
      [range(1, 0, 0.94), st.gear],
      [range(1, 0, 9), low],
    ];
  if (side === 'silver')
    return [
      [range(1, 3.2, 3.3), low],
      [range(1, 1.76, 1.85), line],
      [range(1, 1.15, 1.72), low],
      [range(1, 1.0, 1.06), line],
    ];
  if (side === 'ribbon') {
    const vande = st.face === 'vande';
    return [
      [range(1, 1.84, vande ? 2.96 : 3.02), '#101316'],
      [range(1, vande ? 1.62 : 1.02, vande ? 1.76 : 1.6), low],
      [range(1, 3.24, 3.32), vande ? top : low],
      ...(vande ? [[range(1, 0, 1.02), low]] : []),
    ];
  }
  if (side === 'lhb')
    return [
      [range(1, 1.9, 2.82), line],
      [range(1, 3.16, 3.24), line],
      [range(1, 0, 1.0), '#3a3b3c'],
      [range(1, 1.0, 1.9), low],
    ];
  const out = [[range(1, 3.24, 3.33), low]];
  for (const d of lay.filter(portal)) {
    const [f0, f1, b0, b1] = [d.b + 0.94, d.b + 0.4, d.a - 0.42, d.a - 0.17];
    out.push([
      planes([
        [b0, 0.8],
        [f0, 0.8],
        [f1, 3.24],
        [b1, 3.24],
      ]),
      low,
    ]);
    if (!fine) continue;
    out.push([
      planes([
        [b0 - 0.3, 0.8],
        [b0, 0.8],
        [b1, 3.24],
        [b1 - 0.3, 3.24],
      ]),
      top,
    ]);
    out.push([
      planes([
        [f0, 0.8],
        [f0 + 0.24, 0.8],
        [f1 + 0.24, 3.24],
        [f1, 3.24],
      ]),
      top,
    ]);
  }
  out.push([range(1, 1.12, 1.74), low]);
  if (sys === 'WR') out.push([range(1, 1.79, 1.82), low]);
  return out;
}

/** opening of a door, window or cab door as an outline [x, z]; its rounded corners only show close by */
function holeOf(c, st, fine) {
  const [z0, z1] = c.t === 'd' ? [DOOR.z0, c.z1 ?? DOOR.z1] : c.t === 'c' ? [CABDOOR.z0, CABDOOR.z1] : [c.z0, c.z1];
  if (fine < 2)
    return [
      [c.a, z0],
      [c.b, z0],
      [c.b, z1],
      [c.a, z1],
    ];
  if (c.t === 'd') return outline(c.a, c.b, z0, z1, 0.05, 0, 2);
  if (c.t === 'c') return outline(c.a, c.b, z0, z1, 0.07, 0, 3);
  return st.side === 'two' ? outline(c.a, c.b, z0, z1, 0.045, 0, 2) : outline(c.a, c.b, z0, z1, 0.1, 0, 4);
}
/** a flat plate parallel to the side, `inset` behind the skin, seen from outside */
function plate(S, W, a, b, z0, z1, inset) {
  const y0 = halfW(z0, W) - inset;
  const y1 = halfW(z1, W) - inset;
  S.poly([
    [b, y0, z0],
    [a, y0, z0],
    [a, y1, z1],
    [b, y1, z1],
  ]);
}
/** the edge of an opening: rubber round it and the depth of the wall */
function edges(ctx, hole, frame, deep, trim) {
  const { S, W, fine } = ctx;
  const hem = (fine === 2 ? bent(hole) : [...hole]).reverse();
  const pts = (inset) => hem.map(([x, z]) => ({ p: [x, halfW(z, W) - inset, z], n: [0, 1, 0] }));
  const line = (inset) => pts(inset).map((q) => q.p);
  S.use(pen(frame, 0.6));
  rim(S, line(0), line(deep));
  if (trim && fine === 2) {
    S.use(pen(trim, 0.7));
    gasket(S, pts(0), 0.046, 0.014, 2);
  }
}
/** leaf of a sliding door with its window, rubber edge and pressed ribs; x0..x1 on the car */
function leaf(ctx, x0, x1, inset, q, { glass = true, lip = 0, narrow = false } = {}) {
  const { S, G, W, fine } = ctx;
  const [z0, z1] = [DOOR.z0 + 0.03, DOOR.z1 - 0.02];
  const mid = (x0 + x1) / 2;
  const w = narrow ? 0.14 : Math.min(0.3, (x1 - x0) * 0.62);
  const [a, b, c, d] = [mid - w / 2, mid + w / 2, 1.95, 2.86];
  S.use(q);
  if (!glass) plate(S, W, x0, x1, z0, z1, inset);
  else {
    plate(S, W, x0, x1, z0, c, inset);
    plate(S, W, x0, x1, d, z1, inset);
    plate(S, W, x0, a, c, d, inset);
    plate(S, W, b, x1, c, d, inset);
    G.use(pane('#141c1f', 0.4));
    plate(G, W, a, b, c, d, inset + 0.012);
    if (fine === 2) {
      S.use(pen('#17181a', 0.75));
      gasket(
        S,
        outline(a, b, c, d, 0.04, 0, 2)
          .reverse()
          .map(([x, z]) => ({ p: [x, halfW(z, W) - inset, z], n: [0, 1, 0] })),
        0.03,
        0.01,
        2,
      );
    }
  }
  if (!lip || fine < 2) return;
  S.use(pen('#151515', 0.85));
  const x = lip > 0 ? x1 : x0;
  const at = (z) => [x, halfW(z, W) - inset, z];
  S.bar(at(z0), at(c), 0.022, 0.05);
  S.bar(at(c), at(d), 0.022, 0.05);
  S.bar(at(d), at(z1), 0.022, 0.05);
}
/** door that slides into the wall and is always open on the older trains: the edges of both leaves, pole, threshold, grab rails */
function openDoor(ctx, d) {
  const { S, W, st, fine } = ctx;
  const q = pen(st.doorCol, 0.4, st.side === 'flare' ? 0.35 : 0, KIND.plain);
  const mid = (d.a + d.b) / 2;
  if (fine < 2) return;
  for (const s of [1, -1]) leaf(ctx, s > 0 ? d.b - 0.075 : d.a, s > 0 ? d.b : d.a + 0.075, 0.05, q, { glass: false, lip: -s });
  const steel = pen('#b9bcbb', 0.25, 0.85);
  S.use(steel);
  S.tube([mid, W / 2 - 0.2, FLOOR], [mid, W / 2 - 0.24, 3.2], 0.017, 6, 0);
  S.use(pen('#6f7273', 0.45, 0.7, KIND.frame));
  S.box(mid, W / 2 - 0.1, FLOOR - 0.03, d.b - d.a, 0.2, 0.034, 0.006);
  for (let i = 0; i < 4; i++) S.box(mid, W / 2 - 0.03 - i * 0.04, FLOOR + 0.004, d.b - d.a - 0.06, 0.012, 0.006);
  S.use(st.side === 'two' ? pen('#b59a55', 0.45, 0.4) : steel);
  for (const x of [d.a - 0.09, d.b + 0.09]) {
    const y = (z, h) => [x, halfW(z, W) + h, z];
    S.pipe([y(1.42, 0), y(1.44, 0.055), y(1.5, 0.062), y(2.48, 0.062), y(2.54, 0.055), y(2.56, 0)], 0.0125, 5, false);
  }
}
function closedDoor(ctx, d) {
  const { S, W, st, r, fine } = ctx;
  const mid = (d.a + d.b) / 2;
  const q = body(st.doorCol || st.top, 0.32);
  if (r.kind === 'loco') {
    leaf(ctx, d.a + 0.01, d.b - 0.01, 0.06, body(st.low, 0.35));
    if (fine < 2) return;
    S.use(pen('#caa22a', 0.45));
    for (const x of [d.a - 0.08, d.b + 0.08])
      S.pipe(
        [
          [x, W / 2 + 0.01, 1.3],
          [x, W / 2 + 0.05, 1.36],
          [x, W / 2 + 0.05, 2.2],
          [x, W / 2 + 0.01, 2.26],
        ],
        0.013,
        6,
        false,
      );
    S.use(pen('#4c4d4d', 0.6, 0.5, KIND.frame));
    for (const z of [0.42, 0.74]) S.box(mid, W / 2 - 0.12, z, d.b - d.a, 0.2, 0.03);
    return;
  }
  leaf(ctx, d.a + 0.005, mid, 0.035, q, { lip: 1 });
  leaf(ctx, mid, d.b - 0.005, 0.035, q, { lip: -1 });
  if (fine < 2) return;
  S.use(pen('#c98a18', 0.25, 0, KIND.tube)); // lamp over the door
  S.box(d.b + 0.16, halfW(3.0, W), 2.98, 0.05, 0.03, 0.09, 0.008);
}
/** the motorman's door with its window, handle, rails and the ladder under it */
function cabDoor(ctx, c) {
  const { S, G, W, st, fine } = ctx;
  const flat = st.side === 'two';
  const q = body(st.side === 'flare' || flat ? (flat ? st.low : st.top) : st.top, 0.34);
  const [a, b, z0, z1] = [c.a + 0.1, c.b - 0.1, 2.14, 2.86];
  const inset = 0.045;
  S.use(q);
  plate(S, W, c.a, c.b, CABDOOR.z0, z0, inset);
  plate(S, W, c.a, c.b, z1, CABDOOR.z1, inset);
  plate(S, W, c.a, a, z0, z1, inset);
  plate(S, W, b, c.b, z0, z1, inset);
  G.use(pane('#141c1f', 0.35));
  plate(G, W, a, b, z0, z1, inset + 0.015);
  if (fine < 2) return;
  S.use(pen('#17181a', 0.75));
  gasket(
    S,
    outline(a, b, z0, z1, 0.05, 0, 3)
      .reverse()
      .map(([x, z]) => ({ p: [x, halfW(z, W) - inset, z], n: [0, 1, 0] })),
    0.035,
    0.012,
    3,
  );
  const steel = pen('#b4b7b6', 0.3, 0.8);
  S.use(steel);
  S.box(c.a + 0.09, halfW(1.95, W) - 0.03, 1.9, 0.13, 0.02, 0.035, 0.006);
  S.use(pen('#d9a514', 0.42, 0, KIND.paint));
  for (const x of [c.a - 0.1, c.b + 0.1]) {
    const y = (z, h) => [x, halfW(z, W) + h, z];
    S.pipe([y(1.3, 0), y(1.33, 0.05), y(1.4, 0.06), y(2.5, 0.06), y(2.57, 0.05), y(2.6, 0)], 0.013, 6, false);
  }
  // ladder: two stringers and three treads
  S.use(pen(st.gear, 0.55, 0.4, KIND.frame));
  const m = (c.a + c.b) / 2;
  for (const x of [m - 0.24, m + 0.24]) S.bar([x, W / 2 - 0.1, 0.9], [x, W / 2 - 0.08, 0.34], 0.03, 0.012);
  for (const z of [0.36, 0.6, 0.84]) S.box(m, W / 2 - 0.12, z, 0.48, 0.14, 0.022, 0.004);
}

/** open window: mesh over it, a rail across the middle, the raised glass sash, or louvred shutter on the oldest stock */
function openWindow(ctx, c, i) {
  const { S, G, W, st, fine } = ctx;
  const two = st.side === 'two';
  const mid = (c.z0 + c.z1) / 2;
  if (fine === 2) {
    S.use(pen(two ? '#6a5a4a' : '#9da1a1', 0.45, 0.4));
    if (two)
      for (let k = 1; k < 6; k++) S.bar([c.a, halfW(mid, W) - 0.03, c.z0 + (k * (c.z1 - c.z0)) / 6], [c.b, halfW(mid, W) - 0.03, c.z0 + (k * (c.z1 - c.z0)) / 6], 0.012);
    else {
      S.box((c.a + c.b) / 2, halfW(mid, W) - 0.045, mid - 0.02, c.b - c.a, 0.03, 0.04);
      S.box((c.a + c.b) / 2, halfW(c.z0, W) - 0.05, c.z0, c.b - c.a, 0.05, 0.03);
    }
  }
  if (!two) {
    G.use(pane('#1b2528', 0.16));
    plate(G, W, c.a, c.b, mid, c.z1, 0.07);
    return;
  }
  const drop = [0, 0.3, 0.55, 0, 1, 0.2][Math.floor(hash(i + 3) * 6)];
  if (!drop) return;
  const z = c.z1 - (c.z1 - c.z0) * drop;
  S.use(pen(st.shut, 0.6, 0.1, KIND.paint));
  plate(S, W, c.a, c.b, z, c.z1, 0.055);
  if (fine === 2) {
    const n = Math.max(2, Math.round((c.z1 - z) / 0.075));
    for (let k = 0; k < n; k++) {
      const h = z + ((c.z1 - z) * k) / n;
      const y = halfW(h, W) - 0.055;
      S.poly(
        [
          [c.b - 0.03, y, h + 0.012],
          [c.a + 0.03, y, h + 0.012],
          [c.a + 0.03, y + 0.02, h + 0.004],
          [c.b - 0.03, y + 0.02, h + 0.004],
        ].reverse(),
      );
      S.poly([
        [c.b - 0.03, y + 0.02, h + 0.004],
        [c.a + 0.03, y + 0.02, h + 0.004],
        [c.a + 0.03, y, h + 0.06],
        [c.b - 0.03, y, h + 0.06],
      ]);
    }
  }
}
function sealedWindow(ctx, c) {
  const { S, G, W, st, r, fine } = ctx;
  const inset = st.side === 'ribbon' ? 0.008 : 0.022;
  G.use(pane('#10181b', r.kind === 'loco' ? 0.55 : 0.42));
  plate(G, W, c.a, c.b, c.z0, c.z1, inset);
  if (fine < 2 || r.kind !== 'loco') return;
  S.use(pen('#9a9d9d', 0.4, 0.6));
  S.bar([c.a, halfW(2.5, W) - inset, 2.52], [c.b, halfW(2.5, W) - inset, 2.52], 0.024);
}

/** walls with their openings, both sides */
export function sides(ctx) {
  const { S, W, st, lay, sys, r, xa, xb, fine } = ctx;
  const shut = r.autoDoors || r.kind === 'loco' || ctx.id === 'vande';
  const sealed = r.ac || r.kind === 'loco';
  const holes = lay.map((c) => holeOf(c, st, fine));
  const colours = sideColours(st, lay, sys, fine);
  const cut = (inset) => divide(wall(W, xa, xb, [], fine, inset), [...holes.map((h, i) => [planes(h), i]), ...colours], st.top);
  const outer = cut(0);
  S.both(() => {
    for (const [what, cells] of outer) {
      if (typeof what === 'number') {
        if (!fine) farOpening(ctx, lay[what], cells, shut);
        continue;
      }
      paint(S, body(what, st.side === 'silver' && what === st.top ? 0.36 : 0.32), cells);
    }
    if (!fine) return;
    const inner = divide(wall(W, xa, xb, [], fine === 2 ? 1 : 0, LINING), [...holes.map((h, i) => [planes(h), i])], 'wall');
    for (const [what, cells] of inner) if (what === 'wall') lining(S, cream, cells);
    lay.forEach((c, i) => {
      const dark = c.t === 'd' && !shut;
      edges(ctx, holes[i], dark ? st.doorCol : st.frame, LINING, c.t === 'w' || (c.t === 'd' && shut) ? st.frame : null);
      if (c.t === 'd') (shut ? closedDoor : openDoor)(ctx, c);
      else if (c.t === 'c') cabDoor(ctx, c);
    });
    if (ctx.id === 'bhelac' && ctx.part === 'cab') equipmentDoor(ctx);
    if (fine === 2) trims(ctx);
  });
  if (!fine) return;
  for (const s of [1, -1])
    S.at(0, 0, 0, 1, s, () =>
      ctx.G.at(0, 0, 0, 1, s, () => {
        lay.forEach((c, i) => {
          if (c.t === 'w') (sealed ? sealedWindow : openWindow)(ctx, c, i + (s > 0 ? 0 : 40));
        });
      }),
    );
}
/** the big door over the equipment room behind the cab: a bolted frame with a corrugated blue sheet in it */
function equipmentDoor({ S, W, st, fine }) {
  const [a, b, z0, z1] = [4.55, 5.95, 1.22, 2.74];
  const at = (x, z, h) => [x, halfW(z, W) + h, z];
  S.use(body(st.low, 0.38));
  if (fine < 2) return plate(S, W, a + 0.09, b - 0.09, z0 + 0.09, z1 - 0.09, -0.012);
  const bend = 2.3; // the side leans in from here up
  const folds = 14;
  const strip = (x0, x1, low, high, h0, h1) => {
    for (const [p, q] of low < bend && high > bend
      ? [
          [low, bend],
          [bend, high],
        ]
      : [[low, high]])
      S.poly([at(x1, p, h1), at(x0, p, h0), at(x0, q, h0), at(x1, q, h1)]);
  };
  for (let i = 0; i < folds; i++) {
    const [x0, x1] = [i, i + 1].map((k) => a + 0.09 + ((b - a - 0.18) * k) / folds);
    const [h0, h1] = i % 2 ? [0.024, 0.01] : [0.01, 0.024];
    strip(x0, x1, z0 + 0.09, z1 - 0.09, h0, h1);
  }
  S.use(body(st.top, 0.36));
  const proud = 0.034;
  for (const [x0, x1] of [
    [a, a + 0.09],
    [b - 0.09, b],
  ]) {
    strip(x0, x1, z0, z1, proud, proud);
    strip(x1 - 0.0005, x1, z0, z1, proud, 0);
    strip(x0, x0 + 0.0005, z0, z1, 0, proud);
  }
  for (const z of [z0, z1 - 0.09]) S.box((a + b) / 2, halfW(z + 0.045, W) + proud / 2 - 0.002, z, b - a - 0.17, proud, 0.09);
  S.use(pen('#6f7475', 0.4, 0.6));
  for (let k = 0; k < 7; k++)
    for (const z of [z0 + 0.045, z1 - 0.045]) {
      const x = a + 0.08 + ((b - a - 0.16) * k) / 6;
      S.box(x, halfW(z, W) + 0.032, z - 0.01, 0.02, 0.01, 0.02);
    }
}
/** from far off an opening is only a dark panel, a shut door a lighter one */
function farOpening({ S, st }, c, cells, shut) {
  const q = c.t === 'd' && shut ? body(st.doorCol || st.low) : c.t === 'c' ? body(st.side === 'two' ? st.low : st.top) : pen(c.t === 'd' ? '#15171a' : '#1c2327', 0.3);
  paint(S, q, cells, -0.02);
}
/** gutter along the edge of the roof, seam of the body side at the floor, ventilators above the windows */
function trims({ S, W, st, xa, xb, lay }) {
  S.use(body(st.side === 'two' ? st.top : st.top, 0.4));
  const y = halfW(3.38, W);
  S.box((xa + xb) / 2, y + 0.012, 3.372, xb - xa, 0.03, 0.022);
  S.use(pen(st.side === 'two' ? '#3f1712' : '#5e5b5b', 0.6, 0, KIND.paint)); // shadow line of the solebar
  S.box((xa + xb) / 2, halfW(1.09, W) - 0.004, 1.083, xb - xa, 0.012, 0.014);
  if (st.side === 'lhb' || st.side === 'ribbon') return;
  // rain hoods over the doors
  S.use(body(st.side === 'two' ? st.top : st.top, 0.4));
  for (const d of lay.filter((c) => c.t === 'd')) {
    const m = (d.a + d.b) / 2;
    const h = halfW(3.17, W);
    S.pipe(
      [
        [d.a - 0.16, h + 0.008, 3.12],
        [d.a - 0.08, h + 0.02, 3.17],
        [m, h + 0.02, 3.18],
        [d.b + 0.08, h + 0.02, 3.17],
        [d.b + 0.16, h + 0.008, 3.12],
      ],
      0.011,
      4,
      false,
    );
  }
}

/** place on the outside of side s (1 left) between xa and xb, zero u at the viewer's left */
export const onSide =
  (W, s, xa, xb, z0, z1, inset = 0) =>
  (u, v) => {
    const z = z0 + (z1 - z0) * v;
    return { p: [s > 0 ? xb + (xa - xb) * u : xa + (xb - xa) * u, s * (halfW(z, W) - inset), z], n: [0, s, 0] };
  };
const PART = { cab: 'C', motor: 'B', trailer: 'A', first: 'D', ladies: 'E' };

/** lettering and signs of both sides, and the mesh in the windows */
export function sideMarks(ctx) {
  const { M, W, st, r, id, sys, part, lay, fine } = ctx;
  const centre = (s, x, z, w, h, inset) => onSide(W, s, x - w / 2, x + w / 2, z - h / 2, z + h / 2, inset);
  const doors = lay.filter((c) => c.t === 'd');
  const wins = lay.filter((c) => c.t === 'w');
  if (!r.ac && r.kind !== 'loco' && st.side !== 'two') for (const s of [1, -1]) for (const c of wins) M.lay(onSide(W, s, c.a, c.b, c.z0, c.z1, 0.03), 'mesh', sign);
  if (fine === 2 && st.wear > 0.3)
    for (const s of [1, -1])
      wins.forEach((c, i) => {
        const from = ((i * 3 + (s > 0 ? 0 : 1)) % 5) * 0.14;
        M.lay(onSide(W, s, c.a - 0.05, c.b + 0.05, c.z0 - 0.42, c.z0 - 0.02), 'drips', dirt, { part: i % 2 ? [from, from + 0.4] : [from + 0.4, from] });
      });
  if (r.kind === 'loco' || id === 'vande') {
    coachMarks(ctx, centre);
    return;
  }
  const mids = doors.map((d) => (d.a + d.b) / 2);
  const bays = mids.slice(1).map((m, i) => (m + mids[i]) / 2);
  const light = ink(st.side === 'two' ? '#e8d9a8' : '#f0f0ee');
  const dark = ink(st.side === 'two' ? '#5b1f18' : '#33343a');
  const letter = PART[part];
  const signs = { first: ['first', 'firstStripes'], cab: ['disabled', null], ladies: ['ladies', 'ladiesStripes'], trailer: [null, null], motor: ['luggage', null] }[part];
  for (const s of [1, -1]) {
    const first = bays.at(-1);
    M.lay(centre(s, bays[0], 1.465, 0.52, 0.3), sys === 'WR' ? 'WR' : 'CR', light, { nu: 1 });
    number(M, centre(s, first, 1.46, 0.72, 0.19), light, { letter });
    if (fine < 2) continue;
    const name = sys === 'WR' ? 'nameWR' : 'nameCR';
    M.lay(centre(s, first, st.side === 'two' ? 3.05 : 3.285, 1.3, 0.085), name, st.side === 'two' ? dark : light, { nu: 1 });
    M.lay(centre(s, bays[0] + 1.15, 1.02, 0.4, 0.17), 'plateData', st.side === 'two' ? light : dark);
    if (st.side !== 'two')
      for (const x of bays) {
        M.lay(centre(s, x + 1.28, 2.6, 0.09, 0.14), 'two', sign);
      }
    if (signs[0]) M.lay(centre(s, (doors.at(-1).a + doors.at(-1).b) / 2 - 1.55 + 0.79, 1.92, 0.3, 0.09), signs[0], sign);
    if (signs[1]) for (const d of doors.slice(0, 2)) for (const x of [d.a - 0.2, d.b + 0.2]) M.lay(centre(s, x, 2.2, 0.09, 1.3), signs[1], sign);
    if (part === 'cab') {
      M.lay(centre(s, doors.at(-1).b + 0.3, 2.65, 0.17, 0.17), 'chair', sign);
      const c = lay.find((q) => q.t === 'c');
      if (c) M.lay(centre(s, (c.a + c.b) / 2, 1.72, 0.26, 0.17, 0.043), 'motorman', sign);
    }
    if (id === 'bhelac' && part === 'cab') {
      M.lay(centre(s, 7.0, 2.62, 0.56, 0.6), 'louvre', pen('#aab0b3', 0.45, 0.2), { nv: 4 });
      M.lay(centre(s, 7.0, 1.52, 0.56, 0.6), 'louvre', pen('#4a7ad0', 0.45, 0.1), { nv: 4 });
    }
    if (part === 'motor') M.lay(centre(s, doors.at(-1).b + 0.3, 2.65, 0.15, 0.17), 'danger', sign);
  }
}
function coachMarks({ M, W, id, H, fine, r }, centre) {
  const name = id === 'vande' ? 'vande' : 'nameIR';
  const q = ink(id === 'vande' ? '#1b3f7a' : id === 'shatabdi' ? '#23467e' : '#efe9da');
  const low = ink('#efe9da');
  for (const s of [1, -1]) {
    M.lay(centre(s, 0, id === 'vande' ? 1.36 : 3.02, 2.2, 0.15), name, q);
    if (fine < 2) continue;
    if (r.kind === 'loco') {
      M.lay(centre(s, H / 2 - 2.6, 1.62, 0.9, 0.1), id === 'express' || id === 'amrit' ? 'LHB' : 'AC3', low);
      number(M, centre(s, -H / 2 + 2.6, 1.6, 0.84, 0.17), low, { before: '17' });
    } else number(M, centre(s, -H / 2 + 3.2, 1.36, 0.5, 0.14), q, {});
  }
}
