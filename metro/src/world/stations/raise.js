// Puts one station together in small steps, so that no frame of the game has to wait for it. Needs no browser: tests can build and measure stations too.
import { Kits } from './kit.js';
import { artCells, panelCells } from './cells.js';
import { hall } from './bore/hall.js';
import { fittings } from './bore/fittings.js';
import { gates, screen } from './gates.js';
import { ceilingOf } from './bore/ceilings.js';
import { entrances } from './bore/entrances.js';
import { hallShade } from './shade.js';
import { openStation } from './via/station.js';

const NAMES = ['main', 'small', 'floor', 'glass', 'glow', 'sign', 'panel', 'leaf', 'pane'];
export const cells = () => ({ ...artCells(), panel: panelCells() });
const originOf = (p) => ({ x: p.x, y: p.y, z: p.z });

/**
 * @param {object} p plan
 * @returns {Generator<void, Record<string, Kits>>} the parts of the station: `hall` is only seen from below ground, `street` only from above, `open` always
 */
export function* raise(p) {
  const art = cells();
  if (p.kind === 'bore') {
    const k = new Kits(p.frame, originOf(p), NAMES, true);
    k.shade(hallShade(p, ceilingOf(p).lamps, ceilingOf(p).height));
    yield* hall(k, p, art);
    yield* screen(k, p, 1, 0, art);
    yield* screen(k, p, -1, 1, art);
    yield* fittings(k, p, art);
    const street = new Kits(p.frame, originOf(p), NAMES, false);
    yield* entrances(street, p, art);
    return { hall: k, street };
  }
  const open = new Kits(p.frame, originOf(p), NAMES, false);
  yield* openStation(open, p, art, gates);
  return { open };
}
