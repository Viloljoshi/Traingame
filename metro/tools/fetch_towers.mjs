// Fetches the tall buildings, landmarks and named estates of the whole region from OpenStreetMap (ODbL): the skyline is seen from much further away than the streets.
// Usage: node metro/tools/fetch_towers.mjs <folder for the raw answers>
import fs from 'node:fs';
import path from 'node:path';

const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const AREA = '18.88,72.76,19.50,73.27';
const FLOORS = '^(1[1-9]|[2-9][0-9]|1[0-9][0-9])([^0-9]|$)';
const METRES = '^(3[5-9]|[4-9][0-9]|[1-9][0-9][0-9])([^0-9]|$)';
const NAMES = // of well-known towers and estates, for those without floors or height on the map
  'raymond|ten ?x|address by gs|azziano|aurelia|urbania|parkwoods|spring daffodil|rosa manhattan|immensa|exquisite|star living|forestville|forestry|garden city|evara|westgate|falcon|crystal antaara|wembley|stellar|lands end|ashar|la vie|verdant|belicia|panorama|25 hours|ds spring|kashish|estella|northern lights|invictus|sheth victoria|la familia|primeira|zenith|florencia|amalfi|eternia|skyra|neelkanth woods|narang|lodha amara|lodha sterling|lodha crown|lodha splendora|lodha luxuria|hiranandani|vikas palms|viviana|korum|minerva|palais royale|aranya|piramal|omkar|trump|nathani|three sixty|imperial|niyaara|ahuja|monte south|simana|crescent bay|salsette|auris|n rose|commerz|celestia|altimus|raheja imperia|artesia|island city|bellissimo|sky blu|sky city|sky forest|alta monte|venezia|imperial edge|rejuve|runwal|epsilon|astron|sd corp|sarova|planet godrej|vivarea|mumbai dreams|avighna|kohinoor square|world towers|oberoi|exquisite|esquire|elysian|enigma|eternia|maxima|splendor|express towers|air india|crowne|kalpataru|peninsula|marathon|one bkc|godrej bkc|platina|jio world|nse|diamond bourse|icici|citi|trident|sofitel|trade cent|nesco|equinox|r city|phoenix';
const TRIES = 8;
const ASK = {
  towers: `nwr[building]["building:levels"~"${FLOORS}"];nwr[building][height~"${METRES}"];`,
  named: `way[building][!"building:levels"][!height][name~"tower|height|sky|residenc|enclave|park|grand|lodha|hiranandani|rustomjee|kalpataru|oberoi|godrej",i];`,
  known: `nwr[building][wikidata];nwr[building][wikipedia];nwr[building][tourism];nwr[building][historic];nwr[building~"^(temple|mosque|church|cathedral|stadium|hospital|train_station|hotel|mall|civic|government|college|university|museum|theatre)$"][name];nwr[building][amenity~"^(place_of_worship|hospital|theatre|cinema|college|university|townhall|courthouse)$"][name];nwr[building][shop=mall];nwr[shop=mall][name];nwr[leisure=stadium];nwr[tourism=hotel][building][name];`,
  lookup: ['nwr[building]', 'nwr[landuse]', 'nwr[place]', 'node[!highway][!railway][!shop][!amenity]', 'nwr[construction]']
    .map((q) => `${q}[name~"${NAMES}",i];`)
    .join(''),
};
const dir = process.argv[2];
if (!dir) throw new Error('Name the folder for the raw answers');
fs.mkdirSync(dir, { recursive: true });
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(host, what) {
  const r = await fetch(host, {
    method: 'POST',
    body: new URLSearchParams({ data: `[out:json][timeout:120][bbox:${AREA}];(${what});out tags geom;` }),
    headers: { 'user-agent': 'metro-map-build/1.0' },
    signal: AbortSignal.timeout(130000),
  });
  const text = await r.text();
  if (!r.ok || text[0] !== '{') throw new Error(`busy ${r.status}`);
  const data = JSON.parse(text);
  if (/error|timed/.test(data.remark || '')) throw new Error(data.remark);
  return [text, data.elements.length];
}
for (const [name, what] of Object.entries(ASK)) {
  const file = path.join(dir, `${name}.json`);
  for (let t = 0; !fs.existsSync(file); t++) {
    try {
      const [text, count] = await ask(HOSTS[t % HOSTS.length], what);
      fs.writeFileSync(file, text);
      process.stdout.write(`${name}: ${count}, ${(text.length / 1e6).toFixed(1)} MB\n`);
    } catch (e) {
      process.stdout.write(`${name} try ${t + 1}: ${e.message.slice(0, 80)}\n`);
      if (t >= TRIES) throw e;
      await rest(3000 + 2000 * t);
    }
  }
  await rest(1000);
}
