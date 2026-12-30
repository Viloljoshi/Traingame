// The trains. Each line has its own, with the maker, size and look of the real one where it runs or has been shown;
// `expected: true` marks a likely train for a line that has not received, shown or chosen its own yet. `sameAs` names the rake
// it is one fleet with in reality: such lines share their train's looks here too. What the looks go by is noted in world/rake/looksReal.js.

/**
 * @typedef {Object} Rake
 * @property {string} id
 * @property {string} name
 * @property {string} maker
 * @property {string} line label of the line it runs on
 * @property {boolean} [expected] not yet shown or chosen in reality
 * @property {string} [sameAs] id of the rake that is the same train in reality
 * @property {number} cars, @property {number} carL car length over couplers, @property {number} width, @property {number} height roof above rail
 * @property {number} doors door openings per side of a car, @property {number} floor floor above rail
 * @property {number} maxV km/h, @property {number} accel m/s2, @property {number} brake service, m/s2, @property {number} emergency m/s2
 * @property {number} tare tonnes a car, @property {number} crush people a car, @property {number} seats people a car
 * @property {number} motored share of axles driven
 * @property {string} mode 'driver' (attended) or 'auto' (driverless, with a console in the saloon front)
 * @property {{body: string, band: string, accent: string, front: string, roof: string, door: string, seat: string}} paint
 * @property {{shape: 'round'|'visor'|'wedge'|'blade'|'bullet', lamps: 'line'|'slit'|'eyes'|'ring'|'dots'|'round', slope: number}} nose
 * @property {{drive: 'gto'|'igbt'|'sic'|'pmsm', base: number, steps: number[], gear: number, hum: number, air: number}} voice sound of the motors
 */
const base = {
  cars: 6,
  carL: 22.6,
  width: 3.2,
  height: 3.92,
  doors: 4,
  floor: 1.13,
  maxV: 80,
  accel: 1.0,
  brake: 1.0,
  emergency: 1.3,
  tare: 40,
  crush: 375,
  seats: 48,
  motored: 0.67,
  mode: 'auto',
};
const rake = (o) => Object.freeze({ ...base, ...o });

/** BEML's driverless train for the lines of the MMRDA: 22.01 m over the body, at most 23 m over couplers, 3.2 m wide, floor at 1.13 m */
const BEML = {
  maker: 'BEML, Bengaluru',
  nose: { shape: 'visor', lamps: 'dots', slope: 0.36 },
  voice: { drive: 'igbt', base: 1000, steps: [9, 11, 15, 21], gear: 6.1, hum: 100, air: 0.55 },
};
const BLUE = { body: '#2536a6', accent: '#eef1f2', front: '#0e1014', roof: '#8b9094', door: '#2536a6', seat: '#a3a9ad' };
const YELLOW = { ...BLUE, band: '#f4c01c' };
const RED = { ...BLUE, band: '#dd3029' };
/** Alstom's driverless Metropolis, one type of 39 trains for lines 4 and 4A */
const METROPOLIS = {
  maker: 'Alstom, Sri City',
  accel: 1.1,
  brake: 1.1,
  paint: { body: '#cdd1d4', band: '#3fcb68', accent: '#4353cf', front: '#0c0a0f', roof: '#b0b5b8', door: '#cdd1d4', seat: '#2b9c58' },
  nose: { shape: 'wedge', lamps: 'round', slope: 0.5 },
  voice: { drive: 'sic', base: 2000, steps: [15, 21, 27], gear: 5.8, hum: 100, air: 0.4 },
};

/** @type {Record<string, Rake>} */
export const RAKES = {
  crrc: rake({
    id: 'crrc',
    name: 'CRRC Nanjing Puzhen',
    maker: 'CRRC Nanjing Puzhen, China',
    line: '1',
    cars: 4,
    carL: 22,
    height: 3.86,
    mode: 'driver',
    motored: 0.5,
    paint: { body: '#c4c9cc', band: '#b93a98', accent: '#f3a51d', front: '#17191d', roof: '#b3b9bc', door: '#c0c5c8', seat: '#b7bdc1' },
    nose: { shape: 'round', lamps: 'eyes', slope: 0.5 },
    voice: { drive: 'igbt', base: 700, steps: [5, 7, 9, 15], gear: 6.3, hum: 100, air: 0.6 },
  }),
  bemlY: rake({ ...BEML, id: 'bemlY', name: 'BEML driverless, yellow', line: '2A', paint: YELLOW }),
  bemlB: rake({ ...BEML, id: 'bemlB', name: 'BEML driverless, yellow', line: '2B', paint: YELLOW, sameAs: 'bemlY' }),
  aqua: rake({
    id: 'aqua',
    name: 'Alstom Aqua',
    maker: 'Alstom, Sri City',
    line: '3',
    cars: 8,
    carL: 22.5,
    maxV: 85,
    accel: 1.1,
    brake: 1.1,
    motored: 0.75,
    crush: 310,
    mode: 'driver',
    paint: { body: '#b4babd', band: '#1fb9bd', accent: '#158f90', front: '#0f1215', roof: '#4c5154', door: '#aeb4b7', seat: '#a89f9b' },
    nose: { shape: 'blade', lamps: 'round', slope: 0.56 },
    voice: { drive: 'sic', base: 1800, steps: [15, 21, 27], gear: 5.9, hum: 100, air: 0.4 },
  }),
  metropolis: rake({ ...METROPOLIS, id: 'metropolis', name: 'Alstom Metropolis', line: '4' }),
  ghodbunder: rake({ ...METROPOLIS, id: 'ghodbunder', name: 'Alstom Metropolis', line: '4A', sameAs: 'metropolis' }),
  bhiwandi: rake({
    id: 'bhiwandi',
    name: 'Titagarh for Line 5',
    maker: 'Titagarh Rail Systems, Uttarpara',
    line: '5',
    expected: true,
    carL: 22.4,
    paint: { body: '#c9cccd', band: '#f09a1f', accent: '#3a3f45', front: '#14161a', roof: '#a7a9aa', door: '#c9cccd', seat: '#d9731f' },
    nose: { shape: 'round', lamps: 'eyes', slope: 0.4 },
    voice: { drive: 'igbt', base: 1250, steps: [11, 15, 21], gear: 6.2, hum: 100, air: 0.5 },
  }),
  titagarh: rake({
    id: 'titagarh',
    name: 'Titagarh driverless',
    maker: 'Titagarh Rail Systems, Uttarpara',
    line: '6',
    carL: 22.4,
    accel: 1.05,
    paint: { body: '#c6cacd', band: '#f0592b', accent: '#2f6fd0', front: '#15181c', roof: '#b0b4b7', door: '#c6cacd', seat: '#e2673a' },
    nose: { shape: 'round', lamps: 'eyes', slope: 0.4 },
    voice: { drive: 'pmsm', base: 1500, steps: [13, 17, 23], gear: 6.0, hum: 100, air: 0.45 },
  }),
  bemlR: rake({ ...BEML, id: 'bemlR', name: 'BEML driverless, red', line: '7', paint: RED }),
  airportR: rake({ ...BEML, id: 'airportR', name: 'BEML driverless, red', line: '7A', paint: RED, sameAs: 'bemlR' }),
  bhayandar: rake({ ...BEML, id: 'bhayandar', name: 'BEML driverless, red', line: '9', paint: RED, sameAs: 'bemlR' }),
  gold: rake({
    id: 'gold',
    name: 'Airport Express train',
    maker: 'not chosen yet',
    line: '8',
    expected: true,
    carL: 22.8,
    maxV: 110,
    accel: 1.0,
    crush: 260,
    doors: 3,
    paint: { body: '#ece8dd', band: '#c69a2b', accent: '#3a2f1a', front: '#14120e', roof: '#b3aea2', door: '#d9b65a', seat: '#8a6a24' },
    nose: { shape: 'bullet', lamps: 'slit', slope: 0.95 },
    voice: { drive: 'pmsm', base: 1700, steps: [15, 21, 27], gear: 5.2, hum: 100, air: 0.4 },
  }),
  gaimukh: rake({
    id: 'gaimukh',
    name: 'Line 10 train',
    maker: 'not chosen yet',
    line: '10',
    expected: true,
    paint: { body: '#e2e6e0', band: '#4fae3a', accent: '#20485a', front: '#101614', roof: '#a8aea6', door: '#4fae3a', seat: '#4b9a3b' },
    nose: { shape: 'wedge', lamps: 'ring', slope: 0.5 },
    voice: { drive: 'sic', base: 1900, steps: [15, 21, 27], gear: 5.9, hum: 100, air: 0.42 },
  }),
  gateway: rake({
    id: 'gateway',
    name: 'Line 11 train',
    maker: 'not chosen yet',
    line: '11',
    expected: true,
    accel: 1.1,
    brake: 1.1,
    paint: { body: '#dfe3e0', band: '#0f7f5c', accent: '#d2c08a', front: '#0b1210', roof: '#a4aba7', door: '#0f7f5c', seat: '#17755a' },
    nose: { shape: 'blade', lamps: 'line', slope: 0.7 },
    voice: { drive: 'sic', base: 2100, steps: [15, 21, 27], gear: 5.8, hum: 100, air: 0.38 },
  }),
  taloja: rake({
    id: 'taloja',
    name: 'Line 12 train',
    maker: 'not chosen yet',
    line: '12',
    expected: true,
    carL: 22.4,
    paint: { body: '#e1ded6', band: '#f39a3c', accent: '#2f4a63', front: '#17171a', roof: '#aaa69c', door: '#dcd8cf', seat: '#e08d35' },
    nose: { shape: 'round', lamps: 'slit', slope: 0.5 },
    voice: { drive: 'igbt', base: 1350, steps: [11, 15, 21], gear: 6.2, hum: 100, air: 0.5 },
  }),
  virar: rake({
    id: 'virar',
    name: 'Line 13 train',
    maker: 'not chosen yet',
    line: '13',
    expected: true,
    carL: 22.4,
    paint: { body: '#dedce4', band: '#7a4bb5', accent: '#c9b6ea', front: '#131119', roof: '#a5a3ad', door: '#7a4bb5', seat: '#7049a8' },
    nose: { shape: 'visor', lamps: 'ring', slope: 0.58 },
    voice: { drive: 'pmsm', base: 1450, steps: [13, 17, 23], gear: 6.0, hum: 100, air: 0.45 },
  }),
  badlapur: rake({
    id: 'badlapur',
    name: 'Line 14 train',
    maker: 'not chosen yet',
    line: '14',
    expected: true,
    carL: 22.4,
    maxV: 90,
    paint: { body: '#e3dde1', band: '#b8328f', accent: '#3b1b33', front: '#17111a', roof: '#aca5aa', door: '#b8328f', seat: '#a93585' },
    nose: { shape: 'bullet', lamps: 'line', slope: 0.75 },
    voice: { drive: 'pmsm', base: 1600, steps: [13, 19, 25], gear: 5.7, hum: 100, air: 0.42 },
  }),
};
/** the train of a line label ('2A', '7', '4A' and so on) */
export const rakeOf = (label) => Object.values(RAKES).find((r) => r.line === label);
