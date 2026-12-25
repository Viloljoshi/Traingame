// Puts one train's cab together from its room, desk and fittings. Needs no browser: pictures are only planned here and drawn later.
import { LOOKS } from './looks.js';
import { Kit } from './kit.js';
import { buildShell, frontOf } from './shell.js';
import { buildDesk } from './desk.js';
import { buildOldDesk } from './deskOld.js';
import { furnish } from './room.js';
import { trim } from './trim.js';

/**
 * everything the cab of one train is made of
 * @param {object} rake an entry of RAKES @param {string} id its name
 * @returns {{kit: Kit, front: object, look: object, panes: object[], sides: object[], eye: number[], card: object}} eye in car space, metres
 */
export function buildCab(rake, id) {
  const look = LOOKS[id] || (rake.ac ? LOOKS.medhaac : LOOKS.icf15);
  const f = frontOf(rake, id);
  const kit = new Kit();
  const { front, sides } = buildShell(kit.body, f, look);
  const old = look.style === 'old';
  const d = (old ? buildOldDesk : buildDesk)(kit, f, look);
  const card = furnish(kit, f, d, look);
  trim(kit, f, look);
  return { kit, front: f, look, panes: front, sides, eye: old ? [f.nose - 1.0, 0.95, 2.72] : [f.nose - 1.45, 0.72, 2.66], card };
}
