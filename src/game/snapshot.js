// A whole game as plain data: what was chosen, all railways as they are now, and the driver's desk.
import { packSim, restoreSim, values } from '../sim/state.js';

const CHOSEN = ['rake', 'cars', 'day', 'wet', 'chaos', 'aws', 'feel', 'quality'];
const DESK = ['awsWarn', 'awsLimit', 'score', 'seen'];
const OWN = new Set(['vents', 'guard', 'crashed', 'finished', 'buffer']); // of the player: made anew, or never saved
const MOVING = ['notching', 'pilot'];

/** can this game be saved? Not after a collision, and not when the run is over */
export const canSave = (game) => !!game.go && !game.p.crashed && !game.p.finished;

/** @param {import('./player.js').Player} p @returns {object} */
export function packPlayer(p) {
  return {
    is: values(p, OWN),
    desk: structuredClone(Object.fromEntries(DESK.map((k) => [k, p[k] ?? null]))),
    moving: MOVING.map((k) => values(p[k])),
    follow: [values(p.drive.pull), values(p.drive.press)],
    warned: p.warned ? p.t.path.sig.findIndex((q) => q.g === p.warned.g) : -1,
  };
}
/** @param {import('./player.js').Player} p @param {object} d from packPlayer */
export function restorePlayer(p, d) {
  Object.assign(p, d.is, structuredClone(d.desk));
  p.seen ||= undefined;
  MOVING.forEach((k, i) => Object.assign(p[k], d.moving[i]));
  [p.drive.pull, p.drive.press].forEach((f, i) => Object.assign(f, d.follow[i]));
  p.warned = p.t.path.sig[d.warned];
  p.events = [];
}
/** @param {import('./game.js').Game} game @returns {object} plain data for JSON */
export function packGame({ p, sim, neighbours, o, cams }) {
  return {
    train: [p.t.trip.sys, p.t.trip.n],
    chosen: { ...Object.fromEntries(CHOSEN.map((k) => [k, o[k]])), auto: p.o.auto, from: o.from ?? o.startStop ?? 0 },
    seed: sim.o.seed,
    view: cams?.view || 'cab',
    own: packSim(sim),
    others: [...neighbours.sims].map(([sys, s]) => [sys, packSim(s)]),
    player: packPlayer(p),
  };
}
/** gives a game that has just been made for the same train and hour the state of the saved one @param {object} game @param {object} d from packGame @param {object[]} trips */
export function restoreGame({ p, sim, neighbours }, d, trips) {
  for (const [sys, x] of d.others) {
    const other = neighbours.sims.get(sys);
    if (!other) throw new Error(`Unknown railway ${sys} in the saved game`);
    restoreSim(other, x, trips);
  }
  restoreSim(sim, d.own, trips, (x) => (x.is.player ? p.t : undefined));
  if (!sim.trains.includes(p.t)) throw new Error('The saved game has no train to drive');
  restorePlayer(p, d.player);
  for (const s of [...neighbours.sims.values(), sim]) s.mark();
}
