// Keeps of the raw answers of fetch_towers.mjs what the city needs: outlines, floors, heights and names, packed into metro/data-src/towers.json.gz.
// Usage: node metro/tools/keep_towers.mjs <folder with towers.json, named.json, known.json, lookup.json>
import fs from 'node:fs';
import zlib from 'node:zlib';
import { ROOT } from './geo.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Name the folder with the raw answers');
const TAGS = ['building', 'building:levels', 'height', 'name', 'name:en', 'building:colour', 'amenity', 'religion', 'shop', 'leisure', 'landuse'];
const read = (n) => JSON.parse(fs.readFileSync(`${dir}/${n}.json`)).elements;
const outline = (e) =>
  (e.geometry || e.members?.find((m) => m.geometry && m.role !== 'inner')?.geometry || []).filter(Boolean).map((g) => [+g.lat.toFixed(6), +g.lon.toFixed(6)]);
const seen = new Set();
const res = { houses: [], complexes: [] };
for (const f of ['towers', 'named', 'known', 'lookup'])
  for (const e of read(f)) {
    const P = outline(e);
    if (P.length < 4 || seen.has(e.type + e.id)) continue;
    seen.add(e.type + e.id);
    const tags = Object.fromEntries(TAGS.filter((k) => e.tags[k]).map((k) => [k, e.tags[k]]));
    if (e.tags.building) res.houses.push([e.id, tags, P]);
    else if (e.tags.name) res.complexes.push([tags['name:en'] || tags.name, P]);
  }
const out = zlib.gzipSync(JSON.stringify(res), { level: 9 });
fs.writeFileSync(`${ROOT}/metro/data-src/towers.json.gz`, out);
process.stdout.write(`${res.houses.length} houses, ${res.complexes.length} complexes, ${(out.length / 1e3).toFixed(0)} KB\n`);
