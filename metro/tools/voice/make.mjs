// Makes the announcers' clips in public/metro/audio/voice from the sentences in script.mjs.
// Marathi and Hindi are said by Soumya, the Mac's Kannada voice (see indic.mjs for why), English by Tara, its Indian English one: computer voices, all of them.
// Usage: node metro/tools/voice/make.mjs [seconds]      only new or changed clips are said again; with [seconds] it stops after that time and carries on next time
// macOS only; needs ffmpeg and /usr/bin/python3 with numpy.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { places, script } from './script.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOP = join(HERE, '../../..');
const OUT = join(TOP, 'public/metro/audio/voice');
const DONE = join(TOP, 'metro/data-src/sound/voice.json'); // what each clip on disk says, and with which settings
/** voice and words a minute: an announcer's pace, not a reader's */
const VOICES = { mr: ['Soumya', 160], hi: ['Soumya', 160], en: ['Tara', 160] };
const BATCH = 16;
const AT_ONCE = 5;
const TAKES = { least: 3, most: 10 }; // of one clip
const SAME = 0.01; // takes whose lengths differ by a smaller share are the same
/** seconds a sentence takes at least: so many to begin with and so many for every letter, measured over a thousand clips; whole ones take 0.66 of the usual time or more */
const PACE = { mr: [0.05, 0.167], hi: [0.13, 0.162], en: [0.22, 0.072] };
const LEAST = 0.6;
const WAV = 44100 * 2; // bytes a second of a take
const MP3 = 24000 / 8; // and of a clip: BITS in shape.py
const PATIENCE = 12000; // ms for one take: the voice sometimes never comes back
const run = promisify(execFile);
const write = (text) => process.stdout.write(`${text}\n`);

/** `say` quietly takes the Mac's own voice for a name it does not know */
function insistOnVoices() {
  const known = execFileSync('say', ['-v', '?'], { encoding: 'utf8' }).split('\n');
  for (const [voice] of Object.values(VOICES)) {
    if (!known.some((l) => l.startsWith(`${voice} `)))
      throw new Error(`The voice ${voice} is not on this Mac: add it under System Settings, Accessibility, Spoken Content`);
  }
}
async function take([voice, rate], words, file) {
  try {
    await run('nice', ['say', '-v', voice, '-r', String(rate), '--data-format=LEI16@44100', '-o', file, words], { timeout: PATIENCE, killSignal: 'SIGKILL' });
    return existsSync(file) ? { file, size: statSync(file).size } : null;
  } catch (e) {
    if (!e.killed) throw e;
    return null;
  }
}
const least = ({ lang, read }) => LEAST * (PACE[lang][0] + PACE[lang][1] * [...read.matchAll(/[\p{L}\p{N}]/gu)].length);
const clipFile = ({ id, lang }) => join(OUT, lang, `${id}.mp3`);
/** whether a clip is on disk, and long enough for its words */
const isWhole = (clip) => existsSync(clipFile(clip)) && statSync(clipFile(clip)).size / MP3 > least(clip);
/**
 * The voice says a sentence in the same way nearly every time, but now and then it breaks off or stumbles, and then the take is shorter or longer.
 * So each is said again until one length has clearly won.
 */
async function sayWhole(clip, tmp) {
  const { id, lang, read } = clip;
  const takes = [];
  for (let i = 0; i < TAKES.most; i++) {
    const one = await take(VOICES[lang], read, join(tmp, `${lang}-${id}.${i}.wav`));
    if (one && one.size / WAV > least(clip)) takes.push(one);
    const votes = takes.map((x) => takes.filter((y) => Math.abs(x.size - y.size) < SAME * x.size).length);
    const most = Math.max(0, ...votes);
    if (i + 1 >= TAKES.least && most > 1 && most * 2 > takes.length) return takes[votes.indexOf(most)].file;
  }
  return null;
}
async function render(batch, tmp) {
  const jobs = [];
  for (const clip of batch) {
    const said = await sayWhole(clip, tmp);
    if (said) jobs.push({ clip, said, out: clipFile(clip), hall: clip.hall, lang: clip.lang });
  }
  if (!jobs.length) return [];
  const list = join(tmp, `${batch[0].lang}-${batch[0].id}.json`);
  writeFileSync(list, JSON.stringify(jobs.map(({ said, out, hall, lang }) => ({ said, out, hall, lang }))));
  await run('nice', ['/usr/bin/python3', join(HERE, 'shape.py'), list]);
  for (const { said } of jobs) rmSync(said.replace(/\.\d+\.wav$/, '.0.wav'), { force: true });
  return jobs.map((j) => j.clip);
}
const readJson = (file, otherwise) => (existsSync(file) ? JSON.parse(readFileSync(file)) : otherwise);

/** tells the game which clips there are, which stations share theirs, and what the lines are called */
function writeIndex(net, clips) {
  const { stations, same, codes, labels, written } = places(net);
  const missing = clips.filter((c) => !isWhole(c)).map(({ id, lang }) => `${lang}/${id}`);
  const lines = Object.fromEntries(Object.entries(net.lines).map(([id, l]) => [l.name, id]));
  const go = stations.filter((s) => s.go).map((s) => s.c);
  writeFileSync(join(OUT, 'index.json'), JSON.stringify({ names: written, go, same, codes, lines, labels, missing }));
}
function dropOld(clips) {
  const wanted = new Set(clips.map(({ id, lang }) => `${lang}/${id}.mp3`));
  for (const lang of Object.keys(VOICES)) for (const f of readdirSync(join(OUT, lang))) if (!wanted.has(`${lang}/${f}`)) rmSync(join(OUT, lang, f));
}

async function main(limit = Infinity) {
  const start = Date.now();
  insistOnVoices();
  const net = readJson(join(TOP, 'public/metro/net.json'));
  const clips = script(net);
  const mark = createHash('sha1').update(readFileSync(join(HERE, 'shape.py'))).digest('hex').slice(0, 8); // prettier-ignore
  const sig = ({ lang, read }) => [...VOICES[lang], mark, read].join('|');
  const key = ({ id, lang }) => `${lang}/${id}`;
  const done = readJson(DONE, {});
  for (const lang of Object.keys(VOICES)) mkdirSync(join(OUT, lang), { recursive: true });
  mkdirSync(dirname(DONE), { recursive: true });
  const todo = clips.filter((c) => done[key(c)] !== sig(c) || !isWhole(c));
  const save = () => writeFileSync(DONE, JSON.stringify(Object.fromEntries(clips.filter((c) => done[key(c)]).map((c) => [key(c), done[key(c)]])), null, 1)); // prettier-ignore
  const tmp = mkdtempSync(join(tmpdir(), 'metro-voice-'));
  let made = 0;
  const work = async () => {
    while (todo.length && (Date.now() - start) / 1000 < limit) {
      for (const c of await render(todo.splice(0, BATCH), tmp)) {
        done[key(c)] = sig(c);
        made++;
      }
      save();
      writeIndex(net, clips);
    }
  };
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, work));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  dropOld(clips);
  save();
  writeIndex(net, clips);
  const missing = clips.filter((c) => done[key(c)] !== sig(c) || !isWhole(c)).map(key);
  write(`${made} made, ${missing.length} of ${clips.length} still to do${missing.length ? `: ${missing.slice(0, 20).join(' ')}` : ''}`);
}

await main(process.argv[2] ? +process.argv[2] : undefined);
