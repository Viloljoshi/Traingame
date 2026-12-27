// The Harbour and Trans-Harbour lines: which rails of the track map each running line follows, and how high they lie.
// Offsets are metres to the right of the direction away from Mumbai (away from Thane on the Trans-Harbour line), read from the OpenStreetMap track map.

/** stations in the order of the line, as the railway codes them */
export const ORDER = {
  MAIN: 'CSMT MSD SNRD DKRD RRD CTGN SVE VDLR GTBN CHF CLA TKNG CMBR GV MNKD VSH SNCR JNJ NEU SWDV BEPR KHAG MANR KNDS PNVL'.split(' '),
  WEST: 'VDLR KCE MM BA KHAR STC VLP ADH JOS RMAR GMN'.split(' '),
  THANE: 'TNA DIGH AIRL RABE GNSL KPHN TUH JNJ NEU SWDV BEPR KHAG MANR KNDS PNVL'.split(' '),
  VASHI: 'TNA DIGH AIRL RABE GNSL KPHN TUH SNCR VSH'.split(' '),
};
/** [station, offset of the track towards the far end, offset of the track back] */
const MAIN = [
  ['SNRD', 21.2, 27.0],
  ['DKRD', -18.2, -12.4],
  ['RRD', 9.3, 13.9],
  ['CTGN', 1.5, 5.6],
  ['SVE', 11.4, 15.7],
  ['VDLR', -5.0, 12.1],
  ['GTBN', -8.2, 9.9],
  ['CHF', -11.7, -8.0],
  ['CLA', 20.3, 34.9],
  ['TKNG', 7.2, 12.2],
  ['CMBR', -8.6, 8.7],
  ['GV', -7.0, 7.1],
  ['MNKD', 13.6, 17.3],
  ['VSH', 3.3, 32.3],
  ['SNCR', 10.2, 23.8],
  ['JNJ', -5.9, 8.5],
  ['NEU', -6.2, 7.7],
  ['SWDV', -22.2, -7.5],
  ['BEPR', -19.7, 7.3],
  ['KHAG', -19.0, -5.9],
  ['MANR', -6.6, 7.5],
  ['KNDS', -6.8, 8.0],
];
const WEST = [
  ['KCE', 10.5, 15.3],
  ['MM', 55.7, 68.6],
  ['BA', 54.6, 68.1],
  ['KHAR', -28.7, -15.3],
  ['STC', -35.3, -30.1],
  ['VLP', -26.9, -12.6],
  ['ADH', 7.1, 13.0],
  ['JOS', -24.2, -19.2],
  ['RMAR', -26.2, -10.2],
];
const THANE = [
  ['DIGH', -2.8, 4.4],
  ['AIRL', -7.8, 7.9],
  ['RABE', -7.7, 8.1],
  ['GNSL', -8.1, 8.1],
  ['KPHN', -8.0, 8.4],
];
const BRANCH = [['VDLR', -10.0, 7.2], ...WEST, ['GMN', -32.3, -27.5]];
const NERUL = [['TNA', 79.2, 94.1], ...THANE, ['TUH', -28.0, -12.8], ['JNJ', -34.7, -20.6], ['NEU', -34.4, -20.5], ['SWDV', -22.2, -7.5]];
const VASHI = [
  ['KPHN', -8.0, 8.4],
  ['TUH', 2.9, 17.7],
  ['SNCR', -5.3, -19.7],
]; // seen away from Mumbai at Sanpada, where these trains run towards it
/**
 * Every running line. `rows` with column `k` lists the rails it follows, in the order away from Mumbai (or Thane); a line back is turned round
 * afterwards. `before` and `beyond` are metres of rail kept past the first and last station. `begin` and `end` name the end of a single rail by its place from the station, [code, x, y]. `root` is the line it branches off
 * or runs into, at the first or last of its rows: there it is cut where the two are a turnout apart. `tail` is the line whose rails it shares
 * at the far end: Vashi 1 is a single dead-end track.
 */
export const LINES = {
  H_DM: { dir: 1, rows: MAIN, k: 1, begin: ['CSMT', -73, 2], end: ['PNVL', -117, 88] },
  H_UM: { dir: -1, rows: MAIN, k: 2, begin: ['CSMT', -63, 3], end: ['PNVL', -138, 66] },
  H_DA: { dir: 1, rows: BRANCH, k: 1, beyond: 330, root: ['H_DM', 'first'] },
  H_UA: { dir: -1, rows: BRANCH, k: 2, beyond: 330, root: ['H_UM', 'first'] },
  H_DT: { dir: 1, rows: NERUL, k: 1, before: 330, root: ['H_DM', 'last'] },
  H_UT: { dir: -1, rows: NERUL, k: 2, before: 330, root: ['H_UM', 'last'] },
  H_DV: { dir: 1, rows: VASHI, k: 1, end: ['VSH', -217, -125], root: ['H_DT', 'first'] },
  H_UV: { dir: -1, rows: VASHI, k: 2, end: ['VSH', -217, -125], root: ['H_UT', 'first'], tail: 'H_DV' },
};
/**
 * Metres the rails lie above the ground beside them, at kilometres along the traced line: the viaduct and bank from Sandhurst Road to Sewri,
 * the creek bridges, the flyovers. In between the height changes evenly.
 */
const RISE = {
  MAIN: [[1.7, 0], [2.2, 7.2], [2.9, 6.6], [3.3, 2.8], [3.9, 4], [4.4, 5.4], [5.4, 4.6], [6.3, 3.4], [6.9, 0], [24.1, 0], [24.85, 5.8], [27.1, 5.8], [28.6, 4], [29.5, 3.6], [30.6, 1.4], [33.2, 1], [34, 0], [41.4, 0], [41.95, 4], [43.3, 4], [43.9, 2.8], [44.9, 2.4], [45.9, 1], [46.9, 1.4], [47.5, 0]], // prettier-ignore
  DOWN: [[0.9, 0], [1.6, 5.4], [2.1, 7.2], [2.45, 7], [3.0, 0], [5.3, 0], [5.75, 7], [6.25, 7.2], [6.7, 0]], // prettier-ignore
  UP: [[0.3, 0], [0.85, 7.6], [1.5, 7.9], [1.75, 6.2], [2.15, 7.2], [2.5, 7], [3.05, 0], [5.35, 0], [5.8, 7], [6.3, 7.2], [6.75, 0]], // prettier-ignore
};
export const RISES = { H_DM: RISE.MAIN, H_UM: RISE.MAIN, H_DA: RISE.DOWN, H_UA: RISE.UP };
/** where a running line begins although its rails go on: the platform tracks 1 and 3 of Wadala Road carry its trains from here. Metres past the first station */
export const FIRST_POINTS = { H_DA: 225, H_UA: 165 };
/** place names and line names for the boards: [English, Hindi, Marathi] */
export const NAMES = {
  DKRD: ['Dockyard Road', 'डॉकयार्ड रोड', 'डॉकयार्ड रोड'],
  RRD: ['Reay Road', 'रे रोड', 'रे रोड'],
  CTGN: ['Cotton Green', 'कॉटन ग्रीन', 'कॉटन ग्रीन'],
  SVE: ['Sewri', 'शिवडी', 'शिवडी'],
  VDLR: ['Wadala Road', 'वडाला रोड', 'वडाळा रोड'],
  GTBN: ['GTB Nagar', 'गुरु तेग बहादुर नगर', 'गुरु तेग बहादूर नगर'],
  CHF: ['Chunabhatti', 'चूनाभट्टी', 'चुनाभट्टी'],
  TKNG: ['Tilak Nagar', 'तिलक नगर', 'टिळक नगर'],
  CMBR: ['Chembur', 'चेंबूर', 'चेंबूर'],
  GV: ['Govandi', 'गोवंडी', 'गोवंडी'],
  MNKD: ['Mankhurd', 'मानखुर्द', 'मानखुर्द'],
  VSH: ['Vashi', 'वाशी', 'वाशी'],
  SNCR: ['Sanpada', 'सानपाड़ा', 'सानपाडा'],
  JNJ: ['Juinagar', 'जुईनगर', 'जुईनगर'],
  NEU: ['Nerul', 'नेरुल', 'नेरूळ'],
  SWDV: ['Seawoods–Darave', 'सीवुड्स दारावे', 'सीवूड्स दारावे'],
  BEPR: ['CBD Belapur', 'सीबीडी बेलापुर', 'सीबीडी बेलापूर'],
  KHAG: ['Kharghar', 'खारघर', 'खारघर'],
  MANR: ['Mansarovar', 'मानसरोवर', 'मानसरोवर'],
  KNDS: ['Khandeshwar', 'खांदेश्वर', 'खांदेश्वर'],
  PNVL: ['Panvel', 'पनवेल', 'पनवेल'],
  KCE: ["King's Circle", 'किंग्स सर्कल', 'किंग्ज सर्कल'],
  DIGH: ['Digha Gaon', 'दीघा गांव', 'दिघा गाव'],
  AIRL: ['Airoli', 'ऐरोली', 'ऐरोली'],
  RABE: ['Rabale', 'रबाले', 'रबाळे'],
  GNSL: ['Ghansoli', 'घणसोली', 'घणसोली'],
  KPHN: ['Kopar Khairane', 'कोपर खैरणे', 'कोपर खैरणे'],
  TUH: ['Turbhe', 'तुर्भे', 'तुर्भे'],
};
