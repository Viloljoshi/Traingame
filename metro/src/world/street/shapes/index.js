// The forms by name. `far` forms take the place of the first ones at a distance.
import { chai, coconut, covered, flowers, fruit, juice, snack, spread, tapri, tapriShut, veg } from './stalls.js';
import { banner, bins, dog, feeder, hoarding, planter, pots, rail, shelter, stop } from './fixtures.js';
import { auto, bike, hatch, scooter, sedan, suv, taxi } from './parked.js';

const RICH = {
  chai,
  coconut,
  flowers,
  fruit,
  juice,
  snack,
  spread,
  tapri,
  veg,
  bike,
  scooter,
  rail,
  pots,
  planter0: planter(0),
  planter1: planter(1),
  planter2: planter(2),
};
const PLAIN = {
  covered,
  tapriShut,
  shelter,
  stop,
  feeder,
  bins,
  dog,
  auto,
  taxi,
  hatch,
  sedan,
  suv,
  ...Object.fromEntries(
    [0, 1, 2, 3].flatMap((k) => [
      [`banner${k}`, banner(k)],
      [`hoarding${k}`, hoarding(k)],
    ]),
  ),
};
/** @returns {Record<string, {near: import('three').BufferGeometry, far?: import('three').BufferGeometry}>} */
export function forms() {
  const out = {};
  for (const [k, f] of Object.entries(RICH)) out[k] = { near: f({ fine: true }), far: f({ fine: false }) };
  for (const [k, f] of Object.entries(PLAIN)) out[k] = { near: f({ fine: true }) };
  return out;
}
