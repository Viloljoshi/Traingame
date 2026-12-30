// The soft tones before an announcement and before the doors close. Made here, note by note, so that they are nobody's jingle: each operator has its own.

/** frequency in Hz, start in seconds, loudness; the operators of line 1, line 3 and all the others */
const BEFORE = {
  mmopl: [
    [587.3, 0, 1],
    [784, 0.34, 0.8],
  ],
  mmrc: [
    [523.3, 0, 0.9],
    [659.3, 0.26, 0.8],
    [587.3, 0.52, 0.7],
  ],
  mmmocl: [
    [698.5, 0, 0.9],
    [554.4, 0.32, 0.8],
  ],
};
/** doors closing: a quicker pair, said twice or thrice */
const DOORS = { mmopl: [880, 740, 2, 0.24], mmrc: [988, 831, 3, 0.2], mmmocl: [932, 784, 3, 0.22] };
/** partials of a struck bar: ratio, loudness, how fast it dies away */
const PARTIALS = [
  [1, 1, 4.2],
  [2, 0.16, 7],
  [3.01, 0.05, 12],
];
const RATE = 22050;
const LEVEL = 0.16;

/** @param {string} label of a line @returns {'mmopl'|'mmrc'|'mmmocl'} who runs it */
export const operatorOf = (label) => (label === '1' ? 'mmopl' : label === '3' ? 'mmrc' : 'mmmocl');

function strike(out, at, hz, loud, slow) {
  const from = Math.round(at * RATE);
  for (const [ratio, share, dies] of PARTIALS) {
    const w = (2 * Math.PI * hz * ratio) / RATE;
    for (let i = 0; from + i < out.length; i++) {
      const t = i / RATE;
      out[from + i] += LEVEL * loud * share * Math.min(1, t / 0.012) * Math.exp(-t * dies * slow) * Math.sin(w * i);
    }
  }
}
function fadeOut(out) {
  const n = Math.round(0.15 * RATE);
  for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n;
  return out;
}
/** @param {string} operator @returns {Float32Array} the tones before an announcement, 22050 Hz */
export function callTone(operator) {
  const notes = BEFORE[operator];
  const out = new Float32Array(Math.round((notes.at(-1)[1] + 1.1) * RATE));
  for (const [hz, at, loud] of notes) strike(out, at, hz, loud, 1);
  return fadeOut(out);
}
/** @param {string} operator @returns {Float32Array} the tones while the doors begin to close, 22050 Hz */
export function doorTone(operator) {
  const [high, low, times, gap] = DOORS[operator];
  const out = new Float32Array(Math.round((times * 2 * gap + 0.5) * RATE));
  for (let i = 0; i < times * 2; i++) strike(out, i * gap, i % 2 ? low : high, 0.75, 2.2);
  return fadeOut(out);
}
/** @param {BaseAudioContext} ctx @param {Float32Array} tone @returns {AudioBuffer} */
export function toBuffer(ctx, tone) {
  const buffer = ctx.createBuffer(1, tone.length, RATE);
  buffer.copyToChannel(tone, 0);
  return buffer;
}
