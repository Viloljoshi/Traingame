import fs from 'node:fs';
import { CLATTERS, KNOCKS, cutSheet } from '../src/audio/dsp/hits.js';

/** a mono 16-bit sheet of knocks, read without a browser */
function sheet(name, count) {
  const b = fs.readFileSync(new URL(`../public/audio/${name}.wav`, import.meta.url));
  const at = b.indexOf('data') + 8;
  const wave = Float32Array.from({ length: (b.length - at) >> 1 }, (_, i) => b.readInt16LE(at + i * 2) / 32768);
  return cutSheet(wave, count, b.readUInt32LE(24));
}
/** what the game hands the audio thread when its sound has loaded */
export const recordedKnocks = () => ({ knocks: sheet('knocks', KNOCKS), clatter: sheet('clatter', CLATTERS) });
