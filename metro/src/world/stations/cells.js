// Where each picture lies on the two sheets of a station. Drawing them needs a browser and is done in art.js.
/** @returns corners of a cell for Kit.quad, in the order bottom left, bottom right, top right, top left */
const uvOf = ([x, y, w, h], W, H, pad = 2) => {
  const [a, b, c, d] = [(x + pad) / W, 1 - (y + h - pad) / H, (x + w - pad) / W, 1 - (y + pad) / H];
  return [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ];
};
const uvs = (cells, W, H) => Object.fromEntries(Object.entries(cells).map(([k, c]) => [k, uvOf(c, W, H)]));

export const SHEET = [2048, 2048];
/** one sheet for a station: its names and ways above, the shared advertisements and marks below */
export const CELLS = {
  name: [0, 0, 1024, 256], // board on the platform
  facade: [1024, 0, 1024, 160], // large letters outside
  strip: [1024, 160, 1024, 96], // one line
  mapUp: [0, 256, 1024, 128],
  mapDown: [1024, 256, 1024, 128],
  doorUp: [0, 384, 512, 128],
  doorDown: [512, 384, 512, 128],
  exit: [1024, 384, 1024, 118],
  towards: [0, 512, 1024, 118],
  change: [1024, 512, 1024, 118],
  platUp: [0, 640, 1024, 118],
  platDown: [1024, 640, 1024, 118],
  totem: [0, 768, 256, 512],
  title: [1536, 768, 512, 128], // Metro mark and line, for entrances
  plan: [1536, 896, 512, 384], // map of the line in a frame
  mural0: [0, 1280, 1024, 256],
  mural1: [1024, 1280, 1024, 256],
};
export const ADVERTS = 8;
for (let i = 0; i < ADVERTS; i++) CELLS[`ad${i}`] = [(i % 4) * 512, 1536 + (i >> 2) * 256, 512, 256];
export const ICONS = [
  'smoke',
  'gap',
  'in',
  'out',
  'fire',
  'lift',
  'stairs',
  'escalator',
  'toilet',
  'help',
  'camera',
  'go',
  'stop',
  'water',
  'plain',
  'clock',
  'way',
  'seat',
  'heart',
  'dark',
];
ICONS.forEach((n, i) => (CELLS[`icon-${n}`] = [256 + (i % 10) * 128, 768 + Math.floor(i / 10) * 128, 128, 128]));
CELLS.bands = [256, 1024, 640, 128]; // timetable, notice
CELLS.notice = [896, 1024, 640, 256];
CELLS.gate = [256, 1152, 640, 128]; // row of ticket gates seen from above their arrows

/** the picture corners by name, as the builders use them */
export function artCells() {
  const u = uvs(CELLS, ...SHEET);
  return {
    ...u,
    mural: [u.mural0, u.mural1],
    ads: Array.from({ length: ADVERTS }, (_, i) => u[`ad${i}`]),
    icon: Object.fromEntries(ICONS.map((n) => [n, u[`icon-${n}`]])),
    plain: shrink(u['icon-plain']),
  };
}
/** a small patch from the middle of a cell, for plain colour */
const shrink = ([a, , c]) => {
  const [x, y] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  return [
    [x, y],
    [x + 1e-4, y],
    [x + 1e-4, y + 1e-4],
    [x, y + 1e-4],
  ];
};
/** the live displays: one row for each direction and one for the clock */
export const PANEL = { w: 512, row: 192, h: 512 };
export const panelCells = () => uvs({ up: [0, 0, 512, 192], down: [0, 192, 512, 192], clock: [0, 384, 256, 128] }, PANEL.w, PANEL.h);
