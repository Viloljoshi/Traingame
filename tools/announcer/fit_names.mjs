// Which station names a recorded list of stops has to borrow, and makes them with fit_names.py. Writes public/audio/voice/fit and the list of clips.
// Usage: node tools/announcer/fit_names.mjs     after make_voices.mjs and clear_names.py
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { clipSets, sentence } from '../../src/audio/announce.js';
import { onward } from '../../src/game/platformCalls.js';
import { Network } from '../../src/sim/network.js';

const OUT = 'public/audio/voice';
const data = (f) => JSON.parse(readFileSync(f));
const index = data(`${OUT}/index.json`);
const net = new Network(data('public/data/net.json'));
const have = { ...clipSets(index), fit: new Set(index.made.filter((n) => /^n-/.test(n))) }; // as if every name could be had
const need = new Set();
for (const t of data('public/data/trips.json').filter((x) => x.k === 'L'))
  for (let i = 0; i < t.s.length - 1; i++) {
    const stops = onward(net, t.sys, t.s.slice(i).map((s) => s[0])); // prettier-ignore
    for (const { file } of sentence({ kind: 'runs', langs: ['mr', 'hi'], sys: t.sys, ...stops }, have)) if (file.startsWith('fit/')) need.add(file.slice(4));
  }
execFileSync('/usr/bin/python3', ['tools/announcer/fit_names.py', ...[...need].sort()], { stdio: 'inherit' });
if (existsSync(`${OUT}/fit`)) for (const f of readdirSync(`${OUT}/fit`)) if (!need.has(f.slice(0, -4))) rmSync(`${OUT}/fit/${f}`);
writeFileSync(`${OUT}/index.json`, JSON.stringify({ ...index, fit: [...need].sort() }));
process.stdout.write(`${need.size} names fitted\n`);
