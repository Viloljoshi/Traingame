// Renders runs of several trains with the game's own sound code, writes them as wav files and measures them.
// Usage (from the top folder): node metro/tools/sound/measure.mjs <folder for the wavs> [rake,rake...]
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const [, , out, only] = process.argv;
if (!out) throw new Error('Usage: node metro/tools/sound/measure.mjs <folder for the wavs> [rakes]');
const RATE = 44100;
const rakes = only ? only.split(',') : ['crrc', 'bemlY', 'aqua', 'metropolis', 'titagarh', 'gold'];
const runs = [
  ...rakes.map((rake) => [`trip-${rake}`, rake, { inside: 'saloon', kind: rake === 'aqua' ? 'bore' : 'via' }]),
  [`cab-${rakes[0]}`, rakes[0], { inside: 'cab' }],
  [`out-${rakes[0]}`, rakes[0], { inside: 'out', doors: true, station: true }],
  [`coast-via`, rakes[0], { run: 'coast', from: 20 }],
  [`coast-bore`, rakes[0], { run: 'coast', from: 20, kind: 'bore', inside: 'cab' }],
];
const wav = (pcm) => {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  [16, 0x10001, RATE, RATE * 2, 0x100002].forEach((v, i) => head.writeUInt32LE(v, 16 + i * 4));
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
};
mkdirSync(out, { recursive: true });
const steps = join(resolve(out), 'steps.mjs');
writeFileSync(
  steps,
  `export default ${JSON.stringify(runs.map(([name, rake, how]) => ({ name: `-${name}`, js: `return await window.render('${rake}', ${JSON.stringify(how)})` })))}`,
);
const said = execFileSync('nice', ['node', join(HERE, '../shot.mjs'), 'metro/tools/preview/sound.html', steps, join(resolve(out), 'x')], {
  encoding: 'utf8',
  maxBuffer: 1 << 30,
});
const files = [];
for (const line of said.split('\n')) {
  const found = line.match(/^-([\w-]+): "([^"]*)"$/);
  if (!found) {
    if (line) process.stdout.write(`${line.slice(0, 300)}\n`);
    continue;
  }
  files.push(join(resolve(out), `${found[1]}.wav`));
  writeFileSync(files.at(-1), wav(Buffer.from(found[2], 'base64')));
}
process.stdout.write(execFileSync('nice', ['/usr/bin/python3', join(HERE, 'measure.py'), ...files], { encoding: 'utf8' }));
