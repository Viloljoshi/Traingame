// Notices on the walls of the cab, enamelled or typed.
import { DEV, SANS, danger, dangerWhite, noSmoking, notice } from './art.js';
import { M } from './kit.js';
import { screw } from './controls.js';

/** a printed or enamelled notice held by four screws */
const SIGNS = {
  volts: {
    paper: '#e9b90f',
    ink: '#1a1712',
    sign: danger,
    left: 0.64,
    room: 0.6,
    lines: [
      ['खतरा  DANGER  धोका', DEV, 0.36, '#a81b14'],
      ['25 000 VOLTS', SANS, 0.28],
      ['२५ ००० वोल्ट', DEV, 0.26],
    ],
  },
  voltsDc: {
    paper: '#b3201a',
    ink: '#f4efe0',
    sign: dangerWhite,
    left: 0.64,
    room: 0.6,
    lines: [
      ['खतरा  DANGER', DEV, 0.36],
      ['1500 VOLTS D.C.', SANS, 0.28],
      ['१५०० वोल्ट', DEV, 0.26],
    ],
  },
  smoke: {
    paper: '#f1ecdd',
    ink: '#a81b14',
    sign: noSmoking,
    left: 0.64,
    room: 0.62,
    lines: [
      ['धूम्रपान निषेध', DEV, 0.46],
      ['NO SMOKING', SANS, 0.36],
    ],
  },
  signal: {
    paper: '#1d4f91',
    ink: '#f4f1e6',
    lines: [
      ['सिग्नल पुकारें और पालन करें', DEV, 0.34],
      ['सिग्नल पुकारा आणि पाळा', DEV, 0.3],
      ['CALL OUT AND OBEY SIGNALS', SANS, 0.24],
    ],
  },
  care: {
    paper: '#f1ecdd',
    ink: '#1b2a55',
    lines: [
      ['सावधानी हटी, दुर्घटना घटी', DEV, 0.46],
      ['SAFETY FIRST, SPEED NEXT', SANS, 0.34],
    ],
  },
  gates: {
    paper: '#f3efe0',
    ink: '#1a1a1a',
    lines: [
      ['मोटरमन के लिए सूचना', DEV, 0.2, '#a81b14'],
      ['WHISTLE AT ALL LEVEL CROSSINGS', SANS, 0.12],
      ['STOP AT CAR MARKER  9  12  15', SANS, 0.12],
      ['TEST EP BRAKE BEFORE STARTING', SANS, 0.12],
      ['गाडी सुरू करण्यापूर्वी ब्रेक तपासा', DEV, 0.17],
      ['EMU CARSHED', SANS, 0.12, '#555'],
    ],
  },
};
/** puts up the notice `key` at (u, v), w by h, z above the surface @param {import('./kit.js').Kit} k */
export function sign(k, key, u, v, z, w, h, o = {}) {
  k.body.box(u, v, z, w, h, 0.0022, M.white, { r: 0.0008 });
  k.picture(u - w / 2, u + w / 2, v - h / 2, v + h / 2, z + 0.0024, notice(k.sheet, key, w, h, SIGNS[key]));
  if (o.screws !== false) for (const s of [-1, 1]) screw(k, u + s * (w / 2 - 0.009), v, z + 0.003);
}
