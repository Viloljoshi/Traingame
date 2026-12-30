// The looks of trains that run, have been delivered or have been shown by their makers, drawn after photographs and the makers' own pictures.
// Lines whose trains are one fleet in reality share one look here. The pictures are named beside each train.
import { FAR, NOSE, PAINT, SATIN, STEEL, WIN, lamp } from './lookParts.js';

const WHOLE = [0.7, 3.2];
const PLAIN = [0, 0, 1]; // no ribs in the sheets

/**
 * CRRC Nanjing Puzhen, Line 1: bare steel, a smooth silver nose with a black oval in a magenta surround, and a mosaic of colours beside each doorway.
 * https://en.wikipedia.org/wiki/Line_1_(Mumbai_Metro)
 */
const crrc = {
  finish: { ...STEEL, ribs: PLAIN, rough: 0.34 },
  win: { ...WIN, n: 1, r: 0.15, y0: 2.02, y1: 2.86, side: 0.95 },
  bands: [
    { c: '#bfc5c8', y: [0.7, 3.4], x: [9.0, FAR], who: 'cab', rough: 0.24 }, // the moulded front is painted silver
  ],
  door: {
    style: 'round',
    mosaic: [
      ['#c2329b', '#e2304a', '#f2a33a', '#f3c21d', '#7a3b98'],
      ['#e2304a', '#c2329b', '#7a3b98', '#f2873a', '#d8208a'],
      ['#c9d52f', '#f3a51d', '#7fbf3f', '#f3dc3a', '#5aa845'],
      ['#2fa3dc', '#7fd0ee', '#2c6fc0', '#58c3d8', '#1e4fa0'],
    ],
  },
  saloon: { seat: 0.85, back: 0.85, handle: '#8d9296', tag: '#e8dc2a', ring: true },
  front: {
    mask: [
      [0, 1.66],
      [0.55, 1.68],
      [1.02, 1.9],
      [1.3, 2.35],
      [1.34, 2.85],
      [1.12, 3.3],
      [0.7, 3.52],
      [0, 3.55],
    ],
    panels: [
      {
        c: 'band',
        pts: [
          [0, 0.72],
          [0.98, 0.72],
          [1.0, 1.2],
          [0.98, 1.62],
          [1.3, 2.0],
          [1.5, 2.55],
          [1.44, 3.05],
          [1.2, 3.45],
          [0.7, 3.66],
          [0, 3.68],
        ],
      },
    ],
    over: [
      // the door of the cab with its window and grab rails
      { side: true, line: 0.02, c: '#4a5054', pts: [[0.06, 1.12], [0.06, 2.98], [0.62, 2.98], [0.62, 1.12], [0.06, 1.12]] }, // prettier-ignore
      { side: true, soft: true, glass: true, c: '#0b0e10', pts: [[0.2, 1.95], [0.5, 1.95], [0.5, 2.86], [0.2, 2.86]] }, // prettier-ignore
      { side: true, line: 0.035, c: '#eef1f2', pts: [[0.72, 1.4], [0.72, 2.4]] }, // prettier-ignore
      { side: true, line: 0.02, c: '#eef1f2', pts: [[-0.02, 1.4], [-0.02, 2.4]] }, // prettier-ignore
      { c: '#3b4045', sharp: true, pts: [[-0.1, 0.4], [3.6, 0.4], [3.6, 0.72], [-0.1, 0.72]] }, // prettier-ignore
    ],
    lamp: lamp([1.13, 1.4], 0.075),
    brow: { y: 3.44, r: [0.12, 0.04], x: 0 },
    number: false,
  },
  nose: { len: 1.85, screen: { ...NOSE.round.screen, yb: 1.98, yt: 2.94, zb: 0.86, zt: 0.98 } },
  roof: { ac: 'round' },
  sheet: { front: { kind: 'word', text: 'Mumbai Metro', c: '#ffffff', y: 1.3, w: 0.62, h: 0.13 }, side: false, name: false, numberAt: 3.0 },
};

/**
 * BEML, one order for lines 2A, 2B, 7 and their extensions: deep blue all over, with a frame in the colour of the line (yellow or red) that comes down
 * the corner of the cab and runs along the sill, a white panel above it, a black upper front of three panes and slanting clusters of LED lamps.
 * https://themetrorailguy.com/2021/01/15/mumbai-metro-line-2s-1st-beml-train-gets-ready-for-delivery/
 * https://commons.wikimedia.org/wiki/File:Mumbai_Metro_at_Gundavali_Station.jpg and, in red, https://themetrorailguy.com/?p=31809
 */
const beml = {
  finish: { ...PAINT, rough: 0.24 },
  win: { ...WIN, n: 1, r: 0.12, y0: 2.0, y1: 2.88, side: 0.72 },
  bands: [
    { c: 'accent', y: [1.3, 1.8], x: [-FAR, 9.08], slant: -0.5, who: 'cab' },
    { c: 'accent', y: [1.3, 1.8], who: 'mid' },
    { c: 'band', y: [1.1, 1.3] },
    { c: 'band', y: [3.0, 3.24] },
  ],
  door: { style: 'tall', painted: true, post: '#15171b' },
  saloon: { seat: 0.6, back: 0.6, handle: '#d8412c' },
  front: {
    mask: [
      [0, 1.7],
      [0.7, 1.72],
      [1.25, 1.84],
      [1.56, 1.98],
      [1.62, 2.5],
      [1.56, 3.02],
      [1.4, 3.3],
      [1.4, 3.9],
      [0, 3.9],
    ],
    panels: [
      { c: 'body', sharp: true, pts: [[-0.1, 0.4], [3.6, 0.4], [3.6, 3.24], [-0.1, 3.24]] }, // prettier-ignore
      { c: '#23262b', sharp: true, pts: [[-0.1, 3.22], [3.6, 3.22], [3.6, 3.9], [-0.1, 3.9]] }, // prettier-ignore
      { c: 'band', line: 0.17, pts: [[1.56, 3.12], [1.71, 2.98], [1.71, 2.0], [1.75, 1.78], [1.62, 1.34], [1.32, 1.02], [1.04, 0.99]] }, // prettier-ignore
      { c: 'band', line: 0.2, pts: [[1.75, 1.9], [1.9, 1.5], [2.12, 1.22], [2.5, 1.2], [3.6, 1.2]] }, // prettier-ignore
      { c: 'band', line: 0.24, pts: [[1.52, 3.12], [2.0, 3.12], [3.6, 3.12]] }, // prettier-ignore
    ],
    over: [
      { c: '#0b0c0f', glass: true, sharp: true, pts: [[1.0, 1.1], [1.26, 1.1], [1.58, 1.42], [1.64, 1.86], [1.46, 1.88], [1.16, 1.5]] }, // prettier-ignore
      { side: true, soft: true, glass: true, c: '#0a0c0f', pts: [[0.12, 1.9], [0.34, 1.9], [0.34, 2.78], [0.12, 2.78]] }, // prettier-ignore
      { c: '#17191d', sharp: true, pts: [[-0.1, 0.4], [3.6, 0.4], [3.6, 0.6], [-0.1, 0.6]] }, // prettier-ignore
    ],
    lamp: lamp([1.32, 1.36], 0.56, 0.98),
    brow: { y: 3.46, r: [0.1, 0.05], x: 0 },
    number: false,
  },
  nose: { posts: [-0.44, 0.44], screen: { ...NOSE.visor.screen, yb: 1.98, yt: 2.88, zb: 1.24, zt: 1.14, kb: 0.0 } },
  roof: { ac: 'low' },
  sheet: {
    front: { kind: 'bars', c: ['#f2f5f6', '#35a34a'], y: 1.38, w: 0.86, h: 0.27 },
    side: { kind: 'bars', c: ['#2b46b0', '#35a34a'], y: 1.55, w: 0.5, h: 0.26 },
    name: false,
  },
};

/**
 * Alstom, Line 3: bare steel sides, a turquoise band under the roof that comes down as the whole frame of the front, a champagne panel with a pattern of
 * scales behind the cab, a black middle with an off-centre emergency door, round lamps sunk into the cheeks.
 * https://commons.wikimedia.org/wiki/File:Metro_Line_3_Rake_at_Aarey_Metro_Station.jpg and Metro_Line_3_Rake_Interior.jpg
 */
const aqua = {
  finish: { ...STEEL, ribs: PLAIN, rough: 0.4 },
  win: { ...WIN, n: 1, r: 0.08, y0: 2.02, y1: 2.84, side: 0.95 },
  bands: [{ c: 'band', y: [2.92, 3.24] }],
  door: { style: 'tall', label: 'band' },
  saloon: { seat: 0.55, back: 0.55, handle: '#e3cd96', post: '#2bb5ae', wall: '#d6cbc6' },
  front: {
    mask: [
      [0, 0.9],
      [0.62, 0.9],
      [0.62, 1.35],
      [0.84, 1.64],
      [1.2, 2.1],
      [1.4, 2.7],
      [1.46, 3.12],
      [1.5, 3.4],
      [1.4, 3.9],
      [0, 3.9],
    ],
    panels: [
      { c: 'band', sharp: true, pts: [[-0.1, 0.4], [3.6, 0.4], [3.6, 3.24], [-0.1, 3.9]] }, // prettier-ignore
      { c: 'front', sharp: true, pts: [[-0.1, 3.24], [3.6, 3.24], [3.6, 3.9], [-0.1, 3.9]] }, // prettier-ignore
      { side: true, soft: true, c: '#d9c5ae', pts: [[-0.6, 1.12], [0.62, 1.12], [1.12, 1.5], [1.06, 2.2], [0.72, 2.86], [-0.6, 2.98]] }, // prettier-ignore
      { side: true, scales: 'band', d: [0, 0.5], y: [1.14, 2.96] },
    ],
    over: [
      { side: true, soft: true, glass: true, c: '#0c0f12', pts: [[0.02, 2.92], [0.5, 2.9], [0.68, 2.58], [0.38, 2.58], [0.1, 2.74]] }, // prettier-ignore
      { side: true, soft: true, c: '#1a1d1f', pts: [[-0.4, 1.6], [0.42, 1.6], [0.52, 1.78], [0.46, 1.94], [-0.4, 1.94]] }, // prettier-ignore
      { side: true, soft: true, c: '#158f90', pts: [[-0.4, 1.64], [0.38, 1.64], [0.46, 1.78], [0.41, 1.9], [-0.4, 1.9]] }, // prettier-ignore
      { side: true, line: 0.012, c: '#2a2c2e', pts: [[0.54, 1.12], [0.54, 2.98]] }, // prettier-ignore
      { side: true, line: 0.012, c: '#2a2c2e', pts: [[0, 1.12], [1.05, 1.12]] }, // prettier-ignore
      { c: '#24282b', sharp: true, pts: [[-0.1, 0.4], [0.62, 0.4], [0.56, 0.98], [-0.1, 0.98]] }, // prettier-ignore
    ],
    lamp: lamp([0.98, 1.36], 0.115),
    number: false,
  },
  nose: { posts: [-0.2], screen: { ...NOSE.blade.screen, yb: 1.84, zb: 0.92, zt: 1.06 } },
  roof: { ac: 'low' },
  sheet: { front: { kind: 'star', c: ['#e2483c', '#2f6fc4', '#3cab54'], y: 1.42, w: 0.3, h: 0.36 }, side: false, name: false, numberAt: 3.1 },
};

/**
 * Alstom Metropolis for lines 4 and 4A, shown at Sri City on 14 October 2026: silver sides with a thin blue line, a green band under the roof whose end
 * sweeps down the black front to the lamp, and the slanting blue and green bars of the authority written large over the first doorway.
 * https://www.timeout.com/mumbai/news/mumbai-metro-green-line-gets-its-first-driverless-train-connecting-thane-wadala-corridor-101626
 * https://commons.wikimedia.org/wiki/File:Line_4_Alstom_Metropolis_rakes.jpg
 */
const metropolis = {
  finish: { ...SATIN, rough: 0.34 },
  win: { ...WIN, n: 1, r: 0.09, y0: 1.98, y1: 2.84, side: 0.72 },
  bands: [
    { c: 'accent', y: [1.82, 1.865] },
    { c: 'body', y: WHOLE, x: [6.98, FAR], who: 'cab', rough: 0.3 },
    { c: 'accent', y: WHOLE, x: [8.98, 9.66], slant: -0.5, who: 'cab' },
    { c: 'band', y: WHOLE, x: [8.5, 8.98], slant: -0.5, who: 'cab' },
    { c: 'accent', y: WHOLE, x: [7.62, 8.3], slant: -0.5, who: 'cab' },
    { c: 'band', y: WHOLE, x: [6.98, 7.44], who: 'cab' },
    { c: 'band', y: [2.96, 3.24] },
    { c: '#08090b', y: [1.96, 2.8], x: [8.86, 9.1], who: 'cab', rough: 0.1 }, // window of the cab
  ],
  door: { style: 'tall', painted: true, post: '#1c1e22' },
  front: {
    mask: [
      [0, 0.4],
      [3.6, 0.4],
      [3.6, 3.9],
      [0, 3.9],
    ],
    square: true,
    panels: [],
    over: [
      // what lies behind the slanting edge of the black: the first blue bar runs on to it
      { side: true, sharp: true, c: 'accent', pts: [[-0.6, 0.4], [0.98, 0.4], [0.86, 0.7], [-0.16, 2.96], [-0.6, 2.96]] }, // prettier-ignore
      { side: true, sharp: true, c: 'band', pts: [[-0.6, 0.4], [0.54, 0.4], [0, 1.48], [-0.6, 1.48]] }, // prettier-ignore
      { sharp: true, c: 'band', pts: [[1.66, 3.3], [1.5, 2.95], [1.42, 2.5], [1.3, 2.1], [1.1, 1.72], [1.02, 1.3], [1.055, 1.3], [1.14, 1.7], [1.36, 2.08], [1.52, 2.45], [1.72, 2.76], [2.1, 2.96], [3.6, 2.96], [3.6, 3.24], [2.1, 3.3]] }, // prettier-ignore
      { sharp: true, c: '#3a3e45', pts: [[-0.1, 1.02], [1.5, 1.02], [1.7, 1.06], [1.5, 0.98], [-0.1, 0.98]] }, // prettier-ignore
    ],
    lamp: lamp([1.2, 1.42], 0.1),
    brow: { y: 3.44, r: [0.17, 0.075], x: 0.98 },
    number: false,
  },
  nose: { posts: [-0.46, 0.46], screen: { ...NOSE.wedge.screen, yb: 1.98, zb: 1.16, zt: 1.02, kb: 0.02 } },
  roof: { ac: 'box' },
  sheet: {
    front: { kind: 'bars', c: ['#4a5fe0', '#3fcf6a'], y: 1.42, w: 0.52, h: 0.26 },
    side: { kind: 'bars', c: ['#2f6fd0', '#2fae8a'], y: 1.46, w: 0.24, h: 0.16 },
    name: false,
  },
};

/**
 * Titagarh, as its maker shows the train of Line 6 (number D6A001): satin steel between orange bands edged in green and blue, an all-orange cab,
 * a black face down to the bumper with pairs of round lamps. https://titagarh.in/project/mumbai-metro
 */
export const titagarh = {
  finish: { ...SATIN, rough: 0.36 },
  win: { ...WIN, n: 1, r: 0.1, y0: 2.0, y1: 2.84, side: 0.8 },
  bands: [
    { c: 'band', y: [0.7, 3.4], x: [8.94, FAR], who: 'cab' },
    { c: 'band', y: [0.7, 1.12] },
    { c: 'accent', y: [1.12, 1.15] },
    { c: '#36c46e', y: [1.15, 1.18] },
    { c: 'band', y: [3.0, 3.24] },
    { c: 'accent', y: [2.97, 3.0] },
    { c: '#36c46e', y: [2.94, 2.97] },
  ],
  door: { style: 'round', post: '#1d2024' },
  front: {
    mask: [
      [0, 1.12],
      [0.8, 1.12],
      [1.36, 1.2],
      [1.5, 1.42],
      [1.5, 2.2],
      [1.42, 2.8],
      [1.26, 3.12],
      [0.9, 3.2],
      [0, 3.22],
    ],
    panels: [
      { c: 'band', sharp: true, pts: [[-0.1, 0.4], [3.6, 0.4], [3.6, 3.9], [-0.1, 3.9]] }, // prettier-ignore
      { c: '#d9dde0', line: 0.05, pts: [[-0.1, 1.11], [0.8, 1.11], [1.44, 1.22], [1.52, 1.6], [1.51, 2.1]] }, // prettier-ignore
      { side: true, line: 0.03, c: 'accent', pts: [[-0.3, 1.135], [0.4, 1.12], [0.66, 0.92], [0.86, 0.4]] }, // prettier-ignore
      { side: true, line: 0.03, c: '#36c46e', pts: [[-0.3, 1.165], [0.42, 1.15], [0.69, 0.94], [0.9, 0.4]] }, // prettier-ignore
    ],
    over: [
      { c: '#15181c', glass: true, pts: [[0, 3.3], [0.62, 3.29], [0.74, 3.4], [0.6, 3.52], [0, 3.56]] }, // prettier-ignore
      { side: true, soft: true, glass: true, c: '#14171a', pts: [[0.16, 2.0], [0.4, 2.0], [0.4, 2.74], [0.16, 2.74]] }, // prettier-ignore
      { c: '#17191d', sharp: true, pts: [[-0.1, 0.4], [0.95, 0.4], [1.15, 1.02], [-0.1, 1.02]] }, // prettier-ignore
    ],
    lamp: lamp([1.08, 1.42], 0.085),
    brow: { y: 3.36, r: [0.14, 0.06], x: 1.04, lit: true },
    number: false,
  },
  nose: { n: 3.2, posts: [-0.5, 0.5], screen: { ...NOSE.round.screen, yb: 1.9, yt: 2.92, zb: 1.16, zt: 1.04, kb: 0, r: 0.12 } },
  roof: { ac: 'box' },
  sheet: {
    front: { kind: 'bars', c: ['#3f73e0', '#36c46e'], y: 1.5, w: 0.3, h: 0.14 },
    dest: { y: 3.36, w: 0.48 },
    side: { kind: 'bars', c: ['#2f6fd0', '#2fae5a'], y: 1.5, w: 0.3, h: 0.2 },
    name: false,
  },
};

/** by the id of the rake; trains of one fleet have one look */
export const REAL = {
  crrc,
  bemlY: beml,
  bemlB: beml,
  bemlR: beml,
  airportR: beml,
  bhayandar: beml,
  aqua,
  metropolis,
  ghodbunder: metropolis,
  titagarh,
};
