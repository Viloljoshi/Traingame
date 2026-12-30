// Reads the hand-kept station list (names in three languages, place, line).
import fs from 'node:fs';
import { raw, proj } from './geo.mjs';

/** @returns {Map<string, {code: string, en: string, mr: string, hi: string, at: [number, number], line: string, kind: string, direct: boolean}[]>} */
export function readStations() {
  const all = new Map();
  let list = null;
  for (const row of fs.readFileSync(raw('stations.txt'), 'utf8').split('\n')) {
    const line = row.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@')) {
      all.set(line.slice(1), (list = []));
      continue;
    }
    const direct = line.startsWith('>');
    const [code, en, mr, hi, ll, label, kind = 'e'] = line.replace(/^>/, '').split('|');
    const [lat, lon] = (ll || '').split(',').map(Number);
    if (!list || !label || !Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error(`stations.txt: cannot read "${line}"`);
    list.push({ code, en, mr, hi, at: proj(lat, lon), line: label, kind, direct });
  }
  return all;
}
