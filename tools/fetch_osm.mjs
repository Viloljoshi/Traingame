// Fetch buildings / water / green / roads / platforms beside the corridor from Overpass (ODbL). Resumable, sequential, polite.
import fs from 'node:fs';
import { src, unproj } from './lib.mjs';
const L = JSON.parse(fs.readFileSync(src('lines.json')));
fs.mkdirSync(src('osm'), { recursive: true });
const jobs = [];
const seg = (name, pts, n) => {
  let acc = 0;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc > 180) {
      out.push(pts[i]);
      acc = 0;
    }
  }
  out.push(pts.at(-1));
  const k = Math.ceil(out.length / n);
  for (let i = 0; i < n; i++) {
    const p = out.slice(i * k, (i + 1) * k + 1);
    if (p.length > 1) jobs.push([`${name}_${i}`, p]);
  }
};
seg('main', L.C_UF.pts, 9);
seg('se', L.C_DSE.pts, 5);
seg('kp', L.C_KP.pts, 2);
seg('ne', L.C_DNE.pts, 5);
seg('wr', L.W_DF.pts, 9);
seg(
  'kalva',
  L.C_DS.pts.filter((p, i, a) => i > a.length * 0.6 && i < a.length * 0.82),
  1,
);
const HARBOUR = src('harbour_lines.json'); // from tools/harbour/trace.mjs
if (fs.existsSync(HARBOUR)) {
  const H = JSON.parse(fs.readFileSync(HARBOUR));
  seg('hb_main', H.H_DM, 8);
  seg('hb_west', H.H_DA.slice(0, Math.floor(H.H_DA.length * 0.45)), 2); // beyond Mahim the Western line has its surroundings already
  seg('hb_thane', H.H_DT.slice(0, Math.floor(H.H_DT.length * 0.85)), 3);
  seg('hb_vashi', H.H_DV, 1);
}
const hosts = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const want = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [n, p] of jobs)
  for (const kind of ['bld', 'ctx']) {
    if (want && kind !== want) continue;
    const f = src(`osm/${kind}_${n}.json`);
    if (fs.existsSync(f)) continue;
    const poly = p
      .map((q) =>
        unproj(q[0], q[1])
          .map((v) => v.toFixed(5))
          .join(','),
      )
      .join(',');
    const q =
      kind === 'bld'
        ? `[out:json][timeout:90];way[building](around:230,${poly});out tags geom qt;`
        : `[out:json][timeout:90];(way[railway=platform](around:120,${poly});way[natural~"^(water|wood|wetland|scrub|bare_rock)$"](around:700,${poly});relation[natural=water](around:500,${poly});way[waterway~"^(river|stream|canal|drain)$"](around:500,${poly});way[landuse~"^(forest|grass|farmland|recreation_ground|industrial)$"](around:500,${poly});way[leisure~"^(park|pitch|garden)$"](around:400,${poly});way[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|footway)$"](around:160,${poly}););out tags geom qt;`;
    for (let a = 0; ; a++) {
      let ok = false;
      try {
        const r = await fetch(hosts[a % hosts.length], {
          method: 'POST',
          body: new URLSearchParams({ data: q }),
          headers: { 'User-Agent': 'train-sim-build/1.0' },
          signal: AbortSignal.timeout(110000),
        });
        const t = await r.text();
        if (r.ok && t.includes('"elements"') && !t.includes('"remark"')) {
          fs.writeFileSync(f, t);
          console.log(kind, n, (t.length / 1e6).toFixed(2), 'MB', JSON.parse(t).elements.length);
          ok = true;
        } else console.log(kind, n, 'retry', r.status, a % hosts.length);
      } catch (e) {
        console.log(kind, n, 'err', e.message.slice(0, 60));
      }
      if (ok) break;
      if (a > 11) {
        console.log('GIVE UP', kind, n);
        break;
      }
      await sleep(Math.min(40000, 3000 * 2 ** Math.floor(a / 3)));
    }
    await sleep(1200);
  }
console.log('done');
