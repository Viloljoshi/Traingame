// Switches, buttons, gauges and handles. All are placed in the present frame of the kit: u to the driver's right, v up the panel, n towards the driver.
import { frame, rounded, stuff } from './build.js';
import { dial, sweepOf } from './art.js';
import { LAMP, M } from './kit.js';

const LENS = { red: '#d3261b', green: '#1f9a4b', yellow: '#eab01e', blue: '#2566c8', white: '#e6e4da', amber: '#ee8b18', black: '#1c1d1f' };

/** a cross-head screw */
export function screw(k, u, v, z = 0, s = M.steel) {
  k.body.turn(
    u,
    v,
    [
      [0.0042, z],
      [0.0038, z + 0.0014],
      [0, z + 0.0019],
    ],
    s,
    { n: 8 },
  );
  k.body.box(u, v, z + 0.0017, 0.0052, 0.0009, 0.0004, M.hole, { r: 0 });
}
/** four screws inside the corners of a plate */
export function corners(k, u0, u1, v0, v1, z, d = 0.011) {
  for (const [u, v] of [
    [u0 + d, v0 + d],
    [u1 - d, v0 + d],
    [u1 - d, v1 - d],
    [u0 + d, v1 - d],
  ])
    screw(k, u, v, z);
}
/** a removable panel with rounded corners, screwed down */
export function panel(k, u0, u1, v0, v1, s, o = {}) {
  const h = o.h ?? 0.004;
  k.body.plate(rounded(u0, u1, v0, v1, o.r ?? 0.008), 0, h, s, { r: 0.0015 });
  if (o.screws !== false) corners(k, u0, u1, v0, v1, h, o.d);
  return h;
}
/** a push button in a ring; `lamp` names what lights it, `label` is printed above */
export function button(k, u, v, z, colour, o = {}) {
  const r = o.r ?? 0.0125;
  const lens = stuff(LENS[colour] || colour, 0.28, 0, 0, LAMP[o.lamp || 'none']);
  if (o.square) {
    k.body.box(u, v, z, r * 2.5, r * 2.5, 0.006, o.ring || M.black, { r: 0.002 });
    k.body.box(u, v, z + 0.005, r * 2, r * 2, 0.006, lens, { r: 0.0022 });
  } else {
    k.body.turn(
      u,
      v,
      [
        [r * 1.34, z],
        [r * 1.34, z + 0.005],
        [r * 1.22, z + 0.0075],
        [r * 1.02, z + 0.0075],
        [r * 1.02, z + 0.003],
      ],
      o.ring || M.chrome,
      { n: 18 },
    );
    k.body.turn(
      u,
      v,
      [
        [r * 0.98, z + 0.002],
        [r * 0.98, z + 0.0085],
        [r * 0.86, z + 0.0105],
        [0, z + 0.0112],
      ],
      lens,
      { n: 18 },
    );
  }
  if (o.label) caption(k, u, v + (o.square ? r * 1.25 : r * 1.4), z, o.label, o);
}
/** a small label over or under something: its own strip, or print on the panel */
export function caption(k, u, v, z, words, o = {}) {
  const high = o.high ?? 0.0062;
  const lines = words.split('\n').length;
  const strip = o.strip;
  k.text(u, v + (o.under ? -1 : 1) * (0.004 + (high * 1.28 * lines) / 2), z, words, high, o.ink || (strip ? '#1a1a1a' : '#f1efe6'), {
    back: strip,
    hand: o.hand,
    font: o.font,
  });
}
/** the round knob of a rotary switch; `turnTo` is its position in degrees from upright, clockwise. Returns nothing: it is fixed unless `name` is given. */
export function rotary(k, u, v, z, o = {}) {
  const r = o.r ?? 0.0145;
  k.body.turn(
    u,
    v,
    [
      [r * 1.45, z],
      [r * 1.4, z + 0.003],
      [r * 1.05, z + 0.0035],
    ],
    o.plate || M.steel,
    { n: 20 },
  );
  const shape = (b) => {
    b.turn(
      u,
      v,
      [
        [r, z + 0.002],
        [r * 0.96, z + 0.011],
        [r * 0.88, z + 0.0125],
        [0, z + 0.0128],
      ],
      M.black,
      { n: 18 },
    );
    const a = o.name ? 0 : ((o.turnTo ?? 0) * Math.PI) / 180;
    b.in(frame([u, v, 0], [Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0]), (q) => {
      q.box(0, 0, z + 0.01, r * 0.62, r * 1.95, 0.0125, M.black, { r: 0.0025 });
      q.box(0, r * 0.66, z + 0.0222, r * 0.14, r * 0.5, 0.0007, M.white, { r: 0 });
    });
  };
  if (o.name) k.part(o.name, [u, v, 0], [0, 0, 1], shape);
  else shape(k.body);
  if (o.label) caption(k, u, v + r * 1.5, z, o.label, o);
}
/** a bat-handled toggle switch */
export function toggle(k, u, v, z, up = true, o = {}) {
  k.body.turn(
    u,
    v,
    [
      [0.009, z],
      [0.009, z + 0.003],
      [0.0055, z + 0.0032],
      [0.0055, z + 0.008],
    ],
    M.chrome,
    { n: 6 },
  );
  const d = up ? 1 : -1;
  k.body.tube(
    [
      [u, v, z + 0.006],
      [u, v + d * 0.006, z + 0.02],
      [u, v + d * 0.01, z + 0.029],
    ],
    [0.0024, 0.0034, 0.0042],
    M.chrome,
    { n: 8 },
  );
  if (o.label) caption(k, u, v + 0.013, z, o.label, o);
}
/** a red mushroom to be struck in an emergency */
export function mushroom(k, u, v, z, o = {}) {
  const r = o.r ?? 0.022;
  k.body.turn(
    u,
    v,
    [
      [r * 1.55, z],
      [r * 1.5, z + 0.003],
      [r * 0.8, z + 0.0035],
      [r * 0.7, z + 0.02],
    ],
    [stuff('#e8bd12', 0.45), stuff('#e8bd12', 0.45), M.black],
    { n: 24 },
  );
  k.body.turn(
    u,
    v,
    [
      [r * 0.7, z + 0.018],
      [r, z + 0.022],
      [r, z + 0.029],
      [r * 0.86, z + 0.036],
      [r * 0.5, z + 0.04],
      [0, z + 0.041],
    ],
    stuff(LENS[o.colour || 'red'], 0.32, 0, 0, LAMP[o.lamp || 'none']),
    { n: 24 },
  );
  if (o.label) caption(k, u, v - r * 1.55, z, o.label, { ...o, under: true });
}
/** a small domed lamp */
export function lamp(k, u, v, z, colour, name, o = {}) {
  const r = o.r ?? 0.0075;
  k.body.turn(
    u,
    v,
    [
      [r * 1.5, z],
      [r * 1.45, z + 0.0035],
      [r * 1.05, z + 0.0045],
    ],
    o.ring || M.chrome,
    { n: 14 },
  );
  k.body.turn(
    u,
    v,
    [
      [r, z + 0.003],
      [r * 0.94, z + 0.007],
      [r * 0.6, z + 0.0105],
      [0, z + 0.012],
    ],
    stuff(LENS[colour], 0.22, 0, 0, LAMP[name]),
    { n: 14 },
  );
  if (o.label) caption(k, u, v + r * 1.5, z, o.label, o);
}
const BEZEL = {
  brass: [
    [1.2, 0],
    [1.2, 0.012],
    [1.16, 0.02],
    [1.08, 0.024],
    [1.0, 0.021],
    [0.975, 0.009],
  ],
  black: [
    [1.13, 0],
    [1.13, 0.008],
    [1.09, 0.0125],
    [1.02, 0.0125],
    [0.98, 0.0045],
  ],
};
/**
 * a round instrument
 * @param {object} o r radius of the dial in metres, rim 'brass' or 'black', face: options of art.js dial, needles: [[quantity, colour, length share]]
 */
export function gauge(k, u, v, z, o) {
  const { r, rim = 'black' } = o;
  const s = rim === 'brass' ? M.brass : o.rimStuff || M.crinkle;
  k.body.turn(
    u,
    v,
    BEZEL[rim].map(([a, h]) => [a * r, z + h]),
    s,
    { n: 40 },
  );
  if (rim === 'brass') for (let i = 0; i < 3; i++) screw(k, u + r * 1.12 * Math.cos(0.5 + i * 2.094), v + r * 1.12 * Math.sin(0.5 + i * 2.094), z + 0.021, M.brass);
  const face = z + 0.0035;
  k.body.turn(
    u,
    v,
    [
      [r, face - 0.0005],
      [0, face - 0.0005],
    ],
    stuff(o.face.face, 0.5, 0, 0, 0),
    { n: 24 },
  );
  k.dialFace(u, v, face, r, dial(k.sheet, o.key, o.face, Math.round(Math.max(210, Math.min(380, r * 4200)))), o.lamp || 'dial');
  const low = o.face.low ? -0.4 * r : 0;
  const { from, to } = sweepOf(o.face);
  const R = o.face.low ? r : 0.9 * r;
  o.needles.forEach(([what, colour, share = 0.86], i) =>
    k.needle({ what, colour, u, v: v + low, z: face + 0.0022 + i * 0.0016, r: R * share, from, to, max: o.face.max }),
  );
  k.cover(u, v, z + (rim === 'brass' ? 0.014 : 0.0085), r * 0.99);
}
/** a flat screen in its frame; `kind` says what is drawn on it, see screens.js */
export function display(k, u, v, z, w, h, kind, o = {}) {
  const e = o.edge ?? 0.017;
  const d = o.deep ?? 0.022;
  k.body.box(u, v, z, w + 2 * e, h + 2 * e, d, o.frame || M.crinkle, { r: 0.005, seg: 2 });
  k.body.box(u, v, z + d - 0.001, w + 0.004, h + 0.004, 0.0013, M.glassBlack, { r: 0 });
  k.screen(u, v, z + d + 0.0012, w, h, kind);
  if (o.keys) {
    const n = o.keys;
    for (let i = 0; i < n; i++)
      k.body.box(u + (i - (n - 1) / 2) * (w / n), v - h / 2 - e / 2, z + d - 0.0015, (w / n) * 0.62, e * 0.58, 0.003, stuff('#5a5d60', 0.6), { r: 0.0012 });
  }
}
/** a pull handle bent from bar */
export function grip(b, a, c, off, r, s) {
  const mid = (t) => a.map((x, i) => x + (c[i] - x) * t + off[i]);
  b.tube([a, a.map((x, i) => x + off[i] * 0.8), mid(0.08), mid(0.92), c.map((x, i) => x + off[i] * 0.8), c], r, s, { n: 8 });
}
/** a lockable cupboard door drawn on a wall: plate, handle, hinges */
export function hatch(k, u0, u1, v0, v1, s, o = {}) {
  k.body.plate(rounded(u0, u1, v0, v1, o.r ?? 0.01), 0, o.h ?? 0.008, s, { r: 0.0025 });
  const z = o.h ?? 0.008;
  const left = o.hinge !== 'right';
  const [h, l] = left ? [u0, u1] : [u1, u0];
  const into = left ? -1 : 1;
  for (const t of [0.18, 0.82]) k.body.box(h, v0 + (v1 - v0) * t, z - 0.004, 0.012, 0.05, 0.009, o.metal || M.dullSteel, { r: 0.003 });
  const y = v0 + (v1 - v0) * (o.lockAt ?? 0.55);
  k.body.turn(
    l + into * 0.035,
    y,
    [
      [0.013, z],
      [0.0125, z + 0.004],
      [0, z + 0.0045],
    ],
    M.dullSteel,
    { n: 16 },
  );
  k.body.box(l + into * 0.035, y, z + 0.0045, 0.006, 0.006, 0.0012, M.hole, { r: 0 });
}
/** cable or pipe clipped to a surface */
export function conduit(k, pts, r, s) {
  k.body.tube(pts, r, s, { n: 8 });
}
/** rows of slits cut into a cover */
export function louvre(k, u0, u1, v0, v1, n, z, s) {
  const step = (v1 - v0) / n;
  for (let i = 0; i < n; i++) {
    const v = v0 + step * (i + 0.5);
    k.body.quad([u0, v - step * 0.36, z + 0.0004], [u1, v - step * 0.36, z + 0.0004], [u1, v + step * 0.3, z + 0.007], [u0, v + step * 0.3, z + 0.007], s);
    k.body.quad([u0, v + step * 0.3, z + 0.007], [u1, v + step * 0.3, z + 0.007], [u1, v + step * 0.34, z + 0.0004], [u0, v + step * 0.34, z + 0.0004], M.hole);
  }
}
