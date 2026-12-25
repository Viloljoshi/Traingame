// Download terrarium elevation tiles covering the corridor and bake track + terrain heights. Writes data-src/dem.bin (Int16 dm grid)
import fs from 'node:fs';
import zlib from 'node:zlib';
import { src, unproj } from './lib.mjs';
const Z = 11,
  L = JSON.parse(fs.readFileSync(src('lines.json')));
fs.mkdirSync(src('dem'), { recursive: true });
const t2 = (lat, lon) => {
  const n = 2 ** Z,
    r = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
};
const need = new Set();
for (const l of Object.values(L))
  for (const p of l.pts)
    for (const dx of [-6000, 0, 6000])
      for (const dy of [-6000, 0, 6000]) {
        const [x, y] = t2(...unproj(p[0] + dx, p[1] + dy));
        need.add(`${Math.floor(x)}/${Math.floor(y)}`);
      }
console.log(need.size, 'tiles');
const list = [...need];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (list.length) {
      const k = list.pop(),
        f = src('dem/' + k.replace('/', '_') + '.png');
      if (fs.existsSync(f)) continue;
      const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k}.png`);
      if (!r.ok) throw new Error(k + r.status);
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    }
  }),
);
function png(f) {
  const b = fs.readFileSync(f);
  let p = 8,
    w,
    h,
    bpp,
    id = [];
  while (p < b.length) {
    const n = b.readUInt32BE(p),
      t = b.toString('latin1', p + 4, p + 8),
      d = b.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      if (d[8] !== 8) throw new Error('depth');
      bpp = { 2: 3, 6: 4 }[d[9]];
    }
    if (t === 'IDAT') id.push(d);
    p += 12 + n;
  }
  const r = zlib.inflateSync(Buffer.concat(id)),
    s = w * bpp,
    o = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) {
    const ft = r[y * (s + 1)];
    for (let x = 0; x < s; x++) {
      const a = x >= bpp ? o[y * s + x - bpp] : 0,
        u = y ? o[(y - 1) * s + x] : 0,
        c = y && x >= bpp ? o[(y - 1) * s + x - bpp] : 0;
      let v = r[y * (s + 1) + 1 + x];
      if (ft === 1) v += a;
      else if (ft === 2) v += u;
      else if (ft === 3) v += (a + u) >> 1;
      else if (ft === 4) {
        const q = a + u - c,
          pa = Math.abs(q - a),
          pb = Math.abs(q - u),
          pc = Math.abs(q - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
      o[y * s + x] = v & 255;
    }
  }
  return { w, h, bpp, o };
}
const T = {};
for (const k of need) T[k] = png(src('dem/' + k.replace('/', '_') + '.png'));
export const elev = (x, y) => {
  const [tx, ty] = t2(...unproj(x, y));
  const px = tx * 256 - 0.5,
    py = ty * 256 - 0.5,
    x0 = Math.floor(px),
    y0 = Math.floor(py);
  const g = (i, j) => {
    const t = T[`${i >> 8}/${j >> 8}`];
    if (!t) return 0;
    const q = ((j & 255) * t.w + (i & 255)) * t.bpp;
    return t.o[q] * 256 + t.o[q + 1] + t.o[q + 2] / 256 - 32768;
  };
  const fx = px - x0,
    fy = py - y0;
  return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
};
if (process.argv[1].endsWith('fetch_dem.mjs'))
  for (const k of ['C_DS', 'C_D5', 'C_DSE', 'C_KP', 'C_DNE', 'W_DS'])
    console.log(
      k,
      L[k].pts
        .filter((_, i, a) => i % Math.ceil(a.length / 22) === 0)
        .map((p) => elev(p[0], p[1]).toFixed(0))
        .join(' '),
    );
