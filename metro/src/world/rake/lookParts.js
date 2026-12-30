// The parts from which the looks of the trains are put together: finishes, bands, noses, black masks, panels and lamps.
// Lengths in metres, heights above the rail, x in the frame of a car with its cab at +x.

/**
 * A band of paint along the side: heights `y` at the plain cars and `f` at the cab, changing over the stretch `r`; `x` limits it lengthwise
 * (`both`: the same at either end), `slant` leans those limits, `who` 'cab' or 'mid' keeps it to some cars, `rough` below 0.2 is black glass.
 * @typedef {{c: string, y: number[], f?: number[], r?: number[], x?: number[], slant?: number, both?: boolean, who?: 'cab'|'mid', rough?: number}} Band
 */
export const FAR = 99;
export const ribbon = (c = 'front', y0 = 1.86, y1 = 3.06) => ({ c, y: [y0, y1], rough: 0.12 });
export const ends = (c, x0, x1, slant = 0.35, y = [0.7, 3.2], who) => ({ c, y, x: [x0, x1], slant, both: true, who });

export const STEEL = { metal: 0.82, rough: 0.36, brushed: 1, ribs: [1.16, 1.8, 0.062] };
export const SATIN = { metal: 0.55, rough: 0.42, brushed: 0.5, ribs: [0, 0, 1] };
export const PAINT = { metal: 0.12, rough: 0.2, brushed: 0, ribs: [0, 0, 1] };

/** noses by shape; `len` is the most it may stand forward, `n` the squareness of its plan, `vee` how far it is pointed */
export const NOSE = {
  round: { len: 1.55, n: 2.5, vee: 0, tip: 1.3, bow: 1.5, under: 0.35, screen: { yb: 1.92, yt: 2.98, zb: 1.02, zt: 0.98, kb: -0.05, kt: 0.05, r: 0.17 } },
  visor: { len: 1.62, n: 3.3, vee: 0.03, tip: 1.42, bow: 1.12, under: 0.42, screen: { yb: 1.86, yt: 2.97, zb: 1.16, zt: 1.02, kb: 0.05, kt: 0.03, r: 0.12 } },
  wedge: { len: 1.95, n: 3.6, vee: 0.16, tip: 1.3, bow: 1.0, under: 0.3, screen: { yb: 1.84, yt: 2.95, zb: 1.08, zt: 0.94, kb: 0.1, kt: 0.02, r: 0.07 } },
  blade: { len: 2.12, n: 2.9, vee: 0.1, tip: 1.12, bow: 1.06, under: 0.22, screen: { yb: 1.72, yt: 2.96, zb: 0.9, zt: 1.02, kb: 0.16, kt: 0.03, r: 0.1 } },
  bullet: { len: 3.25, n: 2.15, vee: 0, tip: 1.18, bow: 1.45, under: 0.3, screen: { yb: 1.98, yt: 2.94, zb: 0.86, zt: 0.8, kb: 0.1, kt: 0.05, r: 0.2 } },
};

/**
 * Black masks and coloured panels of the front: points [across, height] of one half, outer edge from the bottom to the top;
 * across is measured along the surface from the middle, so it runs on round the corner to the side.
 */
export const MASK = {
  oval: [
    [0, 1.6],
    [0.7, 1.6],
    [1.22, 1.78],
    [1.5, 2.2],
    [1.52, 2.75],
    [1.36, 3.2],
    [1.0, 3.5],
    [0, 3.56],
  ],
  visor: [
    [0, 1.74],
    [1.1, 1.74],
    [1.7, 1.84],
    [2.35, 1.98],
    [2.52, 2.5],
    [2.36, 3.0],
    [1.5, 3.12],
    [1.2, 3.42],
    [0, 3.46],
  ],
  visorDeep: [
    [0, 1.5],
    [0.72, 1.5],
    [1.15, 1.78],
    [2.2, 1.95],
    [2.3, 2.45],
    [2.05, 3.02],
    [1.4, 3.14],
    [1.12, 3.42],
    [0, 3.46],
  ],
  hex: [
    [0, 1.32],
    [0.62, 1.32],
    [1.28, 1.72],
    [1.66, 2.3],
    [1.44, 3.08],
    [1.12, 3.5],
    [0, 3.56],
  ],
  shield: [
    [0, 1.02],
    [0.42, 1.02],
    [0.72, 1.4],
    [1.42, 1.82],
    [1.86, 2.5],
    [1.7, 3.1],
    [1.34, 3.62],
    [0, 3.66],
  ],
  blade: [
    [0, 0.72],
    [0.62, 0.72],
    [0.78, 1.15],
    [1.18, 1.6],
    [1.72, 2.2],
    [2.2, 2.86],
    [2.42, 3.2],
    [2.2, 3.5],
    [1.6, 3.9],
    [0, 3.9],
  ],
  bladeSlim: [
    [0, 0.72],
    [0.4, 0.72],
    [0.56, 1.2],
    [1.0, 1.66],
    [1.34, 2.2],
    [1.52, 2.9],
    [1.44, 3.3],
    [1.3, 3.9],
    [0, 3.9],
  ],
  drop: [
    [0, 1.66],
    [0.5, 1.68],
    [1.0, 1.86],
    [1.3, 2.2],
    [1.36, 2.7],
    [1.14, 3.2],
    [0.9, 3.9],
    [0, 3.9],
  ],
  dropWide: [
    [0, 1.5],
    [0.62, 1.52],
    [1.3, 1.8],
    [2.1, 2.1],
    [2.46, 2.5],
    [2.2, 2.9],
    [1.4, 3.16],
    [0.9, 3.9],
    [0, 3.9],
  ],
};
/** colour of the front up to `top`; one that runs on round the corner is level, to meet the band along the side */
export const chin = (c, top, out = 3.6) =>
  out >= 3
    ? {
        c,
        sharp: true,
        pts: [
          [-0.1, 0.4],
          [out, 0.4],
          [out, top],
          [-0.1, top],
        ],
      }
    : {
        c,
        pts: [
          [0, 0.4],
          [out, 0.4],
          [out, top * 0.72],
          [out * 0.72, top],
          [0, top],
        ],
      };
export const cheek = (c, y0, y1, from = 1.1, lean = 0.5) => ({
  c,
  sharp: true,
  pts: [
    [from, y0],
    [3.6, y0],
    [3.6, y1],
    [from + lean, y1],
  ],
});

/** lamps: `at` middle of the lamp on the right half, `tilt` in radians, `long` its length or radius */
export const lamp = (at, long, tilt = 0, more = {}) => ({ at, long, tilt, ...more });

export const WIN = { n: 2, y0: 1.95, y1: 2.98, r: 0.11, gap: 0.11, side: 0.3 };
