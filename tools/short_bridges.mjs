// The map tags whole stretches of line as a bridge where only a drain or a lane runs under them. Measured on satellite pictures, the real
// opening lies at the end away from Churchgate and is short; this trims the tagged stretch to it.
// usage: node tools/short_bridges.mjs   (rewrites public/data/net.json; running it again changes nothing)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const STEP = 20; // metres between two flags
const BRIDGE = '1';
/** where along the line, metres from the station away from Mumbai, and how many metres are really bridge */
export const SHORT = {
  BA: [-494, 60, 420],
  ADH: [490, 40],
  JOS: [617, 40],
  RMAR: [450, 60],
  GMN: [455, 40],
  KILE: [900, 40],
  BVI: [950, 40],
};
const NEAR = 150; // how far to either side the tagged stretch may reach, if no third number says otherwise

/** @param {string} fl one flag every 20 m @param {number} dir 1 when metres grow away from Mumbai @param {number} at metres along the line @param {number} keep metres of bridge to leave @param {number} [reach] metres to either side to look @returns {string} */
export function trim(fl, dir, at, keep, reach = NEAR) {
  const f = [...fl];
  const [a, b] = [at - reach, at + reach].map((s) => Math.max(0, Math.min(f.length - 1, Math.round(s / STEP))));
  const on = [];
  for (let i = a; i <= b; i++) if (f[i] === BRIDGE) on.push(i);
  const far = dir > 0 ? on.reverse() : on; // the end away from Mumbai first
  for (const i of far.slice(Math.round(keep / STEP))) f[i] = '0';
  return f.join('');
}

function main() {
  const file = new URL('../public/data/net.json', import.meta.url);
  const net = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [id, l] of Object.entries(net.lines)) {
    if (!id.startsWith('W_')) continue;
    for (const [code, [off, keep, reach]] of Object.entries(SHORT)) {
      const st = l.st[code];
      if (st !== undefined) l.fl = trim(l.fl, l.dir, st + l.dir * off, keep, reach);
    }
  }
  fs.writeFileSync(file, JSON.stringify(net));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
