// What makes each train a different train, beyond the paint names in sim/rakes.js: finish of the side, windows, the pattern of bands,
// doors, roof boxes and the drawing of the front. Trains that exist or have been shown are in looksReal.js; the ones here are guesses.
import { FAR, MASK, NOSE, PAINT, SATIN, WIN, chin, cheek, ends, lamp, ribbon } from './lookParts.js';
import { REAL, titagarh } from './looksReal.js';

/** what is written on a train unless its look says otherwise: the name of the metro on the side, no emblems */
const SHEET = { front: null, side: false, name: true, numberAt: 1.24 };

const GUESS = {
  // Titagarh builds these cars too and has shown only its train for Line 6: the same body, in the plainer paint one may expect
  bhiwandi: {
    ...titagarh,
    bands: [
      { c: 'accent', y: [0.7, 1.12] },
      { c: 'band', y: [1.12, 1.24] },
      { c: 'band', y: [3.0, 3.24] },
      { c: 'accent', y: [0.7, 3.4], x: [8.94, FAR], who: 'cab' },
      { c: 'band', y: [0.7, 3.4], x: [8.86, 8.98], slant: -0.3, who: 'cab' },
    ],
    front: {
      ...titagarh.front,
      panels: [chin('accent', 3.9), { c: 'band', line: 0.06, pts: [[-0.1, 1.11], [0.8, 1.11], [1.44, 1.22], [1.55, 1.6], [1.54, 2.4], [1.4, 2.95], [1.1, 3.22], [-0.1, 3.26]] }], // prettier-ignore
    },
  },
  gold: {
    finish: { ...PAINT, metal: 0.3, rough: 0.24 },
    win: { ...WIN, n: 3, r: 0.2, gap: 0.26, y0: 1.98, y1: 2.94 },
    bands: [
      { c: 'band', y: [1.5, 1.72], f: [0.7, 1.24], r: [3.2, 9.8] },
      { c: 'accent', y: [1.42, 1.46], f: [0.6, 0.64], r: [3.2, 9.8] },
      { c: 'accent', y: [0.7, 0.98] },
      { c: 'band', y: [3.06, 3.2], f: [3.12, 3.2], r: [6, 9] },
    ],
    door: { style: 'round' },
    front: { mask: MASK.drop, panels: [chin('band', 1.24), chin('accent', 0.98)], lamp: lamp([1.12, 1.5], 0.6, 0.32, { thin: 0.036 }) },
    roof: { ac: 'fair' },
    skirt: true,
    coupler: 'hatch',
  },
  gaimukh: {
    finish: { ...SATIN, ribs: [1.12, 1.78, 0.055] },
    win: { ...WIN, n: 2, r: 0.06, gap: 0.4 },
    bands: [
      { c: 'band', y: [1.86, 3.2], x: [-8.7, 8.7] },
      { c: 'accent', y: [0.7, 1.08] },
      { c: 'accent', y: [1.8, 1.85] },
    ],
    door: { style: 'split' },
    front: {
      mask: MASK.hex,
      panels: [
        chin('accent', 1.08),
        cheek('band', 1.86, 3.9, 1.35, 0.2),
        {
          c: 'band',
          sharp: true,
          pts: [
            [-0.1, 3.4],
            [1.9, 3.4],
            [1.9, 3.9],
            [-0.1, 3.9],
          ],
        },
      ],
      lamp: lamp([1.16, 1.36], 0.115),
    },
    roof: { ac: 'low' },
  },
  gateway: {
    ink: { name: '#ffffff', number: '#ffffff' },
    finish: PAINT,
    win: { ...WIN, n: 1, r: 0.12 },
    bands: [
      ribbon('front', 1.86, 3.06),
      { c: 'band', y: [0.7, 1.72], f: [0.7, 1.84], r: [7, 9] },
      { c: 'accent', y: [1.755, 1.81], f: [1.86, 1.9], r: [7, 9] },
      { c: 'accent', y: [3.1, 3.135] },
    ],
    door: { style: 'tall', edge: 'accent' },
    front: {
      number: false,
      mask: MASK.bladeSlim,
      panels: [
        {
          c: 'band',
          pts: [
            [0, 0.4],
            [3.6, 0.4],
            [3.6, 1.86],
            [2.0, 1.86],
            [1.2, 3.3],
            [1.1, 3.9],
            [0, 3.9],
          ],
        },
      ],
      lamp: lamp([0.98, 1.4], 0.5, 0.95, { bar: 1 }),
    },
    roof: { ac: 'low' },
    skirt: true,
  },
  taloja: {
    finish: { ...PAINT, metal: 0.25 },
    win: { ...WIN, n: 2, r: 0.18, gap: 0.22 },
    bands: [
      { c: 'accent', y: [0.7, 1.12], f: [0.7, 1.5], r: [5.4, 9.6] },
      { c: 'band', y: [1.18, 1.34], f: [1.6, 2.2], r: [5.4, 9.6] },
      { c: 'band', y: [1.42, 1.46], f: [2.36, 2.44], r: [5.4, 9.6] },
      { c: 'accent', y: [3.06, 3.2] },
    ],
    door: { style: 'round', edge: 'band' },
    front: {
      mask: MASK.oval,
      panels: [
        chin('accent', 1.5, 2.6),
        {
          c: 'band',
          pts: [
            [0, 1.5],
            [1.2, 1.5],
            [1.9, 1.62],
            [3.6, 1.6],
            [3.6, 2.2],
            [2.0, 1.86],
            [1.2, 1.62],
            [0, 1.6],
          ],
        },
      ],
      lamp: lamp([0.98, 1.34], 0.42, 0.24),
    },
    roof: { ac: 'round' },
  },
  virar: {
    finish: { ...SATIN, ribs: [0, 0, 1] },
    win: { ...WIN, n: 1, r: 0.16 },
    bands: [
      ribbon('front', 1.88, 3.04),
      ...[0, 1, 2, 3].map((i) => ends(i % 2 ? 'accent' : 'band', 4.3 + i * 0.44, 4.62 + i * 0.44 - i * 0.05, 0.7, [0.7, 1.86])),
      { c: 'band', y: [0.7, 1.86], x: [8.9, FAR], slant: 0.7, both: true },
      { c: 'accent', y: [3.08, 3.12] },
    ],
    door: { style: 'tall' },
    front: {
      mask: MASK.visor,
      panels: [
        chin('band', 3.9),
        {
          c: 'accent',
          pts: [
            [0, 0.92],
            [1.2, 0.92],
            [3.6, 1.2],
            [3.6, 1.26],
            [1.2, 0.99],
            [0, 0.99],
          ],
        },
      ],
      lamp: lamp([1.16, 1.42], 0.13),
    },
    roof: { ac: 'round' },
  },
  badlapur: {
    finish: { ...PAINT, metal: 0.3 },
    win: { ...WIN, n: 2, r: 0.2, gap: 0.14 },
    bands: [
      ribbon('accent', 1.88, 3.04),
      { c: 'band', y: [3.07, 3.4], f: [0.98, 3.4], r: [4.4, 9.4] },
      { c: '#efc3e2', y: [3.02, 3.05], f: [0.86, 0.93], r: [4.4, 9.4] },
      { c: 'accent', y: [0.7, 0.9] },
    ],
    door: { style: 'round' },
    front: { number: false, mask: MASK.dropWide, panels: [chin('band', 3.9), chin('accent', 0.9)], lamp: lamp([0, 1.36], 1.24, 0, { bend: 0.36, thin: 0.03 }) },
    roof: { ac: 'fair' },
    coupler: 'hatch',
  },
};

/** how far the train may lean its front back for its shape: the `slope` of the rake, metres per metre of height */
export const lookOf = (rake) => {
  const own = REAL[rake.id] ?? GUESS[rake.id] ?? REAL.bemlY;
  const nose = NOSE[rake.nose.shape];
  return { skirt: false, coupler: 'open', ...own, nose: { ...nose, ...own.nose, slope: rake.nose.slope }, sheet: { ...SHEET, ...own.sheet } };
};
/** a paint name of the rake, or a colour as it stands */
export const colourOf = (rake, name) => rake.paint[name] ?? name;
