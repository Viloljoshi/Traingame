import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const src = (f) => path.join(ROOT, 'data-src', f);
export const readGz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(src(f))));
export const readCsv = (f) => {
  const [h, ...r] = fs
    .readFileSync(src(f), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '')));
  return r.map((c) => Object.fromEntries(h.map((k, i) => [k, c[i]])).valueOf());
};
// Local metric projection centred on Mumbai (equirectangular; error < 0.1 % over the network)
export const LAT0 = 19.1,
  LON0 = 73.0,
  MY = 110700,
  MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
export const proj = (lat, lon) => [(lon - LON0) * MX, (lat - LAT0) * MY];
export const unproj = (x, y) => [y / MY + LAT0, x / MX + LON0];
export const ROUTES = {
  CR_SE: {
    name: 'CSMT – Khopoli',
    codes:
      'CSMT MSD SNRD BY CHG CRD PR DR MTN SION CLA VVH GC VK KJRD BND NHU MLND TNA KLVA MBQ DIVA KOPR DI THK KYN VLDI ULNR ABH BUD VGI SHLU NRL BVS KJT PDI KLY DLV LWJ KHPI'.split(
        ' ',
      ),
  },
  CR_NE: {
    name: 'CSMT – Kasara',
    codes: 'CSMT MSD SNRD BY CHG CRD PR DR MTN SION CLA VVH GC VK KJRD BND NHU MLND TNA KLVA MBQ DIVA KOPR DI THK KYN SHAD ABY TLA KDV VSD ASO ATG THS KE OMB KSRA'.split(
      ' ',
    ),
  },
  WR: {
    name: 'Churchgate – Virar',
    codes: 'CCG MEL CYR GTR MMCT MX PL PBHD DDR MRU MM BA KHAR STC VLP ADH JOS RMAR GMN MDD KILE BVI DIC MIRA BYR NIG BSR NSP VR'.split(' '),
  },
};
