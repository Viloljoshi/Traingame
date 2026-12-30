// Pictures of any page of the metro for checking work: opens it in a headless browser, runs steps, saves a picture after each.
// Usage (from the top folder): node metro/tools/shot.mjs <page path, such as metro.html?line=3> <steps.mjs> <out-prefix> [width height]
// The page sets window.__ready = true when it can be looked at; READY=<expression> waits for something else.
// It serves the folder it is started in by itself and stops again when done.
// steps.mjs exports default [{ name, js, wait }]: js runs in the page; a name that starts with - takes no picture.
// At most two pictures are taken at a time on this machine: others wait for their turn.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [, , where, steps, out, width = 1440, height = 810] = process.argv;
const { chromium } = createRequire(path.join(os.homedir(), '.claude/skills/gstack/package.json'))('playwright-core');
/** the newest full Chromium that is already on this machine */
const BROWSERS = path.join(os.homedir(), 'Library/Caches/ms-playwright');
const executablePath = fs
  .readdirSync(BROWSERS)
  .filter((d) => /^chromium-\d+$/.test(d))
  .sort((a, b) => b.slice(9) - a.slice(9))
  .flatMap((d) => ['chrome-mac-arm64', 'chrome-mac'].map((m) => path.join(BROWSERS, d, m, 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')))
  .find((f) => fs.existsSync(f));
const LOCKS = process.env.SHOT_LOCKS || path.join(os.tmpdir(), 'mumbai-shots');
const TURNS = 2;
const ROOM = 22; // per cent of memory that must be free before a second game is opened beside the first
const say = (t) => process.stdout.write(`${t}\n`);
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const freeMemory = () => {
  try {
    return parseInt(execFileSync('memory_pressure', ['-Q'], { encoding: 'utf8' }).match(/(\d+)%/)[1], 10);
  } catch {
    return 100; // not a Mac: nothing to go by
  }
};
/** waits until one of the few places is free */
async function turn() {
  fs.mkdirSync(LOCKS, { recursive: true });
  for (;;) {
    for (let i = 0; i < TURNS; i++) {
      if (i && freeMemory() < ROOM) break;
      const file = path.join(LOCKS, String(i));
      if (fs.existsSync(file) && !alive(+fs.readFileSync(file, 'utf8'))) fs.rmSync(file, { force: true });
      try {
        fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
        return Object.assign(() => fs.rmSync(file, { force: true }), { place: i });
      } catch {
        /* taken */
      }
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}
const release = await turn();
const begun = Date.now();
const since = (what) => process.env.TIMES && say(`${what}: ${((Date.now() - begun) / 1000).toFixed(1)} s`);
let browser;
let server;
const errors = [];
try {
  server = await createServer({ root: process.cwd(), logLevel: 'error', server: { port: 5400 + (process.pid % 500), strictPort: false, hmr: false, watch: null } });
  await server.listen();
  const { port } = server.httpServer.address();
  // a profile of its own for each place, so the compiled shaders are kept from one time to the next
  browser = await chromium.launchPersistentContext(path.join(LOCKS, `profile${release.place}`), {
    headless: true,
    executablePath,
    viewport: { width: +width, height: +height },
    args: [
      '--headless=new',
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--mute-audio',
      `--window-size=${width},${+height + 180}`,
      '--disable-background-timer-throttling',
    ],
  });
  const page = browser.pages()[0] || (await browser.newPage());
  since('browser');
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://localhost:${port}/${where.replace(/^\//, '')}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(process.env.READY || 'window.__ready', null, { timeout: +(process.env.WAIT || 90000) });
  const cdp = await browser.newCDPSession(page);
  since('ready');
  const { default: list } = await import(pathToFileURL(path.resolve(steps)));
  for (const { name, js, wait = 300 } of list) {
    since(name);
    const value = await page.evaluate(`(async () => { ${js} })()`);
    await page.waitForTimeout(wait);
    if (name[0] !== '-') await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    if (value !== undefined) say(`${name}: ${JSON.stringify(value)}`);
    if (name[0] === '-') continue;
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: +width, height: +height, scale: 1 },
    });
    fs.writeFileSync(`${out}${name}.png`, Buffer.from(data, 'base64'));
    say(`${out}${name}.png`);
  }
} catch (e) {
  say(`failed: ${e.message}`);
  process.exitCode = 1;
} finally {
  if (errors.length) say(`page errors:\n${[...new Set(errors)].slice(0, 8).join('\n')}`);
  since('done');
  await browser?.close();
  await server?.close();
  since('closed');
  release();
}
