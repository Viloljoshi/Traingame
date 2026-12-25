// Where each picture lies on the two sheets of signs. Drawing them needs a browser and is done in signArt.js.
export const SHEET = 2048;
const cells = {};
const row = (y, w, h, names) =>
  names.forEach((name, i) => {
    cells[name] = [i * w, y, w, h];
  });
export const ADVERTS = ['ad0', 'ad1', 'ad2', 'ad3', 'ad4', 'ad5', 'ad6', 'ad7'];
export const STALLS = ['stall0', 'stall1', 'stall2', 'stall3'];
export const SMALL = ['gap', 'ladies', 'exit', 'cross', 'water', 'toilet', 'atvm', 'tickets', 'first', 'police', 'smoke', 'east', 'west', 'master', 'waiting', 'litter'];
export const OPENINGS = ['window', 'french', 'arch', 'door', 'shutter', 'grille', 'jaali', 'glass'];
export const NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '1A', '2A', '3A', '9A', '10A', '10A1'];
export const MURALS = ['mural0', 'mural1', 'mural2', 'mural3'];
row(0, 512, 256, ADVERTS.slice(0, 4));
row(256, 512, 256, ADVERTS.slice(4));
row(512, 512, 256, STALLS);
row(768, 256, 128, SMALL.slice(0, 8));
row(896, 256, 128, SMALL.slice(8));
row(1024, 256, 256, OPENINGS);
row(
  1280,
  128,
  128,
  NUMBERS.slice(0, 16).map((n) => `n${n}`),
);
row(1408, 128, 128, [...NUMBERS.slice(16).map((n) => `n${n}`), 'car12', 'car15', 'clock', 'wheel', 'notice', 'map', 'plain', 'tile']);
row(
  1536,
  128,
  128,
  Array.from({ length: 16 }, (_, i) => `c${i + 1}`),
);
row(1664, 512, 256, MURALS);
export const CELLS = cells;

const uvOf = ([x, y, w, h], W, H, pad = 2) => {
  const [a, b, c, d] = [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];
  return [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ];
};
const made = new Map();
/** corners of a picture on the shared sheet, for Kit.quad */
export function uv(name) {
  if (!made.has(name)) made.set(name, uvOf(cells[name] || cells.plain, SHEET, SHEET));
  return made.get(name);
}
/** a station's own boards, on a sheet of 1024 by 512 */
export const OWN = { board: [0, 0, 640, 320], diamond: [640, 0, 320, 320], strip: [0, 320, 1024, 96], title: [0, 416, 768, 96] };
export const own = Object.fromEntries(Object.entries(OWN).map(([k, c]) => [k, uvOf(c, 1024, 512)]));
/** height of one indicator on a station's sheet of indicators, which is 512 wide */
export const LINE = 144;
export const panelUv = (i, n) => uvOf([0, i * LINE, 512, LINE], 512, n * LINE, 1);
