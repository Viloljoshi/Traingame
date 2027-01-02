// What the map does not say about the station tracks: which rails are reversing tracks, bays and home platforms, and their numbers.
// Sources: Wikipedia station articles, etrain.info schedule pages, satellite views and the user's own knowledge; see README.
import * as HARBOUR from './harbour/stations.mjs';

/** the same rails as a running line, but signalled for trains leaving the other way as well */
export const SHARED = {
  CSMT: { 3: 'C_DS', 4: 'C_US', 5: 'C_DF', 7: 'C_UF' },
  CCG: { 1: 'W_DS', 2: 'W_US', 3: 'W_DF', 4: 'W_UF' },
  VR: { 2: 'W_DS', 3: 'W_US' },
};
/** separate tracks: platform number, metres along the line from the station centre, metres to the right of the down fast (or down slow) line */
const TRACED_MAIN = {
  CSMT: [
    ['6', 0, 8],
    ['8', 0, 44],
    ['9', 0, 56],
  ],
  PR: [['2', 0, -19]],
  DR: [
    ['11', 0, 1],
    ['13', 354, 17],
    ['14', 354, 32],
  ],
  CLA: [
    ['2', 0, -24],
    ['3', 0, -20],
  ],
  TNA: [
    ['1', -195, -42],
    ['3', 0, -22],
  ],
  DI: [['1', 0, -31]],
  KYN: [
    ['1', -220, -39],
    ['1A', -250, -27],
    ['6', 0, 23],
    ['7', 0, 39],
  ],
  ABH: [['2', 0, 0]],
  BUD: [['1', 0, -12]],
  KJT: [
    ['1', -195, -4],
    ['2', -105, 9],
    ['3', -150, 31],
  ],
  KHPI: [
    ['1', -110, 12],
    ['2', -110, 25],
  ],
  TLA: [
    ['1', 0, 3],
    ['3', 0, 22],
  ],
  DDR: [['5', 0, 12]],
  MMCT: [
    ['M1', 200, 7],
    ['M2', 200, 25],
    ['M4', 200, 49],
  ],
  BA: [['2', 0, -19]],
  ADH: [
    ['4', 0, -20],
    ['8', 0, 19],
  ],
  GMN: [['2', 0, -37]],
  BVI: [
    ['2', -365, -25],
    ['6', 0, 6],
    ['8', 0, 27],
  ],
  BYR: [
    ['1', 0, -44],
    ['3', 100, -28],
  ],
  BSR: [['6', 0, 23]],
  VR: [['6', 0, 22]],
};
/** the separate tracks of all railways: those of the Harbour lines name the line they are measured from */
export const TRACED = Object.fromEntries(
  [...new Set([...Object.keys(TRACED_MAIN), ...Object.keys(HARBOUR.TRACED)])].map((code) => [code, [...(TRACED_MAIN[code] || []), ...(HARBOUR.TRACED[code] || [])]]),
);
/** platforms long enough for long-distance trains: metres before and after the stopping place, seen away from Mumbai */
export const MAIL_ENDS = {
  ...Object.fromEntries('CSMT9 CSMT10 CSMT11 CSMT12 CSMT13 DR13 DR14 MMCTM1 MMCTM2 MMCTM4'.split(' ').map((k) => [k, [155, 335]])),
  CSMT8: [155, 265], // its track runs into the up fast line 480 m from the buffers
};
/** the most coaches a long-distance platform holds, where that is less than the longest train has */
export const MOST_COACHES = { CSMT8: 17 };
/** loops that trains may enter and leave at several places: metres of track kept before and after the platform */
export const LONG = { KYN1: [340, 130], KYN6: [440, 440], KYN7: [440, 440], ...HARBOUR.LONG };
/** loops that go on towards Mumbai on the rails of a running line, so that trains can change over to them before the platforms beside them begin: the line, and metres from the stopping place */
export const ALONG = { KYN6: { on: 'C_D5', to: 740 }, KYN7: { on: 'C_U6', to: 740 } };
/** platform tracks that curve too much to be followed from a straight frame: traced from the bend of the line beside them, starting `seed` metres off it */
export const BENT = {
  CSMT: {
    10: { beside: 'C_DF', seed: [0, 100], slope: 0.2, to: 1300 },
    11: { beside: 'C_DF', seed: [0, 115], slope: 0.2, to: 1300 },
    12: { beside: 'C_DF', seed: [0, 120], slope: 0.2, to: 1300 },
    13: { beside: 'C_DF', seed: [0, 136], slope: 0.2, to: 1300 },
  },
};
/** running lines that take another platform than the straightest one: Ambernath's trains towards Badlapur stop at 1, the middle track is the home platform */
export const DETOUR = { ABH: { line: 'C_DF', seed: [0, -15] } };
/**
 * Where a running line has to be laid on another rail than the one traced for it. Kalyan 5 has a track of its own, the rail straight on
 * from Karjat leads to 6. Thane's up line runs along platform 4, away from the down line, all the way from the car shed. Dadar's down fast line
 * runs along platform 10; the track beside 11 is for trains that start there. Kasara's down line runs along platform 3; the track beside platform 4 is a separate one, 29 m away.
 */
export const SNAP = {
  KYN: [{ line: 'C_UF', seed: [0, 19.4], from: -340, to: 430, fade: 180 }],
  KSRA: [{ line: 'C_DS', seed: [0, -26.7], from: -400, to: 180, fade: 0 }],
  TNA: [{ line: 'C_US', beside: 'C_DS', seed: [0, 18.4], from: -1300, to: 400, fade: 120 }],
  DR: [{ line: 'C_DF', seed: [0, -11], from: -400, to: 430, fade: 120 }],
};
/** the 5th and 6th lines end before Kalyan's platforms: beyond this distance from the station centre their trains run through 6 or 7 */
export const FIFTH_ENDS = -330;
/** platform numbers read from other sources, where the map has none */
const KNOWN_MAIN = {
  ADH: { W_D5: '8' },
  TNA: { C_DS: '2', C_US: '4', C_DF: '5', C_UF: '6', C_D5: '7', C_U6: '8' },
  KYN: { C_DS: '2', C_US: '3', C_DF: '4', C_UF: '5' },
  DI: { C_DS: '2', C_US: '3', C_DF: '4', C_UF: '5' },
  ABH: { C_DF: '1', C_UF: '3' },
  VR: { W_DS: '2', W_US: '3', W_DF: '4', W_UF: '5' },
  CLA: { C_US: '4' },
  VLP: { W_DS: '3', W_US: '4' },
  RMAR: { W_DS: '3', W_US: '4' },
  GMN: { W_DS: '3' },
  MBQ: { C_DS: '1', C_US: '2', C_DF: '3', C_UF: '4' },
  MRU: { W_DS: '1', W_US: '2' },
  MDD: { W_DS: '1', W_US: '2', W_DF: '3', W_UF: '4' },
  KILE: { W_DS: '1', W_US: '2', W_DF: '3', W_UF: '4' },
  NSP: { W_DS: '1', W_US: '2', W_DF: '3', W_UF: '4' },
  GTR: { W_DS: '1' },
  KLVA: { C_DF: '3' },
  KSRA: { C_DS: '3', C_US: '4' },
  BYR: { W_US: '4' },
  DR: { C_DF: '10' },
  LWJ: { C_DF: '1', C_UF: '1' },
};
export const KNOWN = Object.fromEntries(
  [...new Set([...Object.keys(KNOWN_MAIN), ...Object.keys(HARBOUR.KNOWN)])].map((code) => [code, { ...KNOWN_MAIN[code], ...HARBOUR.KNOWN[code] }]),
);
/** stations whose platforms are drawn from end to end and as wide as the map has them, also where no train of ours reaches */
export const AS_MAPPED = new Set(['KYN']);
/** which end stops at a buffer, where the map does not show it: 1 the end away from Mumbai */
export const BAY = { TNA1: 1, TNA3: 0, KHPI1: 1, KHPI2: 1, BYR3: 1, BVI2: 1, CSMT6: -1, KYN6: 0, KYN7: 0, ABH2: 0, ...HARBOUR.BAY };
/** Andheri 8 is the 5th line itself */
export const NOT_A_LOOP = new Set(['ADH8']);
/**
 * Platforms missing from the map, read from satellite pictures: the tracks on their left and right, their numbers, and how far they reach
 * along the line from the station centre. A platform with one track only needs its width.
 */
export const UNMAPPED = {
  ...HARBOUR.UNMAPPED,
  BA: [...HARBOUR.UNMAPPED.BA, { left: 'W_D_BA2', right: 'W_US', refs: ['2', '3'], u: [-130, 134] }, { left: 'W_DF', right: 'W_UF', refs: ['4', '5'], u: [-276, 82] }],
  CLA: [{ left: 'C_D_CLA3', right: 'C_US', refs: ['3', '4'], u: [-224, 146] }],
  GTR: [{ right: 'W_DS', width: 6, refs: ['1'], u: [-145, 157] }],
  BVI: [{ right: 'W_D_BVI2', width: 6, refs: ['2'], u: [-515, -211] }],
  KILE: [{ right: 'W_DS', width: 6, refs: ['1'], u: [-106, 263] }],
  CSMT: [{ left: 'C_D_CSMT12', right: 'C_D_CSMT13', refs: ['12', '13'], u: [-20, 320] }],
  SION: [{ left: 'C_UF', width: 5, refs: ['4'], u: [-6, 262] }],
};
/** drawn on the map as two strips side by side, or a few metres away from its rail: one island between these two tracks */
export const ISLAND = { KE: ['C_DS', 'C_US', '1', '2'] };
/** running lines without a platform: trains really call on a loop beside them, or nowhere */
export const NO_PLATFORM = { TLA: ['C_DS'], KJT: ['C_DF', 'C_UF'], KHPI: ['C_DF', 'C_UF'], CRD: ['C_DF'], GC: ['C_U6'], BND: ['C_U6'] };
/** the lines end at these platforms, so their place along the track is already exact */
export const TERMINI = new Set(['CSMT', 'CCG', 'KHPI', 'KSRA', 'VR']);
