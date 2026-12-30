// What the motors and their inverters are doing at a speed: the law behind the sound of a train pulling away. Pure numbers, no audio.

const WHEEL = Math.PI * 0.86; // metres round a half-worn wheel
const PINION = 17; // teeth of the wheel on the motor's shaft
const POLES = { pmsm: 3 }; // pairs of poles, where they are not two
const SLIP = 0.035; // how far an induction motor's field runs ahead of its rotor at full pull
const ROOM = 1.6; // the inverter lets its switching rise this far above the rate it starts with
const BACK = 0.92; // and goes back to more pulses only this far below that, so it does not hunt between two
const KNEE = 9.5; // m/s from which the pull falls off as speed rises
const LET_GO = [0.7, 2.4]; // m/s between which the motors hand the braking over to the discs
/** how much of the switching is heard: silicon carbide switches cleanly, and with next to no current ripple */
export const LOUDNESS = { gto: 1.3, igbt: 1, pmsm: 0.62, sic: 0.42 };

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/**
 * Pulses in each turn of the field. 0: the inverter still switches at its own fixed rate. As speed rises it locks to the field and then sheds pulses, step by step.
 * @param {{base: number, steps: number[]}} voice @param {number} field Hz @param {number} [now] pulses at present
 */
export function pulses({ base, steps }, field, now = 0) {
  const most = base * ROOM;
  const top = steps[steps.length - 1];
  if (top * field < base * (now ? BACK : 1)) return 0;
  let n = steps[0];
  for (const s of steps) if (s * field <= (s > now && now ? most * BACK : most)) n = s;
  return n;
}
/** how much of the braking the motors do */
export const electric = (v) => smooth(LET_GO[0], LET_GO[1], v);

/**
 * @param {{drive: string, base: number, steps: number[], gear: number}} voice of a rake
 * @param {number} v m/s @param {number} notch -1 full brake .. 1 full power
 * @param {{pulses?: number}} [out] the result of the last call, written over so that nothing is made every frame
 * @returns {{field: number, pulses: number, carrier: number, mesh: number, effort: number, loud: number}}
 *   field, carrier (switching) and mesh (gear teeth) in Hz; effort 0..1 of the motors; loud 0..1 of the inverter
 */
export function motor(voice, v, notch, out = {}) {
  const turns = (v / WHEEL) * voice.gear;
  const slip = voice.drive === 'pmsm' ? 0 : SLIP * notch;
  out.field = Math.max(0, turns * (POLES[voice.drive] || 2) * (1 + slip) + (slip ? slip * 12 : 0));
  out.pulses = pulses(voice, out.field, out.pulses);
  out.carrier = out.pulses ? out.pulses * out.field : voice.base;
  out.mesh = turns * PINION;
  const reach = Math.min(1, KNEE / Math.max(v, 0.1));
  out.effort = clamp(Math.abs(notch)) * (0.35 + 0.65 * reach) * (notch < 0 ? electric(v) : 1);
  // with the wheels still there is only the field being built up, which is hardly heard
  out.loud = out.effort * (0.35 + 0.65 * smooth(0, 2.5, v)) * (1 - 0.45 * smooth(12, 24, v)) * (LOUDNESS[voice.drive] ?? 1);
  return out;
}
