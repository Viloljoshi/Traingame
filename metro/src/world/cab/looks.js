// Six ways a metro cab is fitted out, chosen from the train: its nose tells the desk, its paint the colours, its mode whether there is a driver's room or an open saloon front.

/**
 * @typedef {Object} Look
 * @property {string} id
 * @property {number} off how far left of the middle the driver sits, m
 * @property {{flat: number, r: number, turn: number}} path half length of the straight part of the desk, radius and angle of its bend
 * @property {{half: number, soft: number}} hood half width of the raised part with the screens and how softly it falls to the sides
 * @property {Object} mid desk section in front of the driver, @property {Object} end the same at the sides (see desk.js)
 * @property {{kind: 'dmi'|'tcms'|'cctv', l: number, w: number}[]} screens l is metres to the right of the driver
 * @property {boolean} glassy one sheet of black glass over all screens, else a frame for each
 * @property {number} hand side of the traction handle: 1 right, -1 left
 * @property {'tee'|'ball'|'fist'} grip
 * @property {number} wipers one or two
 * @property {Object} tone colours
 */
const wide = (a, b, c, w = 0.262, gap = 0.285) => [a, b, c].map((kind, i) => ({ kind, l: (i - 1) * gap, w }));
const pair = (a, b, w = 0.285) => [a, b].map((kind, i) => ({ kind, l: (i - 0.5) * (w + 0.024), w }));

const TONES = {
  pale: {
    desk: '#b9bec0',
    top: '#3b4044',
    face: '#24282b',
    pad: '#1d1f21',
    shroud: '#1b1d1f',
    wall: '#cfd2d0',
    low: '#a9aeb0',
    pillar: '#53595d',
    ceiling: '#dcdedb',
    floor: '#4a4e51',
  },
  dark: {
    desk: '#3a4248',
    top: '#23282c',
    face: '#14181b',
    pad: '#111315',
    shroud: '#131517',
    wall: '#c4cbcd',
    low: '#7f8a8f',
    pillar: '#2c3237',
    ceiling: '#d6dadb',
    floor: '#3b4246',
  },
  stone: {
    desk: '#c7c3b8',
    top: '#5a5a57',
    face: '#2b2b2a',
    pad: '#26262a',
    shroud: '#202020',
    wall: '#dbd8ce',
    low: '#bdb9ae',
    pillar: '#6a6a66',
    ceiling: '#e2dfd6',
    floor: '#55534f',
  },
  white: {
    desk: '#dadedc',
    top: '#8d9594',
    face: '#191c1d',
    pad: '#33383a',
    shroud: '#1c1f20',
    wall: '#dfe2df',
    low: '#c9cecb',
    pillar: '#3a4042',
    ceiling: '#e6e8e5',
    floor: '#474d4e',
  },
  soft: {
    desk: '#cfd0d3',
    top: '#4d4e55',
    face: '#232329',
    pad: '#2a2a30',
    shroud: '#1d1d22',
    wall: '#dcdce0',
    low: '#bfc0c6',
    pillar: '#5b5b63',
    ceiling: '#e4e4e7',
    floor: '#4d4d54',
  },
  night: {
    desk: '#2a2723',
    top: '#1b1917',
    face: '#0f0e0d',
    pad: '#17130f',
    shroud: '#121110',
    wall: '#cdc6b8',
    low: '#5d5449',
    pillar: '#26231f',
    ceiling: '#ddd7ca',
    floor: '#3a342d',
  },
};
/** sections: edge height, depth of the work top, its rise, depth and height of the raised face, where the knee panel stands */
const LOOKS = {
  // CRRC: three framed screens in a gentle curve, grey-blue mouldings, handle on the left
  crrc: {
    path: { flat: 0.3, r: 1.5, turn: 0.34 },
    hood: { half: 0.66, soft: 0.2 },
    mid: { edge: 1.84, depth: 0.34, rise: 0.02, run: 0.16, top: 1.99, knee: 0.17, out: 0 },
    end: { edge: 1.83, depth: 0.34, rise: 0.01, run: 0.06, top: 1.865, knee: 0.12, out: -0.05 },
    screens: wide('tcms', 'dmi', 'cctv'),
    glassy: false,
    hand: -1,
    grip: 'fist',
    wipers: 2,
    tone: TONES.pale,
  },
  // Aqua: a dark cockpit that wraps round the driver, big flush glass
  aqua: {
    path: { flat: 0.34, r: 0.85, turn: 0.42 },
    hood: { half: 0.7, soft: 0.28 },
    mid: { edge: 1.83, depth: 0.33, rise: 0.025, run: 0.17, top: 1.99, knee: 0.2, out: 0 },
    end: { edge: 1.835, depth: 0.3, rise: 0.015, run: 0.05, top: 1.88, knee: 0.14, out: 0 },
    screens: wide('cctv', 'dmi', 'tcms', 0.272, 0.292),
    glassy: true,
    hand: 1,
    grip: 'tee',
    wipers: 1,
    tone: TONES.dark,
  },
  // BEML: a short stone-coloured console whose lid is folded forward, sills left and right
  beml: {
    path: { flat: 2, r: 1, turn: 0 },
    hood: { half: 0.62, soft: 0.1 },
    mid: { edge: 1.8, depth: 0.26, rise: 0.02, run: 0.15, top: 1.945, knee: 0.06, out: 0.1 },
    end: { edge: 1.68, depth: 0.12, rise: 0.005, run: 0.03, top: 1.69, knee: 0.03, out: 0.62 },
    screens: pair('dmi', 'tcms', 0.262),
    glassy: false,
    hand: 1,
    grip: 'ball',
    wipers: 2,
    lid: true,
    tone: TONES.stone,
  },
  // Metropolis: a white blade with one long strip of glass
  metropolis: {
    path: { flat: 0.5, r: 2.2, turn: 0.3 },
    hood: { half: 0.8, soft: 0.3 },
    mid: { edge: 1.79, depth: 0.25, rise: 0.015, run: 0.16, top: 1.935, knee: 0.16, out: 0.12 },
    end: { edge: 1.67, depth: 0.12, rise: 0.005, run: 0.03, top: 1.68, knee: 0.05, out: 0.6 },
    screens: wide('tcms', 'dmi', 'cctv', 0.27, 0.284),
    glassy: true,
    hand: 1,
    grip: 'tee',
    wipers: 1,
    lid: true,
    tone: TONES.white,
  },
  // rounded console with a coloured nosing
  petal: {
    path: { flat: 0.18, r: 2.4, turn: 0.12 },
    hood: { half: 0.6, soft: 0.34 },
    mid: { edge: 1.8, depth: 0.28, rise: 0.02, run: 0.15, top: 1.95, knee: 0.2, out: 0.08 },
    end: { edge: 1.68, depth: 0.14, rise: 0.005, run: 0.03, top: 1.69, knee: 0.05, out: 0.4 },
    screens: wide('dmi', 'tcms', 'cctv', 0.25, 0.27),
    glassy: false,
    hand: -1,
    grip: 'ball',
    wipers: 2,
    lid: true,
    tone: TONES.soft,
  },
  // express: low dark desk with metal trim, two very wide screens
  express: {
    path: { flat: 0.42, r: 1.3, turn: 0.6 },
    hood: { half: 0.78, soft: 0.26 },
    mid: { edge: 1.81, depth: 0.27, rise: 0.02, run: 0.17, top: 1.955, knee: 0.22, out: 0.06 },
    end: { edge: 1.7, depth: 0.18, rise: 0.005, run: 0.04, top: 1.715, knee: 0.08, out: 0.35 },
    screens: pair('dmi', 'tcms', 0.33),
    glassy: true,
    hand: -1,
    grip: 'fist',
    wipers: 1,
    lid: true,
    tone: TONES.night,
  },
};
const BY_NOSE = { visor: 'beml', wedge: 'metropolis', blade: 'metropolis', round: 'petal', bullet: 'express' };

/** which of the six fittings a train has */
export function lookIdOf(rake) {
  if (rake.mode === 'driver') return rake.nose.shape === 'blade' ? 'aqua' : 'crrc';
  return BY_NOSE[rake.nose.shape] ?? 'beml';
}
/** a small number that is always the same for a train, for the differences between sisters */
const seedOf = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);

/**
 * the fitting of a train with its own colours
 * @param {import('../../sim/rakes.js').Rake} rake
 * @returns {Look}
 */
export function lookOf(rake) {
  const id = lookIdOf(rake);
  const base = LOOKS[id];
  const seed = seedOf(rake.id);
  const swap = rake.mode === 'auto' && seed % 3 === 1; // some sisters have the desk the other way round
  const screens = swap ? base.screens.map((s) => ({ ...s, l: -s.l })).reverse() : base.screens;
  const tone = rake.nose.shape === 'blade' && rake.mode === 'auto' ? { ...TONES.dark, wall: TONES.white.wall, ceiling: TONES.white.ceiling } : base.tone;
  const paint = { accent: rake.paint.band, seat: rake.paint.seat, second: rake.paint.accent };
  return {
    ...base,
    id,
    seed,
    off: rake.mode === 'driver' ? 0.12 : 0,
    screens,
    hand: swap ? -base.hand : base.hand,
    tone: { ...tone, ...paint },
    driver: rake.mode === 'driver',
  };
}
/** names of all six, for tests */
export const LOOK_IDS = Object.keys(LOOKS);
