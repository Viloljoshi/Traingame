// Makes the announcer's clips in public/audio/voice: real/ is cut from the recordings by tools/announcer/real_pieces.py,
// made/ is a computer's voice for the phrases that were never recorded, given the sound of the same loudspeakers.
// English is the Mac's Indian English voice, Tara. Hindi and Marathi are both the SYSPIN Marathi voice, one announcer for the two, said beforehand into a folder with one <clip name>.wav for each phrase (see README).
// Usage: node tools/make_voices.mjs [seconds] [folder with the Hindi and Marathi wavs]
// macOS only; needs ffmpeg and /usr/bin/python3 with numpy. Only new or changed phrases are said again; with [seconds] it stops after that time and carries on next time.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { script } from './announcer/script.mjs';

const OUT = 'public/audio/voice';
const DONE = 'data-src/voice_script.json'; // what each clip on disk says, and with which settings
const PY = '/usr/bin/python3';
/** voice, words a minute, pitch command: a high, even announcer's register. A voice alone is one whose wavs are brought along. */
const VOICES = { mr: ['SYSPIN mr'], hi: ['SYSPIN mr'], en: ['Tara', 172, '[[pbas 55]] '] };
/** says Marathi and Hindi phrases that have no clip at all until their SYSPIN wavs are brought along; those then take their place */
const STAND_IN = ['Lekha', 168, '[[pbas 52]] '];
const BATCH = 20;
const AT_ONCE = 2;
const run = promisify(execFile);
const TAKES = 6; // at most, of one phrase
const SAME = 0.96; // takes whose lengths differ by less are equally long
const PATIENCE = 12000; // ms for one take

const names = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort() : []); // prettier-ignore
const data = (f) => JSON.parse(readFileSync(`public/data/${f}.json`));
const shaping = () => createHash('sha1').update(readFileSync('tools/announcer/shape_voice.py')).update(readFileSync('tools/announcer/sound.py')).update(readFileSync('data-src/voice_tone.json')).digest('hex').slice(0, 8); // prettier-ignore

/** `say` quietly takes the Mac's own voice, an American one, for a name it does not know */
function insistOn(voice) {
  const known = execFileSync('say', ['-v', '?'], { encoding: 'utf8' }).split('\n');
  if (!known.some((l) => l.startsWith(`${voice} `)))
    throw new Error(`The voice ${voice} is not on this Mac: add it under System Settings, Accessibility, Spoken Content`);
}
/** gives phrases the sound of the station's loudspeakers and writes their clips */
async function shape(batch, said, tmp) {
  const list = join(tmp, `${batch[0][0]}.json`);
  writeFileSync(list, JSON.stringify({ said, clips: batch.map(([name]) => `${OUT}/made/${name}.mp3`) }));
  await run(PY, ['tools/announcer/shape_voice.py', list]);
}
/** one take of a phrase; the voice sometimes never comes back, and is then asked again */
async function take([voice, rate, pitch], words, file) {
  const args = ['-v', voice, '-r', String(rate), '--file-format=WAVE', '--data-format=LEI16@44100', '-o', file, pitch + words];
  for (let i = 0; i < TAKES; i++) {
    try {
      await run('say', args, { timeout: PATIENCE });
      return file;
    } catch (e) {
      if (!e.killed) throw e;
    }
  }
  return null;
}
/** The Mac's voice now and then breaks off in a phrase, so each is said again until two takes are as long as the longest. Returns the wav of each one said whole; the others are left for the next run. */
async function sayWhole(voice, batch, tmp) {
  const out = new Map();
  for (const x of batch) {
    const [name, , words] = x;
    const takes = [];
    let whole = false;
    while (!whole && takes.length < TAKES) {
      const file = await take(voice, words, join(tmp, `${name}.${takes.length}.wav`));
      if (!file) break;
      takes.push({ file, size: statSync(file).size });
      takes.sort((a, b) => b.size - a.size);
      whole = takes.length > 1 && takes[1].size > takes[0].size * SAME;
    }
    if (whole) out.set(x, takes[0].file);
  }
  return out;
}
/** says phrases of one language and writes the clips. Returns the phrases that worked */
async function render(batch, tmp, folder) {
  const brought = batch.filter(([name]) => existsSync(join(folder, `${name}.wav`)));
  if (brought.length && brought.length < batch.length) return [...(await render(brought, tmp, folder)), ...(await render(batch.filter((x) => !brought.includes(x)), tmp, folder))]; // prettier-ignore
  const [voice, rate, pitch] = voiceOf(batch[0], folder);
  if (!rate) {
    await shape(batch, batch.map(([name]) => join(folder, `${name}.wav`)), tmp); // prettier-ignore
    return batch;
  }
  const wavs = await sayWhole([voice, rate, pitch], batch, tmp);
  const said = [...wavs.keys()];
  if (said.length) await shape(said, [...wavs.values()], tmp);
  return said;
}
const hasWav = ([name], folder) => existsSync(join(folder, `${name}.wav`));
const voiceOf = (x, folder) => (VOICES[x[1]].length > 1 || hasWav(x, folder) ? VOICES[x[1]] : STAND_IN);
/** the next phrases that share a language */
const helping = (todo) => {
  const lang = todo[0][1];
  return todo.filter((x) => x[1] === lang).slice(0, BATCH);
};

async function main(limit = Infinity, folder = '') {
  const start = Date.now();
  for (const [voice, rate] of [...Object.values(VOICES), STAND_IN]) if (rate) insistOn(voice);
  const real = names(`${OUT}/real`);
  const list = script(data('net'), data('trips'));
  const mark = shaping();
  const sig = ([, , words], voice) => [voice.join('/'), mark, words].join('|');
  const clip = ([name]) => existsSync(`${OUT}/made/${name}.mp3`);
  const done = existsSync(DONE) ? JSON.parse(readFileSync(DONE)) : {};
  mkdirSync(`${OUT}/made`, { recursive: true });
  const stale = list.filter((x) => done[x[0]] !== sig(x, VOICES[x[1]]) || !clip(x));
  const standing = (x) => clip(x) && done[x[0]] !== sig(x, STAND_IN) && !done[x[0]]?.startsWith(STAND_IN[0]); // said by the proper voice, only not anew
  let todo = stale.filter((x) => VOICES[x[1]].length > 1 || hasWav(x, folder) || (!standing(x) && done[x[0]] !== sig(x, STAND_IN)) || !clip(x));
  const without = stale.length - todo.length;
  const tmp = mkdtempSync(join(tmpdir(), 'voice-'));
  let made = 0;
  const missed = []; // phrases the voice would not say whole this time
  try {
    const work = async () => {
      while (todo.length && (Date.now() - start) / 1000 < limit) {
        const batch = helping(todo);
        todo = todo.filter((x) => !batch.includes(x));
        const said = await render(batch, tmp, folder);
        for (const x of said) done[x[0]] = sig(x, voiceOf(x, folder));
        made += said.length;
        if (said.length < batch.length) missed.push(...batch.filter((x) => !said.includes(x)).map((x) => x[0]));
        writeFileSync(DONE, JSON.stringify(done, null, 0));
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
  } finally {
    rmSync(tmp, { recursive: true });
  }
  const wanted = new Set(list.map((x) => x[0]));
  for (const n of names(`${OUT}/made`)) if (!wanted.has(n)) rmSync(`${OUT}/made/${n}.mp3`);
  writeFileSync(DONE, JSON.stringify(Object.fromEntries(list.filter((x) => done[x[0]]).map((x) => [x[0], done[x[0]]])), null, 1));
  writeFileSync(`${OUT}/index.json`, JSON.stringify({ real, made: names(`${OUT}/made`), fit: names(`${OUT}/fit`) }));
  if (missed.length) process.stdout.write(`not said whole, run again: ${missed.join(', ')}\n`);
  process.stdout.write(`${made} said, ${todo.length + missed.length} left, ${without} without a wav, ${list.length} phrases by the computer, ${real.length} real\n`);
}

main(process.argv[2] ? +process.argv[2] : undefined, process.argv[3]);
