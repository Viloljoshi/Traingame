// Pictures of the running game for checking work: opens it in a headless browser, runs steps, saves a picture after each.
// Usage (from the folder of the copy you work in): node tools/shot.mjs <query> <steps.mjs> <out-prefix> [width height]
// It serves the folder it is started in by itself and stops again when done.
// steps.mjs exports default [{ name, js }]: js runs in the page (helpers go(n), free(...), front(...), door(...) are there).
// At most two pictures are taken at a time on this machine: others wait for their turn.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [, , query, steps, out, width = 1440, height = 810] = process.argv;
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
const HELPERS = `
  const st = document.createElement('style');
  st.textContent = '#panel{display:none!important}';
  document.head.append(st);
  window.go = (n = 1, dt = 0.033) => { const g = __game; g.paused = false; for (let i = 0; i < n; i++) g.frame(dt); };
  // free camera: ahead of the own train's front, metres to the right, metres above the rail, looking at a point given the same way
  window.free = (ahead, side, up, toAhead = 0, toSide = 0, toUp = 2) => {
    const g = __game, t = g.p.t; g.cams.set('free');
    const at = (a, s, h) => { const q = t.path.at(t.p + a, {}); return [q.x + q.ty * s, q.y - q.tx * s, q.z + h]; };
    const a = at(ahead, side, up), b = at(toAhead, toSide, toUp), F = g.cams.free;
    F.p.set(a[0], a[2], -a[1]);
    F.yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
    F.pitch = Math.atan2(b[2] - a[2], Math.hypot(b[0] - a[0], b[1] - a[1]));
    go(3);
  };
  // free camera at map coordinates (metres east, north, up) looking at another point
  window.map = (x, y, z, tx, ty, tz) => {
    const g = __game; g.cams.set('free'); const F = g.cams.free; F.p.set(x, z, -y); // switching makes a new one
    F.yaw = Math.atan2(ty - y, tx - x); F.pitch = Math.atan2(tz - z, Math.hypot(tx - x, ty - y)); go(3);
  };
  window.front = (d = 6, side = 0.8, up = 2.9) => free(d, side, up, 0, 0, 2.4);
`;
const release = await turn();
const begun = Date.now();
const since = (what) => process.env.TIMES && say(`${what}: ${((Date.now() - begun) / 1000).toFixed(1)} s`);
let browser;
let server;
const errors = [];
try {
  // a cache of its own as well: the usual one belongs to the server the game is played on
  const cacheDir = path.join(LOCKS, `vite${release.place}`);
  server = await createServer({
    root: process.cwd(),
    cacheDir,
    logLevel: 'error',
    server: { port: 5400 + (process.pid % 500), strictPort: false, hmr: false, watch: null },
  });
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
      `--window-size=${width},${+height + 90}`,
      '--disable-background-timer-throttling',
    ],
  });
  const page = browser.pages()[0] || (await browser.newPage());
  since('browser');
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('console', (m) => m.text().startsWith('T:') && since(m.text()));
  await page.addInitScript(() => {
    if (location.hash !== '#times') return;
    new MutationObserver(() => console.log(`T:${document.querySelector('#load span')?.textContent}`)).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await page.goto(`http://localhost:${port}/?${query.replace(/^\?/, '')}${process.env.TIMES ? '#times' : ''}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__game?.go, null, { timeout: +(process.env.WAIT || 90000) });
  await page.evaluate(HELPERS);
  await page.evaluate('__r.setAnimationLoop(null)'); // from here on only go(n) moves the game
  const cdp = await browser.newCDPSession(page);
  since('ready');
  const { default: list } = await import(pathToFileURL(path.resolve(steps)));
  for (const { name, js, wait = 300 } of list) {
    since(name);
    const value = await page.evaluate(`(async () => { ${js} })()`);
    await page.waitForTimeout(wait);
    if (name[0] !== '-') await page.evaluate('new Promise((r) => { go(2); requestAnimationFrame(() => requestAnimationFrame(r)); })');
    if (value !== undefined) say(`${name}: ${JSON.stringify(value)}`);
    if (name[0] === '-') continue;
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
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
