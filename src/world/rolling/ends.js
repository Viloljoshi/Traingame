// The ends of a coach where it meets the next one: end sheet, gangway, ladder, cables, and the bar coupler with its hoses.
import { TOP } from '../frontShape.js';
import { chain, hose, IRON, RUBBER } from './fittings.js';
import { roofLine } from './saloon.js';
import { KIND, pen } from './shape.js';
import { halfW } from './skin.js';

/** half-width of the opening for walking through, and its top */
const GANG = { y: 0.5, z: 3.05 };
const throughId = new Set(['medhaac', 'vande', 'icf15']);
/** can one walk from coach to coach inside this train */
export const walkThrough = (id, r) => throughId.has(id) || r.kind === 'loco';

/** end at x = dir * half the body */
export function endPanel(ctx, dir) {
  const { S, W, st, r, id, H, fine } = ctx;
  S.at((dir * H) / 2, 0, 0, dir, 1, () => {
    const arc = roofLine(W, Math.max(fine, 0));
    const outline = [
      [halfW(0.86, W), 0.86],
      [halfW(1.3, W), 1.3],
      [halfW(2.4, W), 2.4],
      [halfW(3.0, W), 3.0],
      ...[...arc].reverse(),
      [-halfW(3.0, W), 3.0],
      [-halfW(2.4, W), 2.4],
      [-halfW(1.3, W), 1.3],
      [-halfW(0.86, W), 0.86],
    ];
    const old = st.side === 'two';
    S.use(pen(old ? st.low : st.side === 'lhb' ? st.low : '#a3a6a5', 0.6, 0, KIND.paint, 0.55));
    S.poly(
      outline.map(([y, z]) => [0, y, z]),
      [1, 0, 0],
    );
    if (!fine) return;
    coupler(ctx);
    if (walkThrough(id, r)) gangway(S, fine);
    else if (fine === 2) ladderAndCables(S, st);
    if (fine === 2) for (const y of [0.55, -0.55]) hose(S, -0.02, y, 0.8, y > 0 ? '#a3261c' : '#2d6a3a', { swing: -y * 0.1, drop: 0.24 });
  });
}
function coupler({ S, fine }) {
  S.use(IRON);
  S.tube([-0.5, 0, 0.98], [0.14, 0, 0.98], 0.085, fine === 2 ? 12 : 6);
  S.box(-0.02, 0, 0.8, 0.1, 0.62, 0.36, 0.02);
  if (fine < 2) return;
  S.box(0.09, 0, 0.84, 0.09, 0.3, 0.28, 0.03);
  chain(S, [0, 0.3, 0.84], [0.12, 0.05, 0.8], 0.12, 7);
}
/** folded rubber bellows, half of them on each coach */
function gangway(S, fine) {
  const loop = (y, z0, z1) => [
    [y, z0],
    [y, z1 - 0.15],
    [y - 0.15, z1],
    [-y + 0.15, z1],
    [-y, z1 - 0.15],
    [-y, z0],
  ];
  const n = fine === 2 ? 3 : 1;
  for (let k = 0; k < n; k++) {
    S.use(RUBBER);
    const x = (k * 0.12) / n;
    S.pipe(
      loop(GANG.y + 0.14, 1.14, GANG.z + 0.12).map(([y, z]) => [x + 0.02, y, z]),
      0.055,
      6,
    );
  }
  S.use(pen('#8e9190', 0.5, 0.3, KIND.saloon, 0.4));
  S.poly([
    [0.006, -GANG.y, 1.16],
    [0.006, GANG.y, 1.16],
    [0.006, GANG.y, GANG.z],
    [0.006, -GANG.y, GANG.z],
  ]);
}
function ladderAndCables(S, st) {
  S.use(pen(st.side === 'two' ? '#8d8872' : '#c6c8c7', 0.5, 0.3));
  for (const y of [1.05, 1.4]) S.bar([0.05, y, 1.1], [0.05, y, 3.5], 0.022);
  for (let z = 1.25; z < 3.5; z += 0.3) S.bar([0.05, 1.05, z], [0.05, 1.4, z], 0.018);
  S.use(RUBBER);
  for (const y of [-0.7, -0.82, -0.94, -1.06])
    S.pipe(
      [
        [-0.01, y, 3.15],
        [0.06, y, 3.05],
        [0.1, y, 2.6],
        [0.11, y - 0.02, 2.2],
        [0.09, y, 1.6],
        [0.02, y, 1.35],
      ],
      0.022,
      6,
      false,
    );
  S.use(IRON);
  S.box(0.03, -0.88, 3.05, 0.08, 0.6, 0.2, 0.015);
  S.box(0.03, -0.88, 1.2, 0.08, 0.6, 0.2, 0.015);
  S.box(0.02, 0, TOP - 0.5, 0.05, 0.5, 0.14, 0.01);
}
