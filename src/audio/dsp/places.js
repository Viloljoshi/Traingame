// Where the listener is, and what that lets through.
/**
 * open: how much of the steel comes straight through the air and not through the floor, hush: highest pitch let in (Hz), bed: the same for the unbroken roll between the knocks, where wind would live (Hz, no limit if left out), box: how much the room around the ear rings, long: how long (s), wind: how open to the rush of air,
 * lineside: how much is heard of what the track surroundings throw back, rush: how much of the airy, hissing part of the roll gets in, body: rattles and creaks of the coach, air: hiss of valves, motor: motors under the floor, fans: the fans under the ceiling, wheels: what the wheels add
 */
// the cab is a closed room: motor, rail and brakes come up through the floor and no wind gets in
const PLACES = {
  cab: { hush: 5500, bed: 2200, box: 0.5, long: 0.13, wind: 0, lineside: 0.06, rush: 0.12, body: 0.7, air: 0.6, motor: 1, wheels: 0.92, fans: 0.12 },
  coach: { hush: 7500, box: 0.85, long: 0.21, wind: 0.22, lineside: 0.4, rush: 0.6, body: 1, air: 0.5, motor: 0.8, wheels: 1, fans: 1 },
  door: { hush: 14000, open: 0.5, box: 0.3, long: 0.18, wind: 1, lineside: 1, rush: 1, body: 0.4, air: 0.8, motor: 0.85, wheels: 1.1, fans: 0.6 },
  under: { hush: 14000, open: 0.6, box: 0, long: 0.1, wind: 0.8, lineside: 0.5, rush: 1, body: 0, air: 1.2, motor: 1.3, wheels: 1.45, fans: 0 },
  out: { hush: 13000, open: 0.5, box: 0, long: 0.1, wind: 1, lineside: 0.35, rush: 1, body: 0, air: 1, motor: 0.8, wheels: 1.05, fans: 0 },
};
const INDOORS = new Set(['cab', 'coach']);
/** @param {string} place @param {object} voice the rake's sound @returns {object} the place as it is on this rake: sealed coaches shut out the wind, the line and the high notes */
export function placeOn(place, voice) {
  const p = PLACES[place] || PLACES.out;
  if (!INDOORS.has(place)) return { ...p, box: p.box * voice.box }; // nothing stands between this ear and the wheels
  if (!voice.sealed) return { ...p, hush: Math.min(p.hush, voice.hush), box: p.box * voice.box };
  return { ...p, hush: voice.hush, box: p.box * voice.box, wind: 0, lineside: 0.05, rush: Math.min(p.rush, 0.2), air: p.air * 0.55, motor: p.motor * 0.8 };
}
