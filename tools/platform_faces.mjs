// Which numbered platform face belongs to which running line, worked out from OpenStreetMap platform outlines.
// Usage: node tools/platform_faces.mjs [--print]   writes data-src/platform_faces.json
import fs from 'node:fs';
import { src, proj, readGz } from './lib.mjs';
import { Network } from '../src/sim/network.js';

const net = new Network(JSON.parse(fs.readFileSync(src('net_level.json'))));
const ways = new Map();
for (const f of fs.readdirSync(src('osm')).filter((n) => n.startsWith('ctx')))
  for (const e of JSON.parse(fs.readFileSync(src('osm/' + f))).elements) if (e.tags?.railway === 'platform' && e.geometry?.length > 1) ways.set(e.id, e);
const rails = new Map();
for (const e of readGz('rail_overpass.json.gz').elements)
  if (e.geometry && e.tags?.railway === 'rail')
    rails.set(
      e.id,
      e.geometry.map((q) => proj(q.lat, q.lon)),
    );

const labels = (t) =>
  (t.ref || t.local_ref || t.name || '')
    .replace(/P.?atform/i, '')
    .split(/[;,/&-]/)
    .map((s) => s.trim())
    .filter((s) => /^\d+[A-Z]?\d?$/.test(s));
const middle = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
const main = (code, sys) => ['F', 'S'].map((k) => net.lines[`${sys}_D${k}`]).find((l) => l.st[code] !== undefined);

function faces(code) {
  const out = [];
  for (const sys of ['C', 'W']) {
    const ref = main(code, sys);
    if (!ref || !Object.values(net.lines).some((l) => l.id[0] === sys && l.pf.has(code))) continue;
    const s0 = ref.st[code];
    const at = ref.at(s0, {});
    // station frame: u along the line, o across it (positive to the right of the down direction)
    const frame = ([x, y]) => [(x - at.x) * at.tx + (y - at.y) * at.ty, (x - at.x) * at.ty - (y - at.y) * at.tx];
    const cut = (P, u) => {
      const r = [];
      for (let i = 0; i + 1 < P.length; i++) {
        const [a, b] = [P[i], P[i + 1]];
        if ((a[0] - u) * (b[0] - u) <= 0 && a[0] !== b[0]) r.push(a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]));
      }
      return r.sort((a, b) => a - b);
    };
    const lines = Object.values(net.lines)
      .filter((l) => l.id[0] === sys && l.st[code] !== undefined)
      .map((l) => ({
        id: l.id,
        P: Array.from({ length: 41 }, (_, i) => {
          const q = l.at(l.st[code] + (i - 20) * 15, {});
          return frame([q.x, q.y]);
        }),
      }));
    const tracks = [...rails.values()].map((P) => P.map(frame)).filter((P) => P.some((q) => Math.abs(q[0]) < 400 && Math.abs(q[1]) < 90));
    for (const e of ways.values()) {
      const P = e.geometry.map((q) => frame(proj(q.lat, q.lon)));
      if (!P.some((q) => Math.abs(q[0]) < 170 && Math.abs(q[1]) < 75)) continue;
      const u0 = Math.min(...P.map((q) => q[0])),
        u1 = Math.max(...P.map((q) => q[0]));
      if (u1 - u0 < 60) continue;
      const votes = [{}, {}],
        near = [[], []],
        cuts = [],
        mid = [];
      for (let k = 1; k < 12; k++) {
        const u = u0 + ((u1 - u0) * k) / 12,
          c = cut(P, u);
        if (c.length < 2) continue;
        const lo = c[0],
          hi = c.at(-1);
        mid.push((lo + hi) / 2);
        cuts.push([u, lo, hi].map((v) => Math.round(v * 10) / 10));
        for (const [side, edge] of [
          [0, lo],
          [1, hi],
        ]) {
          const d = (o) => (side ? o - edge : edge - o);
          let b = null;
          for (const l of lines) for (const o of cut(l.P, u)) if (d(o) > -0.6 && d(o) < 4.6 && (!b || d(o) < b[1])) b = [l.id, d(o)];
          if (b) votes[side][b[0]] = (votes[side][b[0]] || 0) + 1;
          let t = null;
          for (const q of tracks) for (const o of cut(q, u)) if (d(o) > -0.6 && d(o) < 4.6 && (t === null || d(o) < t)) t = d(o);
          near[side].push(t !== null);
        }
      }
      if (!mid.length) continue;
      const best = votes.map((v) => Object.entries(v).sort((a, b) => b[1] - a[1])[0]).map((v) => (v && v[1] >= 3 ? v[0] : null));
      out.push({
        sys,
        refs: labels(e.tags),
        raw: e.tags.ref || e.tags.name || '',
        o: middle(mid),
        cuts,
        sides: best,
        track: near.map((n) => n.filter(Boolean).length >= n.length * 0.4),
        u: [Math.round(u0), Math.round(u1)],
        id: e.id,
        outline: e.geometry.map((q) => proj(q.lat, q.lon).map((v) => Math.round(v * 10) / 10)),
      });
    }
  }
  return out.sort((a, b) => a.o - b.o);
}
const all = {};
for (const code of Object.keys(net.stations)) {
  const f = faces(code);
  if (f.length) all[code] = f;
}
fs.writeFileSync(src('platform_faces.json'), JSON.stringify(all));
if (process.argv.includes('--print'))
  for (const [c, F] of Object.entries(all)) {
    console.log(
      c,
      F.map((f) => `${f.sys}[${f.sides[0] || (f.track[0] ? 'track' : '-')} |${f.raw || '?'}| ${f.sides[1] || (f.track[1] ? 'track' : '-')}]@${f.o.toFixed(0)}`).join(
        '  ',
      ),
    );
  }
