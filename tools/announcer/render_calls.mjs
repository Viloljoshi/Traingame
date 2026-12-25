// Writes finished announcements to WAV exactly as the game plays them: the same code, loudspeakers and clips, in a browser that renders to memory.
// Usage (from the root of the project): node tools/announcer/render_calls.mjs calls.mjs out_dir
// calls.mjs exports default [{ name, call, on, level, crowd, second }]: call as for sentence() in src/audio/announce.js; on 'car', 'near' or 'far';
// Beside each WAV a .txt says when each clip begins, to look at the joins.
// crowd: loudness of the platform's murmur beneath it; second: { call, after } another call from the far loudspeakers, after so many seconds.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [, , list, out] = process.argv;
if (!list || !out) throw new Error('usage: node tools/announcer/render_calls.mjs calls.mjs out_dir');
const { chromium } = createRequire(path.join(os.homedir(), '.claude/skills/gstack/package.json'))('playwright-core');
const CACHE = path.join(os.homedir(), 'Library/Caches/ms-playwright');
const executablePath = fs
  .readdirSync(CACHE)
  .filter((d) => /^chromium-\d+$/.test(d))
  .sort((a, b) => b.slice(9) - a.slice(9))
  .flatMap((d) => ['chrome-mac-arm64', 'chrome-mac'].map((m) => path.join(CACHE, d, m, 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')))
  .find((f) => fs.existsSync(f));

/** runs in the page: one announcement as 16-bit samples, base64 */
async function renderInPage({ call, on = 'near', level = 0.66, crowd = 0, second }) {
  const { Announcer, sentence } = await import('/src/audio/announce.js');
  const { Sound } = await import('/src/audio/audio.js');
  const RATE = 32000;
  const make = async (seconds) => {
    const ctx = new OfflineAudioContext(2, Math.ceil(RATE * seconds), RATE);
    const sound = Object.assign(Object.create(Sound.prototype), { ctx, on: true });
    sound.out = sound.gain(1, ctx.destination);
    const ann = new Announcer(sound);
    await ann.say(call, { on, level });
    let at = 0.08;
    const marks = [];
    for (const { file, gap } of sentence(call, await ann.ready())) {
      const { from, to } = await ann.clip(file);
      marks.push(`${(at += gap).toFixed(3)} ${file}`);
      at += to - from;
    }
    if (second) {
      ann.speakers.far.level(0.3, undefined, 0.01);
      const parts = sentence(second.call, await ann.ready());
      const clips = await Promise.all(parts.map((x) => ann.clip(x.file)));
      ann.speakers.far.play(clips, parts.map((x) => x.gap), second.after); // prettier-ignore
    }
    if (crowd) {
      const src = ctx.createBufferSource();
      src.buffer = await sound.fetchClip('audio/platform.mp3');
      src.connect(sound.gain(crowd, sound.out));
      src.start(0, 40);
    }
    return { ctx, marks, length: Math.max(ann.speakers[on].until, second ? ann.speakers.far.until : 0) + 1.2 };
  };
  const { length } = await make(1);
  const { ctx, marks } = await make(length);
  const done = await ctx.startRendering();
  const pcm = new Int16Array(done.length * 2);
  for (const ch of [0, 1]) done.getChannelData(ch).forEach((v, i) => (pcm[i * 2 + ch] = Math.max(-1, Math.min(1, v)) * 32767));
  const bytes = new Uint8Array(pcm.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { rate: RATE, marks, data: btoa(text) };
}

function wav(pcm, rate) {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  [16, 0x20001, rate, rate * 4, 0x100004].forEach((v, i) => head.writeUInt32LE(v, 16 + i * 4));
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

const server = await createServer({ root: process.cwd(), logLevel: 'error', server: { port: 5900 + (process.pid % 90), hmr: false, watch: null } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ headless: true, executablePath, args: ['--mute-audio'] });
  const page = await browser.newPage();
  page.on('console', (m) => m.type() === 'error' && process.stderr.write(`${m.text()}\n`));
  const home = `http://localhost:${server.httpServer.address().port}/`;
  await page.route(home, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>announcer</title>' }));
  await page.goto(home);
  fs.mkdirSync(out, { recursive: true });
  const { default: calls } = await import(pathToFileURL(path.resolve(list)));
  for (const c of calls) {
    const { rate, marks, data } = await page.evaluate(renderInPage, c);
    const file = path.join(out, `${c.name}.wav`);
    fs.writeFileSync(file, wav(Buffer.from(data, 'base64'), rate));
    fs.writeFileSync(file.replace(/wav$/, 'txt'), `${marks.join('\n')}\n`);
    process.stdout.write(`${file}\n`);
  }
} finally {
  await browser?.close();
  await server.close();
}
