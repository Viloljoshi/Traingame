// What is overhead: the casing over the windscreens with blinds and display boxes, ceiling, lamps, vents, fans.
import { FINISH as F, facing, stuff } from './build.js';
import { CEILING } from './shell.js';
import { DEV } from './art.js';
import { LAMP, M } from './kit.js';
import { corners, hatch, lamp, louvre } from './controls.js';
import { sign } from './signs.js';

const CASE = stuff('#8d9190', 0.55, 0, F.paint);

/** the case over the windscreens that hides the destination boxes, with hatches and key locks @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function canopy(k, f, look) {
  const top = Math.max(...f.panes.map((p) => p.z1));
  const z0 = Math.min(top + 0.095, CEILING - 0.16);
  const deep = CEILING - z0 > 0.25 ? 0.24 : 0.15;
  const w = f.side(3) + 0.01;
  const cols = 36;
  const front = (y) => f.at(y, z0, 0.07)[0];
  const face = (y) => Math.min(front(y) - 0.05, f.nose - 0.12 - deep);
  const rows = [];
  for (let i = 0; i <= cols; i++) {
    const y = w - (2 * w * i) / cols;
    const [a, b] = [front(y), face(y)];
    rows.push(
      [
        [a, z0, 0, -1],
        [b + 0.03, z0, 0, -1],
        [b + 0.012, z0 + 0.004, -0.5, -0.86],
        [b, z0 + 0.022, -0.95, -0.3],
        [b - 0.05, CEILING + 0.004, -0.97, -0.24],
      ].map(([x, z, nx, nz]) => ({ p: [x, y, z], n: [nx, 0, nz], k: k.body.vert([x, y, z], [nx, 0, nz], look.wall) })),
    );
  }
  for (let i = 0; i < cols; i++) for (let j = 0; j < 4; j++) k.body.patch(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
  const [x, h] = [face(0), CEILING - z0];
  const tilt = -Math.atan2(0.05, h);
  k.at([x - 0.026, 0, z0 + h / 2 + 0.01], tilt, 0, () => {
    const v = h / 2 - 0.045;
    for (const s of [-1, 1]) hatch(k, s * 0.66 - 0.44, s * 0.66 + 0.44, -v, v, look.wall, { h: 0.006, lockAt: 0.5, hinge: s > 0 ? 'right' : 'left', metal: look.wall });
    if (h > 0.25) sign(k, 'care', 0, 0, 0, 0.3, Math.min(0.1, h * 0.4));
    else k.text(0, 0, 0, look.maker.split('\n')[0], 0.026, '#9c1f1a', { hand: look.labels.hand });
  });
  return { z0, x };
}
/** roller blinds, part drawn, and the covers of the wiper motors with their hand levers @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function overGlass(k, f, look, c) {
  const wide = f.panes.length === 1;
  const spans = wide
    ? [
        [0.06, 1.36],
        [-1.36, -0.06],
      ]
    : f.panes.map((p) => [p.y0 + 0.02, p.y1 - 0.02]);
  spans.forEach(([y0, y1], i) => {
    const z = c.z0 - 0.024;
    const x = Math.min(f.at(y0, z)[0], f.at(y1, z)[0]) - 0.05;
    if (look.blind) {
      k.body.tube(
        [y0, y1].map((y) => [x, y, z]),
        0.017,
        look.blind,
        { n: 12 },
      );
      for (const y of [y0 - 0.008, y1 + 0.008]) k.body.box(x + 0.004, y, z - 0.024, 0.05, 0.006, 0.05, M.dark, { r: 0.002 });
      const drop = i === 0 ? 0.075 : 0.13;
      k.at([x - 0.016, (y0 + y1) / 2, z], 0, 0, () => {
        k.body.sheet(-(y1 - y0) / 2, (y1 - y0) / 2, -drop, 0, 0, look.blind);
        k.body.box(0, -drop, -0.004, y1 - y0, 0.012, 0.008, M.dullSteel, { r: 0.002 });
      });
      k.at([x - 0.013, (y0 + y1) / 2, z], 0, Math.PI, () => k.body.sheet(-(y1 - y0) / 2, (y1 - y0) / 2, -drop, 0, 0, look.blind));
    } else dripShade(k, f, y0, y1, z, look);
  });
}
/** a painted sheet-metal visor hinged over a small window */
function dripShade(k, f, y0, y1, z, look) {
  const x = Math.min(f.at(y0, z)[0], f.at(y1, z)[0]) - 0.012;
  k.in(facing([x, (y0 + y1) / 2, z + 0.02], -0.95), () => {
    k.body.box(0, -0.085, -0.002, y1 - y0 + 0.05, 0.17, 0.004, look.low, { r: 0.0015, cell: 0.12 });
    for (const s of [-1, 1]) k.body.box(s * ((y1 - y0) / 2 - 0.08), -0.004, -0.004, 0.06, 0.03, 0.012, M.brass, { r: 0.003 });
  });
}
/** strip lamp, spot lamp and loudspeaker in the ceiling @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function ceiling(k, f, look) {
  const x = f.nose - 1.35;
  const down = (o, fn) => k.in({ o, u: [0, -1, 0], v: [-1, 0, 0], n: [0, 0, -1] }, fn);
  down([x, 0.0, CEILING], () => {
    k.body.box(0, 0, 0, 0.66, 0.15, 0.03, look.style === 'old' ? look.low : M.white, { r: 0.008, seg: 2 });
    k.body.box(0, 0, 0.028, 0.6, 0.1, 0.028, stuff('#f3f2ea', 0.35, 0, 0, LAMP.tube), { r: 0.012, seg: 3 });
    for (const s of [-0.28, 0.28]) k.body.box(s, 0, 0.03, 0.012, 0.11, 0.03, M.steel, { r: 0.003 });
  });
  down([f.nose - 0.98, 0.42, CEILING], () => {
    k.body.turn(
      0,
      0,
      [
        [0.05, 0],
        [0.047, 0.014],
        [0.034, 0.018],
        [0.032, 0.012],
      ],
      M.steel,
      { n: 22 },
    );
    k.body.turn(
      0,
      0,
      [
        [0.033, 0.012],
        [0, 0.014],
      ],
      stuff('#fff3d6', 0.3, 0, 0, LAMP.spot),
      { n: 18 },
    );
  });
  down([f.nose - 1.75, -0.85, CEILING], () => speaker(k, look));
  if (look.newer || look.acUnit)
    down([f.nose - 1.5, -0.55, CEILING], () => {
      k.body.turn(
        0,
        0,
        [
          [0.055, 0],
          [0.052, 0.016],
          [0.043, 0.02],
        ],
        M.white,
        { n: 22 },
      );
      k.body.turn(
        0,
        0,
        [
          [0.043, 0.018],
          [0.036, 0.038],
          [0.02, 0.052],
          [0, 0.057],
        ],
        stuff('#101214', 0.08),
        { n: 22 },
      );
    });
  if (look.acUnit)
    down([f.nose - 1.72, 0.72, CEILING], () => {
      k.body.box(0, 0, 0, 0.72, 0.34, 0.035, M.white, { r: 0.012, seg: 2 });
      louvre(k, -0.31, 0.31, -0.13, 0.13, 9, 0.035, M.white);
    });
  k.body.tube(
    [
      [f.back, -1.35, CEILING - 0.02],
      [f.nose - 0.5, -1.35, CEILING - 0.02],
    ],
    0.011,
    look.style === 'old' ? look.ceiling : M.dullSteel,
    { n: 8 },
  );
}
function speaker(k, look) {
  k.body.box(0, 0, 0, 0.2, 0.2, 0.03, look.style === 'old' ? look.low : M.white, { r: 0.008, seg: 2 });
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 7; j++) if (Math.hypot(i - 3, j - 3) < 3.4) k.body.box((i - 3) * 0.021, (j - 3) * 0.021, 0.0296, 0.011, 0.011, 0.0007, M.hole, { r: 0 });
}
/** a fan in a wire cage, blades turning; n points where it blows */
function fan(k, r, look) {
  const wire = look.fans === 'grille' ? M.steel : M.black;
  k.body.turn(
    0,
    0,
    [
      [0.058, 0],
      [0.055, 0.05],
      [0.03, 0.065],
      [0.03, 0.085],
    ],
    look.fans === 'grille' ? M.white : M.black,
    { n: 20 },
  );
  const ring = (q, z) => Array.from({ length: 26 }, (_, i) => [Math.cos((i / 26) * 6.2832) * q, Math.sin((i / 26) * 6.2832) * q, z]);
  k.body.tube(ring(r, 0.1), 0.0032, wire, { n: 6, loop: true });
  k.body.tube(ring(r * 0.55, 0.128), 0.0018, wire, { n: 5, loop: true });
  for (let i = 0; i < 18; i++) {
    const [c, s] = [Math.cos((i / 18) * 6.2832), Math.sin((i / 18) * 6.2832)];
    k.body.tube(
      [
        [c * 0.055, s * 0.055, 0.03],
        [c * r, s * r, 0.09],
        [c * r * 0.8, s * r * 0.8, 0.122],
        [c * 0.03, s * 0.03, 0.134],
      ],
      0.0014,
      wire,
      { n: 4 },
    );
  }
  k.body.turn(
    0,
    0,
    [
      [0.032, 0.132],
      [0.028, 0.139],
      [0, 0.141],
    ],
    wire,
    { n: 14 },
  );
  k.part(`fan${(k.fans = (k.fans || 0) + 1)}`, [0, 0, 0], [0, 0, 1], (b) => {
    b.turn(
      0,
      0,
      [
        [0.028, 0.085],
        [0.026, 0.11],
        [0, 0.114],
      ],
      M.dark,
      { n: 14 },
    );
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      b.in(
        { o: [0, 0, 0.098], u: [Math.cos(a), Math.sin(a), 0], v: [-Math.sin(a) * 0.86, Math.cos(a) * 0.86, 0.5], n: [Math.sin(a) * 0.5, -Math.cos(a) * 0.5, 0.86] },
        (q) => {
          const pts = [
            [0.022, -0.012],
            [r * 0.6, -0.042],
            [r * 0.9, -0.026],
            [r * 0.92, 0.02],
            [r * 0.6, 0.036],
            [0.022, 0.012],
          ];
          q.plate(pts, 0, 0.0016, stuff('#2b2d2f', 0.45), { r: 0.0004 });
          q.in({ o: [0, 0, 0], u: [1, 0, 0], v: [0, -1, 0], n: [0, 0, -1] }, (w) =>
            w.plate(pts.map(([x, y]) => [x, -y]).reverse(), 0, 0.0004, stuff('#2b2d2f', 0.45), { r: 0.0001 }),
          );
        },
      );
    }
  });
}
/** the two cab fans @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function fans(k, f, look) {
  if (look.fans === 'grille') k.in({ o: [f.nose - 0.85, 1.12, CEILING - 0.002], u: [0, -1, 0], v: [-0.9, 0, -0.43], n: [0.43, 0, -0.9] }, () => fan(k, 0.15, look));
  else k.at([f.back + 0.002, 0.66, 3.2], -0.35, Math.PI - 0.1, () => fan(k, 0.14, look));
  k.at([f.back + 0.002, -0.95, 3.22], -0.35, Math.PI + 0.35, () => fan(k, look.style === 'old' ? 0.155 : 0.13, look));
}
/** box over the roller of the destination blind, between the small windows of the old front @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function blindGear(k, f, look) {
  const x = f.at(0, 2.5)[0];
  k.body.box(x - 0.05, 0, 2.02, 0.17, 0.82, 0.84, look.low, { r: 0.012, seg: 2, cell: 0.14 });
  k.at([x - 0.136, 0, 2.44], 0, 0, () => {
    hatch(k, 0.12, 0.38, -0.34, 0.36, look.low, { r: 0.006 });
    k.text(-0.14, 0.345, 0, look.maker, 0.017, '#efe7cd', { hand: true });
    k.text(0.25, 0.22, 0.0085, 'INDICATOR\nBLIND', 0.017, '#efe7cd', { hand: true });
    k.body.turn(
      0.25,
      -0.12,
      [
        [0.02, 0.008],
        [0.018, 0.03],
        [0, 0.032],
      ],
      M.brass,
      { n: 16 },
    );
    k.body.tube(
      [
        [0.25, -0.12, 0.026],
        [0.25, -0.2, 0.03],
        [0.25, -0.205, 0.034],
        [0.25, -0.206, 0.075],
      ],
      [0.006, 0.006, 0.007, 0.009],
      M.brass,
      { n: 8 },
    );
    k.soil('run', 0.13, 0.37, -0.3, 0.1, 0.0088);
  });
}
/** backs of the lighted destination boxes that hang behind the glass @param {import('./kit.js').Kit} k @param {object} f from frontOf */
export function boards(k, f) {
  if (f.kind === 'sie') for (const s of [-1, 1]) displayBack(k, f, s * 0.86, 1.14, 2.885, 3.19);
  if (f.kind === 'ac' || f.kind === 'vande') for (const s of [-1, 1]) displayBack(k, f, s * 0.57, 1.12, 2.885, 3.13);
}
function displayBack(k, f, y, w, z0, z1) {
  const x = Math.min(f.at(y - w / 2, z0, 0.05)[0], f.at(y + w / 2, z0, 0.05)[0]);
  k.body.box(x - 0.045, y, z0, 0.08, w, z1 - z0, CASE, { r: 0.006, cell: 0.14 });
  k.at([x - 0.085, y, (z0 + z1) / 2], 0, 0, () => {
    louvre(k, -w / 2 + 0.06, -w / 2 + 0.26, -0.06, 0.06, 7, 0, CASE);
    corners(k, -w / 2, w / 2, -(z1 - z0) / 2, (z1 - z0) / 2, 0, 0.016);
    k.text(0.12, 0, 0, 'DESTINATION INDICATOR  गंतव्य सूचक', 0.018, '#3a3d40', { font: DEV });
  });
}
