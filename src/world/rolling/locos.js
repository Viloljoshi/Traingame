// The electric locomotive of the long-distance trains (WAP-7): two raked cabs, a row of filters along the machine room,
// roof with two pantographs, and six-wheeled bogies.
import { TOP } from '../frontShape.js';
import { buildFace, cutFor } from '../faces.js';
import { divide, range } from './carve.js';
import { ink, number, onTurned } from './marks.js';
import { pantograph } from './roofs.js';
import { roofLine } from './saloon.js';
import { KIND, pen } from './shape.js';
import { onSide, pane } from './sides.js';
import { halfW, paint, wall } from './skin.js';

const LENGTH = 20.0; // over the headstocks
const WIDTH = 3.14;
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const DARK = pen('#2f2d2b', 0.8, 0.1, KIND.frame);
const FRAME = pen('#45413c', 0.75, 0.15, KIND.frame);
const GRILLE = pen('#565a5b', 0.6, 0.3);

/** one bank of louvred filters between x0 and x1 on the left side */
function filters(S, x0, x1, fine) {
  const [z0, z1] = [2.2, 3.02];
  const y = halfW(2.6, WIDTH) + 0.006;
  S.use(GRILLE);
  if (!fine) {
    S.poly([
      [x1, y, z0],
      [x0, y, z0],
      [x0, y - 0.03, z1],
      [x1, y - 0.03, z1],
    ]);
    return;
  }
  S.box((x0 + x1) / 2, y, z0, x1 - x0, 0.03, z1 - z0, 0.006);
  if (fine < 2) return;
  S.use(pen('#8f9495', 0.45, 0.5));
  for (let k = 0; k < 11; k++) {
    const z = z0 + 0.05 + (k * (z1 - z0 - 0.08)) / 11;
    S.bar([x0 + 0.04, y + 0.022, z + 0.02], [x1 - 0.04, y + 0.022, z + 0.02], 0.012, 0.036);
  }
  S.use(pen('#3b3e3f', 0.6));
  S.box((x0 + x1) / 2, y + 0.02, z0, 0.03, 0.03, z1 - z0);
}
function bogie6(S, x, fine) {
  S.at(x, 0, 0, 1, 1, () => {
    S.both(() => {
      for (const a of [-1.85, 0, 1.85]) {
        if (!fine) {
          S.use(DARK);
          S.tube([a, 0.76, 0.546], [a, 0.9, 0.546], 0.546, 10, 1);
          continue;
        }
        S.use(pen('#4e443b', 0.6, 0.35, KIND.frame));
        S.lathe(
          [a, 0, 0.546],
          [0, 1, 0],
          [
            [0.76, 0.2],
            [0.775, 0.572],
            [0.8, 0.572],
            [0.82, 0.55],
            [0.905, 0.542],
            [0.905, 0.46],
            [0.87, 0.45],
            [0.86, 0.16],
            [0.9, 0.1],
            [0.9, 0],
          ],
          fine === 2 ? 28 : 12,
        );
        if (fine < 2) continue;
        S.use(FRAME);
        S.box(a, 1.12, 0.38, 0.34, 0.24, 0.34, 0.05);
        S.lathe(
          [a, 1.24, 0.546],
          [0, 1, 0],
          [
            [0, 0.13],
            [0.04, 0.12],
            [0.05, 0],
          ],
          14,
        );
        S.use(DARK);
        for (const o of [-0.29, 0.29]) S.spring(a + o, 1.1, 0.42, 0.34, 0.085, 0.02, 4, 8);
      }
      S.use(FRAME);
      S.box(0, 1.12, 0.78, 5.0, 0.2, 0.2, 0.03);
      if (fine < 2) return;
      for (const a of [-2.5, -0.92, 0.92, 2.5]) S.box(a, 1.12, 0.42, 0.1, 0.18, 0.42, 0.02);
      S.use(pen('#6a6962', 0.7, 0.2, KIND.frame));
      for (const a of [-0.92, 0.92]) S.tube([a - 0.14, 1.26, 0.66], [a + 0.2, 1.26, 0.66], 0.09, 12);
      S.tube([0.3, 1.27, 0.62], [0.62, 1.27, 1.0], 0.04, 8);
    });
    S.use(DARK);
    S.box(0, 0, 0.4, 5.0, 1.5, 0.45);
  });
}
function roofGear(ctx, r) {
  const { S, fine } = ctx;
  S.use(pen('#8b8f90', 0.6, 0.2, KIND.paint));
  S.extrude(roofLine(WIDTH, fine), -LENGTH / 2 + cutFor('wap'), LENGTH / 2 - cutFor('wap'), { round: true });
  for (const x of [-2.6, 0, 2.6]) S.box(x, 0, TOP - 0.2, 2.3, 1.9, 0.32, fine ? 0.05 : 0);
  if (!fine) return;
  for (const s of [1, -1]) S.at(0, 0, 0, s, 1, () => pantograph({ ...ctx, r }, 6.0));
  S.use(pen('#6d4a34', 0.5, 0.6));
  S.pipe(
    [
      [-5.2, 0.5, TOP + 0.3],
      [5.2, 0.5, TOP + 0.3],
    ],
    0.016,
    5,
  );
}
function flanks(ctx, cream, band) {
  const { S, G, fine } = ctx;
  const half = LENGTH / 2 - cutFor('wap');
  const door = [half - 1.0, half - 0.32];
  const cells = wall(WIDTH, -half, half, [], fine, 0);
  const parts = divide(
    cells,
    [
      [range(1, 1.36, 2.02), band],
      [range(1, 0, 0.98), '#3a3b3c'],
      [range(1, 3.2, 3.27), band],
    ],
    cream,
  );
  S.both(() => {
    for (const [c, list] of parts) paint(S, pen(c, 0.36, 0, KIND.paint), list);
    for (let k = 0; k < 7; k++) filters(S, -6.0 + k * 1.72, -6.0 + k * 1.72 + 1.5, fine);
    for (const e of [1, -1]) {
      const [a, b] = e > 0 ? door : [-door[1], -door[0]];
      const y = halfW(2, WIDTH);
      S.use(pen(cream, 0.4, 0, KIND.paint));
      S.box((a + b) / 2, y, 1.12, b - a, 0.03, 1.98, 0.01);
      if (!fine) continue;
      G.use(pane('#10181b', 0.6));
      S.use(pen('#141618', 0.3));
      S.box((a + b) / 2, y + 0.012, 2.2, b - a - 0.22, 0.02, 0.62, 0.006);
      S.use(pen('#caa22a', 0.45));
      for (const x of [a - 0.07, b + 0.07])
        S.pipe(
          [
            [x, y, 1.2],
            [x, y + 0.06, 1.26],
            [x, y + 0.06, 2.5],
            [x, y, 2.56],
          ],
          0.014,
          6,
          false,
        );
      S.use(FRAME);
      for (const z of [0.4, 0.66, 0.9]) S.box((a + b) / 2, WIDTH / 2 - 0.1, z, b - a - 0.1, 0.16, 0.025);
    }
  });
}
/** @param {object} ctx {S, G, M, r, id, fine, st} */
export function locomotive(ctx) {
  const { S, G, M, r, id, fine } = ctx;
  const cream = hex(r.loco);
  const band = hex(r.locoBand);
  const st = {
    face: 'wap',
    side: 'lhb',
    top: cream,
    low: band,
    faceCol: cream,
    maskCol: band,
    roof: '#8b8f90',
    gear: '#3a3b3c',
    guard: '#4b4e50',
    frame: '#16181a',
    lampCol: '#c9c6bd',
    wear: 0.6,
  };
  flanks(ctx, cream, band);
  roofGear(ctx, r);
  for (const s of [1, -1])
    S.at(0, 0, 0, s, s, () =>
      G.at(0, 0, 0, s, s, () => {
        buildFace({ S, G, M: M && (s > 0 ? M : onTurned(M)) }, { id, st, L: LENGTH, W: WIDTH, fine, sys: 'CR' });
      }),
    );
  for (const x of [-6.1, 6.1]) bogie6(S, x, fine);
  S.use(DARK);
  S.box(0, 0, 0.34, 5.6, 2.6, 0.7, fine ? 0.06 : 0);
  S.box(0, 0, 0.86, LENGTH - 0.6, WIDTH - 0.2, 0.2);
  if (!M) return;
  const c = ink('#f2efe6');
  for (const s of [1, -1]) {
    M.lay(onSide(WIDTH, s, -0.75, 0.75, 1.5, 1.86), 'wap', c);
    number(M, onSide(WIDTH, s, 3.5, 4.9, 1.56, 1.83), c, { before: '3' });
    M.lay(onSide(WIDTH, s, -5.6, -3.0, 1.6, 1.78), 'nameIR', c);
  }
}
