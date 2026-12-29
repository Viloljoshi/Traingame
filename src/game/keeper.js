// Saves the game being played: when asked to, and by itself every so often, so that closing the page loses next to nothing.
import { hm } from '../ui/dom.js';
import { AUTO } from './saves.js';
import { canSave, packGame } from './snapshot.js';

const EVERY = 30; // seconds between two savings by itself

/** what the list of saved games says about one @param {object} game */
export function headOf({ p, sim, net }) {
  const { trip, state, stops, si } = p.t;
  const name = (c) => (c === 'CSMT' ? c : net.stations[c]?.n || c); // its full name fills two lines
  const s = stops[Math.min(si, stops.length - 1)];
  return { title: `${hm(trip.s[0][1])} ${name(trip.s[0][0])} to ${name(trip.to)}`, where: `${hm(sim.t / 60)}, ${state === 'dwell' ? 'at' : 'before'} ${name(s.c)}` };
}
/** watches over one game and saves it */
export class Keeper {
  /** @param {object} game @param {import('./saves.js').Saves} saves @param {string} [id] the saved game it was started from */
  constructor(game, saves, id) {
    Object.assign(this, { game, saves });
    this.id = id === AUTO ? undefined : id;
    this.wait = EVERY;
    this.full = false; // has the player been told that there is no room?
  }
  /** @returns {{ok: boolean, text: string}} what to tell the player */
  save() {
    if (!canSave(this.game)) return { ok: false, text: 'This run is over and cannot be saved' };
    try {
      this.id = this.saves.save(packGame(this.game), { id: this.id, ...headOf(this.game) });
      return { ok: true, text: 'Game saved' };
    } catch (e) {
      return { ok: false, text: e.message };
    }
  }
  /** @param {number} dt seconds played */
  update(dt) {
    this.wait -= dt;
    if (this.wait <= 0) this.auto();
  }
  /** saves without being asked; if there is no room for it, says so once */
  auto() {
    this.wait = EVERY;
    if (!canSave(this.game)) return;
    try {
      this.saves.save(packGame(this.game), { id: AUTO, ...headOf(this.game) });
      this.full = false;
    } catch (e) {
      if (this.full) return;
      this.full = true;
      this.game.hud?.message({ kind: 'warn', text: `Not saved by itself. ${e.message}` });
    }
  }
  /** the run is over: there is nothing to go on with */
  over() {
    this.saves.remove(AUTO);
  }
}
