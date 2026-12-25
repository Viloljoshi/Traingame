// The recorded horn, as sounded by the player and as heard from other trains: farther away duller and later, higher while it comes and lower once it has gone by.
const STEADY = { from: 0.42, to: 1.25 }; // the steady part of the recorded blast, repeated while the key is held
const SOUND = 343; // m/s
const POINTS = 16; // of the curves a passing horn follows
const GAP = 0.2; // seconds between two blasts of one motorman

/** starts the player's own horn @returns {() => void} call to let go of the handle */
export function ownHorn(desk, buffer) {
  const { ctx } = desk;
  const src = ctx.createBufferSource();
  const g = desk.gain(0.75, desk.master);
  Object.assign(src, { buffer, loop: true, loopStart: STEADY.from, loopEnd: STEADY.to });
  src.connect(g);
  g.connect(desk.room);
  src.start();
  return () => {
    const t = ctx.currentTime;
    src.loop = false; // plays out through the recorded tail
    g.gain.setTargetAtTime(0, t + 0.25, 0.25);
    src.stop(t + 1.6);
  };
}

/**
 * what a horn does to the ear while its train goes by
 * @param {number} along metres still to come @param {number} off metres to the side @param {number} closing m/s @param {number} seconds
 * @returns {{pitch: Float32Array, loud: Float32Array, bright: number, late: number}} factors over the time, highest pitch let through, seconds until the first of it arrives
 */
export function passage(along, off, closing, seconds) {
  const pitch = new Float32Array(POINTS);
  const loud = new Float32Array(POINTS);
  for (let i = 0; i < POINTS; i++) {
    const x = along - closing * ((seconds * i) / (POINTS - 1));
    const far = Math.max(4, Math.hypot(x, off));
    pitch[i] = 1 + (closing * x) / far / SOUND;
    loud[i] = 1 / (1 + (far / 90) ** 1.1);
  }
  const far = Math.hypot(along, off);
  return { pitch, loud, bright: 550 + 5200 * Math.exp(-far / 170), late: far / SOUND };
}

/** @param {object} desk the sound desk @param {AudioBuffer} buffer the recording @param {import('./motormen.js').Toot} toot @param {number} level @param {number} pan */
export function distantHorn(desk, buffer, { blasts, pitch, along, off, closing }, level = 0.62, pan = 0) {
  const { ctx } = desk;
  const whole = blasts.reduce((a, b) => a + b + GAP, 0.4);
  const way = passage(along, off, closing, whole);
  const start = ctx.currentTime + 0.02 + way.late;
  const air = desk.filter('lowpass', way.bright, 0.5);
  const near = ctx.createGain();
  near.gain.setValueAtTime(way.loud[0] * level, ctx.currentTime);
  near.gain.setValueCurveAtTime(
    way.loud.map((v) => v * level),
    start,
    whole,
  );
  const side = ctx.createStereoPanner();
  side.pan.value = pan;
  air.connect(near).connect(side).connect(desk.master);
  desk.echo(near, 0.12 + Math.min(0.5, way.late * 0.45));
  let t = start;
  for (const long of blasts) {
    const src = ctx.createBufferSource();
    const lips = desk.gain(0, air);
    Object.assign(src, { buffer, loop: true, loopStart: STEADY.from, loopEnd: STEADY.to });
    const i = Math.min(POINTS - 1, Math.round(((t - start) / whole) * (POINTS - 1)));
    const k = Math.min(POINTS - 1, Math.round(((t + long - start) / whole) * (POINTS - 1)));
    src.playbackRate.setValueAtTime(pitch * way.pitch[i], t);
    src.playbackRate.linearRampToValueAtTime(pitch * way.pitch[k], t + long + 0.1);
    lips.gain.setValueAtTime(0, t);
    lips.gain.linearRampToValueAtTime(1, t + 0.05);
    lips.gain.setValueAtTime(1, t + long);
    lips.gain.setTargetAtTime(0, t + long, 0.06);
    src.connect(lips);
    src.start(t, STEADY.from * (long < 0.4 ? 0.4 : 0));
    src.stop(t + long + 0.45);
    t += long + GAP;
  }
}
