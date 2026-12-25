// What each notch of the handle asks for. The four power notches of a DC rake are resistance and series running, then full series, then weakened
// field; a three-phase rake asks its computers for a share of the acceleration, which lets go at a speed that belongs to the notch.

export const NOTCHES = 4;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** share of the full pull from a stand, speed (m/s) up to which it is held, how fast it falls away after that, speed at which nothing is left */
const POWER = {
  dc: [
    [0.27, 1.3, 1.3, 4.4],
    [0.52, 4.2, 1.2, 14],
    [0.82, 7.6, 0.9, 25],
    [1, 99, 0, 999],
  ],
  threePhase: [
    [0.25, 1.9, 1, 4.2],
    [0.5, 7, 1, 17],
    [0.78, 11, 0.8, 27.5],
    [1, 99, 0, 999],
  ],
};
/** share of full service braking at each brake notch */
export const BRAKE = [0.18, 0.41, 0.67, 1];
const RESISTANCE_STEPS = 22; // between a stand and full running on the older DC stock
const RUNNING = 9.5; // m/s at which the last resistance is out

/** which resistance step a DC rake has reached */
export const dcStep = (v) => Math.floor(clamp(v / RUNNING) * RESISTANCE_STEPS);
/** the current sags as the train gathers speed on one step and jumps up again at the next: a factor around 1 */
export const dcTug = (v) => {
  const x = clamp(v / RUNNING) * RESISTANCE_STEPS;
  return x >= RESISTANCE_STEPS ? 1 : 1.03 - 0.06 * (x - Math.floor(x));
};

function pullOf([start, hold, fall, end], v) {
  const s = v <= hold ? start : start * (hold / v) ** fall;
  return s * clamp((end - v) / (end * 0.3));
}
/** between two notches the answer lies between theirs */
function between(position, at) {
  const x = clamp(position) * NOTCHES;
  const i = Math.min(NOTCHES - 1, Math.floor(x));
  const low = i ? at(i - 1) : 0;
  return low + (at(i) - low) * (x - i);
}
/** @param {object} rake @param {number} position 0..1 of the power side @param {number} v m/s @returns {number} 0..1, share of what the motors can pull at this speed */
export function powerDemand(rake, position, v) {
  const table = rake.whine === 'dc' ? POWER.dc : POWER.threePhase;
  return between(position, (i) => pullOf(table[i], v));
}
/** @param {object} rake @param {number} position 0..1 of the brake side @returns {number} m/s² asked for */
export const brakeDemand = (rake, position) => between(position, (i) => BRAKE[i]) * rake.brake;
/** the brake position that gives a wanted deceleration, the other way round */
export function brakePosition(rake, b) {
  const share = clamp(b / rake.brake);
  const i = BRAKE.findIndex((s) => share <= s);
  const low = i ? BRAKE[i - 1] : 0;
  return (i + (share - low) / (BRAKE[i] - low)) / NOTCHES;
}
