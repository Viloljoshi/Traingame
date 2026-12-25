// What is seen of the driving cab from outside through its windscreens: desk, back wall, and the motorman or guard at his place.
import { KIND, pen } from './shape.js';

const lit = (c, rough = 0.75, ao = 0.5) => pen(c, rough, 0, KIND.saloon, ao);
const FLOOR = 1.16;

/** a seated man facing forward, in the white shirt of the running staff; (x, y) is the middle of his seat */
export function crewman(S, x, y, { shirt = '#d9d8d2', skin = '#6b4430', hair = '#15110f' } = {}) {
  const z = FLOOR + 0.64;
  S.use(lit('#23272b'));
  S.tube([x, y, FLOOR], [x, y, z - 0.06], 0.04, 8);
  S.box(x, y, z - 0.07, 0.42, 0.44, 0.07, 0.02);
  S.box(x - 0.24, y, z + 0.08, 0.05, 0.42, 0.5, 0.02);
  S.use(lit('#2b3038'));
  for (const s of [-1, 1]) {
    S.pipe(
      [
        [x - 0.02, y + s * 0.1, z + 0.08],
        [x + 0.36, y + s * 0.12, z + 0.1],
        [x + 0.42, y + s * 0.12, z],
        [x + 0.4, y + s * 0.12, FLOOR + 0.06],
      ],
      0.07,
      8,
    );
    S.box(x + 0.46, y + s * 0.12, FLOOR, 0.24, 0.1, 0.09, 0.02);
  }
  S.use(lit(shirt, 0.8, 0.62));
  S.lathe(
    [x - 0.03, y, z + 0.02],
    [0.06, 0, 1],
    [
      [0, 0.02],
      [0.01, 0.15],
      [0.2, 0.155],
      [0.38, 0.175],
      [0.47, 0.15],
      [0.53, 0.07],
      [0.55, 0.05],
    ],
    12,
  );
  for (const s of [-1, 1]) {
    S.pipe(
      [
        [x, y + s * 0.17, z + 0.47],
        [x + 0.03, y + s * 0.23, z + 0.36],
        [x + 0.12, y + s * 0.25, z + 0.24],
      ],
      0.052,
      8,
    );
    S.use(lit(skin, 0.6, 0.6));
    S.pipe(
      [
        [x + 0.11, y + s * 0.25, z + 0.25],
        [x + 0.32, y + s * 0.2, z + 0.27],
        [x + 0.4, y + s * 0.18, z + 0.28],
      ],
      0.034,
      7,
    );
    S.use(lit(shirt, 0.8, 0.62));
  }
  S.use(lit(skin, 0.6, 0.62));
  S.tube([x, y, z + 0.52], [x + 0.01, y, z + 0.64], 0.05, 8);
  S.ball([x + 0.02, y, z + 0.73], [0.095, 0.078, 0.115], 12, 8);
  S.ball([x + 0.115, y, z + 0.715], [0.02, 0.014, 0.022], 6, 4);
  S.use(lit(hair, 0.9, 0.6));
  S.box(x + 0.108, y, z + 0.67, 0.014, 0.062, 0.016, 0.004); // moustache
  for (const s of [-1, 1]) S.box(x + 0.106, y + s * 0.032, z + 0.752, 0.012, 0.034, 0.009);
  S.ball([x - 0.004, y, z + 0.768], [0.1, 0.085, 0.092], 12, 8);
}

/** @param {object} ctx see faces.js, @param {object} N the nose */
export function cabRoom(ctx, N) {
  const { S, W, x0, kind } = ctx;
  const deep = kind === 'vande' ? 4.6 : 2.34;
  const back = x0 - deep;
  const half = W / 2 - 0.16;
  const wall = ctx.st.wear > 0.7 ? '#a8a893' : '#bdbfb8';
  S.use(lit('#45463f'));
  S.poly([
    [back, -half, FLOOR],
    [x0 - 0.36, -half, FLOOR],
    [x0 - 0.36, half, FLOOR],
    [back, half, FLOOR],
  ]);
  S.use(lit(wall));
  S.poly([
    [back, -half, 3.36],
    [back, half, 3.36],
    // the front edge follows the rounded nose, a hand's breadth inside it
    ...[1, 0.9, 0.7, 0, -0.7, -0.9, -1].map((k) => [Math.min(x0 - 0.6, N.X(k * half, 3.36) - 0.09), k * half, 3.36]),
  ]);
  S.poly([
    [back, half, FLOOR],
    [back, half, 3.4],
    [back, -half, 3.4],
    [back, -half, FLOOR],
  ]);
  // door in the back wall, fuse box and switch panel
  S.use(lit('#8c8d80'));
  S.box(back + 0.02, 0.05, FLOOR, 0.03, 0.72, 1.92, 0.01);
  S.use(lit('#5d6058'));
  S.box(back + 0.09, 1.1, 1.75, 0.16, 0.8, 1.25, 0.02);
  S.box(back + 0.09, -1.12, 2.0, 0.14, 0.7, 0.9, 0.02);
  S.use(lit('#0e1011', 0.4));
  S.box(back + 0.045, 0.05, 2.35, 0.012, 0.42, 0.5);
  // desk along the whole width, its sloping panel and the gauges
  const f = x0 - 0.3;
  const desk = lit(ctx.st.wear > 0.7 ? '#4e5a52' : '#5b6468', 0.6);
  S.use(desk);
  const top = kind === 'ac' || kind === 'vande' ? 1.88 : 2.04;
  const lean = kind === 'vande' ? 1.7 : 0.06;
  S.box(f - 0.36 - lean, 0, FLOOR, 0.62, half * 2 - 0.02, top - FLOOR - 0.1, 0.02);
  const p = [
    [f - 0.72 - lean, top - 0.1],
    [f - 0.3 - lean, top + 0.03],
    [f - 0.08 - lean, top + 0.03],
    [f - 0.08 - lean, top - 0.12],
  ];
  for (let i = 0; i + 1 < p.length; i++)
    S.poly([
      [p[i][0], half, p[i][1]],
      [p[i][0], -half, p[i][1]],
      [p[i + 1][0], -half, p[i + 1][1]],
      [p[i + 1][0], half, p[i + 1][1]],
    ]);
  S.use(lit('#dadbd2', 0.3));
  for (const y of [0.5, 0.72, 0.94]) S.box(f - 0.44 - lean, y, top - 0.03, 0.14, 0.15, 0.03, 0.01);
  if (kind !== 'vande') crewman(S, x0 - 1.42, 0.74);
  // sun blind folded up over the motorman's side, grab rail, roof fan
  S.use(lit('#3f4a44'));
  const z = 2.98;
  if (kind !== 'dome') S.box(N.X(0.8, z) - 0.16, 0.82, z - 0.05, 0.02, 0.9, 0.1);
  S.use(lit('#2a2c2c'));
  S.tube([x0 - 1.0, -0.6, 3.3], [x0 - 1.0, -0.6, 3.12], 0.02, 6);
  S.ball([x0 - 1.0, -0.6, 3.1], 0.07, 8, 5);
}
