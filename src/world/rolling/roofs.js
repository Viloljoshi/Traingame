// What stands on the roofs: ventilators, air-conditioning units, resistor grids, and the pantograph with its insulators and cables.
import { TOP } from '../frontShape.js';
import { PAN_BASE } from './materials.js';
import { KIND, pen } from './shape.js';
import { roofLine } from './saloon.js';

const GREY = pen('#8c9092', 0.5, 0.4, KIND.paint);
const DARK = pen('#3a3c3d', 0.7, 0.2, KIND.paint);
const COPPER = pen('#6d4a34', 0.5, 0.6);
const RED = pen('#7d2b1f', 0.28);

/** ribbed insulator standing on (x, y, z) */
function insulator(S, x, y, z, h, r = 0.055) {
  S.use(RED);
  const pts = [[0, r * 0.6]];
  const n = Math.max(2, Math.round(h / 0.11));
  for (let k = 0; k < n; k++) pts.push([(h * (k + 0.3)) / n, r], [(h * (k + 0.8)) / n, r * 0.6]);
  pts.push([h, r * 0.55], [h, 0]);
  S.lathe([x, y, z], [0, 0, 1], pts, 7);
}
/** the sheet of the roof with its seams and running boards */
function sheet(ctx, xa, xb) {
  const { S, W, st, fine } = ctx;
  S.use(pen(st.roof, 0.62, 0.05, KIND.paint));
  S.extrude(roofLine(W, fine), xa, xb, { round: true });
  if (fine < 2) return;
  const ribs = Math.round((xb - xa) / 2.3);
  const line = roofLine(W, 1).map(([y, z]) => [y * 1.001, z + 0.008]);
  for (let k = 1; k < ribs; k++) {
    const x = xa + ((xb - xa) * k) / ribs;
    S.extrude(line, x - 0.02, x + 0.02, { round: true });
  }
}
/** hooded ventilators along both shoulders of the open stock */
function ventilators(ctx, xa, xb) {
  const { S, st, fine } = ctx;
  const old = st.side === 'two';
  const n = old ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const x = xa + ((xb - xa) * (i + 0.5)) / n;
    if (ctx.clear?.(x)) continue;
    if (old) {
      S.use(pen(st.roof, 0.6, 0.1, KIND.paint));
      for (const s of fine === 2 ? [1, -1] : [1]) {
        const y = fine === 2 ? s * 0.62 : 0;
        S.box(x, y, TOP - 0.05, 0.34, 0.3, 0.17, 0.05);
      }
      continue;
    }
    // long shallow housings of the forced ventilation, louvred at the sides
    S.use(pen(st.roof, 0.5, 0.1, KIND.paint));
    for (const s of [1, -1]) {
      S.box(x, s * 0.84, TOP - 0.36, 1.9, 0.62, 0.43, fine === 2 ? 0.05 : 0);
      if (fine < 2) continue;
      S.use(DARK);
      for (let k = 0; k < 6; k++) {
        const [a, b, y] = [x - 0.8 + k * 0.28, x - 0.6 + k * 0.28, s * 1.153];
        const slot = [
          [b, y, TOP - 0.1],
          [a, y, TOP - 0.1],
          [a, y, TOP - 0.01],
          [b, y, TOP - 0.01],
        ];
        S.poly(s > 0 ? slot : slot.reverse(), [0, s, 0]);
      }
      S.use(pen('#d9dcdc', 0.4, 0.2));
      for (const o of [-0.8, 0.8])
        S.pipe(
          [
            [x + o, s * 0.72, TOP + 0.06],
            [x + o, s * 0.72, TOP + 0.13],
            [x + o, s * 1.0, TOP + 0.12],
            [x + o, s * 1.0, TOP + 0.05],
          ],
          0.011,
          3,
          false,
        );
      S.use(pen(st.roof, 0.5, 0.1, KIND.paint));
    }
  }
}
/** packaged air-conditioner sunk into the roof, with its two condenser fans */
function cooler(S, x, st, fine) {
  S.use(pen(st.roof, 0.45, 0.2, KIND.paint));
  S.box(x, 0, TOP - 0.24, 3.3, 2.1, 0.44, fine === 2 ? 0.09 : 0.05);
  if (fine < 2) return;
  for (const o of [-0.62, 0.62]) {
    S.use(GREY);
    S.lathe(
      [x + o, 0, TOP + 0.19],
      [0, 0, 1],
      [
        [0, 0.42],
        [0.05, 0.42],
        [0.05, 0.36],
        [0.02, 0.36],
      ],
      24,
    );
    S.use(DARK);
    S.lathe(
      [x + o, 0, TOP + 0.205],
      [0, 0, 1],
      [
        [0, 0.36],
        [0.001, 0],
      ],
      20,
    );
    S.use(GREY);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4;
      S.bar([x + o - Math.cos(a) * 0.38, -Math.sin(a) * 0.38, TOP + 0.235], [x + o + Math.cos(a) * 0.38, Math.sin(a) * 0.38, TOP + 0.235], 0.014);
    }
    S.lathe(
      [x + o, 0, TOP + 0.21],
      [0, 0, 1],
      [
        [0, 0.09],
        [0.03, 0.08],
        [0.04, 0],
      ],
      12,
    );
  }
  S.use(DARK);
  for (const s of [1, -1]) for (let k = 0; k < 11; k++) S.box(x - 1.3 + k * 0.26, s * 1.05, TOP - 0.1, 0.18, 0.012, 0.18);
}
/** single-arm pantograph; everything above PAN_BASE is stretched to the height of the wire by the shader */
export function pantograph(ctx, x) {
  const { S, fine } = ctx;
  for (const dx of [-0.55, 0.55]) for (const y of [-0.55, 0.55]) insulator(S, x + dx, y, TOP - 0.05, PAN_BASE - TOP + 0.02);
  S.use(pen('#6b2f28', 0.5, 0.3));
  for (const y of [-0.55, 0.55]) S.bar([x - 0.72, y, PAN_BASE], [x + 0.72, y, PAN_BASE], 0.06);
  for (const dx of [-0.66, 0, 0.66]) S.bar([x + dx, -0.55, PAN_BASE], [x + dx, 0.55, PAN_BASE], 0.05);
  const arm = pen('#7c3a30', 0.5, 0.3, KIND.panto);
  const b = PAN_BASE;
  S.use(arm);
  const knee = [x - 1.05, 0, b + 0.5];
  S.pipe([[x + 0.5, 0, b + 0.05], knee], 0.045, 8);
  S.pipe(
    [
      [x + 0.3, 0, b + 0.02],
      [x - 0.98, 0, b + 0.42],
    ],
    0.018,
    5,
  );
  for (const s of [1, -1])
    S.pipe(
      [
        [knee[0], s * 0.06, knee[2]],
        [x + 0.32, s * 0.42, b + 0.93],
      ],
      0.024,
      6,
    );
  S.pipe(
    [
      [x + 0.32, -0.46, b + 0.93],
      [x + 0.32, 0.46, b + 0.93],
    ],
    0.02,
    6,
  );
  // the head: two carbon strips on a bow with horns bent down at both ends
  const bow = (dx) => [
    [x + 0.32 + dx, -0.99, b + 0.72],
    [x + 0.32 + dx, -0.92, b + 0.86],
    [x + 0.32 + dx, -0.8, b + 0.955],
    [x + 0.32 + dx, -0.6, b + 0.985],
    [x + 0.32 + dx, 0.6, b + 0.985],
    [x + 0.32 + dx, 0.8, b + 0.955],
    [x + 0.32 + dx, 0.92, b + 0.86],
    [x + 0.32 + dx, 0.99, b + 0.72],
  ];
  S.use(pen('#a9a59c', 0.4, 0.6, KIND.panto));
  for (const dx of [-0.16, 0.16]) S.pipe(bow(dx), 0.016, fine === 2 ? 6 : 4);
  S.use(pen('#1c1c1d', 0.5, 0.2, KIND.panto));
  for (const dx of [-0.16, 0.16]) S.box(x + 0.32 + dx, 0, b + 0.98, 0.045, 1.12, 0.02);
  S.use(arm);
  for (const y of [-0.42, 0.42]) S.bar([x + 0.14, y, b + 0.95], [x + 0.5, y, b + 0.95], 0.024);
}
/** transformer cable, breaker, surge arrester and the high-voltage bar on its insulators */
function highVoltage(ctx, x) {
  const { S, fine } = ctx;
  const z = TOP + 0.3;
  for (const dx of [0, 1.0, 2.0]) insulator(S, x - dx, 0.35, TOP - 0.03, 0.32, 0.06);
  S.use(COPPER);
  S.pipe(
    [
      [x + 0.6, 0.35, PAN_BASE + 0.02],
      [x, 0.35, z],
      [x - 2.0, 0.35, z],
    ],
    0.016,
    6,
  );
  S.use(GREY);
  S.box(x - 1.2, -0.42, TOP - 0.04, 0.85, 0.5, 0.22, 0.03);
  insulator(S, x - 1.2, -0.42, TOP + 0.18, 0.3, 0.08);
  insulator(S, x - 2.3, -0.3, TOP - 0.04, 0.42, 0.07);
  if (fine < 2) return;
  S.use(COPPER);
  S.pipe(
    [
      [x - 1.2, -0.42, TOP + 0.48],
      [x - 1.2, 0, TOP + 0.5],
      [x - 1.0, 0.35, z],
    ],
    0.014,
    5,
  );
}
/** braking resistors of the direct-current motor coaches: open grids in a frame */
function resistors(S, x, fine) {
  S.use(DARK);
  S.box(x, 0, TOP - 0.02, 2.6, 1.3, 0.06);
  S.box(x, 0, TOP + 0.36, 2.6, 1.3, 0.03);
  for (const s of [1, -1]) for (const o of [-1.25, 0, 1.25]) S.box(x + o, s * 0.62, TOP + 0.04, 0.05, 0.05, 0.33);
  S.use(pen('#6b5a4c', 0.7, 0.4));
  const n = fine === 2 ? 18 : 5;
  for (let k = 0; k < n; k++) S.box(x - 1.15 + (k * 2.3) / (n - 1), 0, TOP + 0.06, 0.03, 1.1, 0.28);
}

/** middle of the pantograph on a motor coach of body length H */
export const panX = (H) => -H / 2 + 2.6;

/** the whole roof from xa to xb */
export function roof(ctx, xa, xb) {
  const { S, st, r, part, H, fine } = ctx;
  sheet(ctx, xa, xb);
  if (!fine) {
    if (part === 'motor' && r.kind === 'emu') pantographFar(ctx);
    return;
  }
  if (r.kind === 'loco') {
    if (st.side === 'lhb') for (const x of [-H / 2 + 2.4, H / 2 - 2.4]) (S.use(GREY), S.box(x, 0, TOP - 0.2, 2.6, 1.9, 0.26, 0.05));
    return;
  }
  const motor = part === 'motor';
  const px = panX(H);
  ctx.clear = (x) => motor && x < px + 3.1;
  if (r.ac) for (const x of motor ? [1.6, 6.4] : [xa + 3.6, xb - 3.6]) cooler(S, x, st, fine);
  else ventilators(ctx, xa, xb);
  if (!motor) return;
  pantograph(ctx, px);
  highVoltage(ctx, px + 3.3);
  if (st.side === 'two') resistors(S, 6.2, fine);
}
function pantographFar({ S, H }) {
  const x = panX(H);
  S.use(pen('#5a3630', 0.6, 0.2, KIND.panto));
  S.bar([x + 0.5, 0, PAN_BASE], [x - 1.05, 0, PAN_BASE + 0.5], 0.07);
  S.bar([x - 1.05, 0, PAN_BASE + 0.5], [x + 0.32, 0, PAN_BASE + 0.93], 0.06);
  S.bar([x + 0.32, -0.95, PAN_BASE + 0.98], [x + 0.32, 0.95, PAN_BASE + 0.98], 0.05);
}
