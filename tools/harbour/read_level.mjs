// The network before the station tracks are added: the Central and Western lines with the Harbour lines beside them.
import fs from 'node:fs';
import { src } from '../lib.mjs';

/** @returns {object} a fresh copy, as net.json has it */
export function readLevel() {
  const [net, more] = ['net_level.json', 'net_harbour.json'].map((f) => JSON.parse(fs.readFileSync(src(f))));
  return {
    ...net,
    stations: { ...net.stations, ...more.stations },
    lines: { ...net.lines, ...more.lines },
    order: { ...net.order, HB: more.order },
    routes: { ...net.routes, ...more.routes },
  };
}
