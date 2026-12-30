// Fetches what stands and runs beside the metro lines from OpenStreetMap (ODbL), in blocks of 3 km, one polite request at a time.
// Usage: node tools/fetch_city.mjs <folder for the raw answers>   (some 300 MB, not kept in the repository)
import fs from 'node:fs';
import path from 'node:path';
import { unproj } from './geo.mjs';
import { wanted, TILE } from './tiles.mjs';

const HOSTS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const BLOCK = 3; // tiles along the side of one request
const TRIES = 9;
const dir = process.argv[2];
if (!dir) throw new Error('Name the folder for the raw answers');
fs.mkdirSync(dir, { recursive: true });
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

const query = (box) => `[out:json][timeout:160][bbox:${box}];(
way[building];
way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|motorway_link|trunk_link|primary_link|secondary_link)$"];
way[natural~"^(water|wetland|wood|scrub)$"];way[waterway~"^(river|stream|canal|drain)$"];
way[leisure~"^(park|pitch|garden|playground|stadium)$"];way[landuse~"^(grass|forest|cemetery|farmland|recreation_ground|salt_pond)$"];
way[natural=coastline];
relation[natural~"^(water|wetland|wood)$"];relation[landuse~"^(forest|grass)$"];
);out tags geom(${box});`;

async function ask(host, box) {
  const r = await fetch(host, {
    method: 'POST',
    body: new URLSearchParams({ data: query(box) }),
    headers: { 'user-agent': 'metro-map-build/1.0' },
    signal: AbortSignal.timeout(170000),
  });
  const text = await r.text();
  if (!r.ok || text[0] !== '{') throw new Error(`busy ${r.status}`);
  const data = JSON.parse(text);
  if (data.remark && /error|timed/.test(data.remark)) throw new Error(data.remark);
  return [text, data.elements.length];
}
const blocks = [...new Set(wanted().map((k) => k.split('_').map((v) => Math.floor(+v / BLOCK)).join('_')))]; // prettier-ignore
for (const [n, k] of blocks.entries()) {
  const file = path.join(dir, `${k}.json`);
  if (fs.existsSync(file)) continue;
  const [i, j] = k.split('_').map((v) => +v * BLOCK * TILE);
  const [a, b] = [unproj(i - 30, j - 30), unproj(i + BLOCK * TILE + 30, j + BLOCK * TILE + 30)];
  const box = [...a, ...b].map((v) => v.toFixed(5)).join(',');
  for (let t = 0; ; t++) {
    try {
      const [text, count] = await ask(HOSTS[t % HOSTS.length], box);
      fs.writeFileSync(file, text);
      process.stdout.write(`${n + 1}/${blocks.length} ${k}: ${count}\n`);
      break;
    } catch (e) {
      process.stdout.write(`${k} try ${t + 1}: ${e.message.slice(0, 70)}\n`);
      if (t >= TRIES) throw e;
      await rest(4000 + 3000 * t);
    }
  }
  await rest(1200);
}
process.stdout.write('all blocks here\n');
