// Drives a real stretch of line with no game around it and writes what you would hear, so the sound can be measured.
// usage: node tools/render_sound.mjs rake train out.wav [cab|coach|door|under|out] [fromStop] [seconds]
import fs from 'node:fs';
import { net as makeNet, trips } from '../tests/helpers.js';
import { railMap } from '../src/audio/railMap.js';
import { TrainDsp } from '../src/audio/dsp/trainDsp.js';
import { Sim } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';
import { Crew } from '../src/audio/crew.js';
import { RAKES } from '../src/sim/rakes.js';
import { drive } from '../src/audio/drive.js';
import { recordedKnocks } from '../tests/knocks.js';

const [rake = 'siemens', n = '96201', file = 'out.wav', view = 'cab', from = 0, secs = 150] = process.argv.slice(2);
const RATE = 32000;
const EAR = { cab: [3, 1, 0.72], coach: [131, 1, 0.85], door: [131, 1.6, 0.95], under: [6, 1.7, 1], out: [131, 6, 1] }; // metres behind the front, metres aside, level
const net = makeNet();
const trip = trips.find((t) => t.n === n);
if (!RAKES[rake] || !trip?.s[+from] || !EAR[view]) throw new Error(`cannot render rake ${rake}, train ${n}, stop ${from}, place ${view}`);
const sim = new Sim(net, trips, {
  sys: trip.sys,
  day: [0, 1, 2, 3, 4, 5, 6].find((d) => (trip.d >> d) & 1),
  t0: trip.s[+from][1] - 0.3,
  chaos: 0,
  skip: trip.n,
  seed: 5,
});
const p = new Player(sim, trip, { rake, cars: trip.c, auto: true, startStop: +from, aws: false });
const dsp = new TrainDsp(RATE, { rake });
dsp.setRoute(railMap(p.t.path));
dsp.hits.give(recordedKnocks());
const out = new Float32Array(RATE * secs);
const right = new Float32Array(RATE * secs);
const crew = new Crew();
const log = [];
const FRAME = 1 / 50;
for (let i = 0; i < secs * 50; i++) {
  sim.step(FRAME);
  p.update(FRAME, {});
  dsp.set(drive(p, { ear: EAR[view][0], off: EAR[view][1], near: EAR[view][2], place: view }));
  if (crew.update(FRAME, p)) dsp.air.dump();
  const [a, b] = [i * (RATE / 50), (i + 1) * (RATE / 50)];
  dsp.render(out.subarray(a, b), right.subarray(a, b));
  if (i % 25 === 0) log.push([(i / 50).toFixed(1), (p.t.v * 3.6).toFixed(0), p.power.toFixed(2), p.brake.toFixed(2), dsp.air.bar.toFixed(2)].join(' '));
}
let top = 0;
const pcm = Buffer.alloc(44 + out.length * 4);
pcm.write('RIFF', 0);
pcm.writeUInt32LE(36 + out.length * 4, 4);
pcm.write('WAVEfmt ', 8);
[16, 0x20001].forEach((v, i) => pcm.writeUInt32LE(v, 16 + i * 4));
pcm.writeUInt32LE(RATE, 24);
pcm.writeUInt32LE(RATE * 4, 28);
pcm.writeUInt32LE(0x100004, 32);
pcm.write('data', 36);
pcm.writeUInt32LE(out.length * 4, 40);
out.forEach((v, i) => {
  top = Math.max(top, Math.abs(v));
  pcm.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767, 44 + i * 4);
  pcm.writeInt16LE(Math.max(-1, Math.min(1, right[i])) * 32767, 46 + i * 4);
});
fs.writeFileSync(file, pcm);
fs.writeFileSync(file + '.txt', log.join('\n'));
const db = (a, b) => (20 * Math.log10(Math.sqrt(out.subarray(a, b).reduce((x, v) => x + v * v, 0) / (b - a)) + 1e-9)).toFixed(0);
console.log(
  rake,
  'peak',
  top.toFixed(2),
  out.some(Number.isNaN) ? 'NOT A NUMBER' : 'finite',
  'level each 10 s:',
  Array.from({ length: secs / 10 }, (_, k) => `${log[k * 20].split(' ')[1]}kmh ${db(k * 10 * RATE, (k + 1) * 10 * RATE)}`).join(' | '),
);
