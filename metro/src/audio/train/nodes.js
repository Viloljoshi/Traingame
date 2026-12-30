// Small helpers for Web Audio: parameters that glide, shared noise, and the short sounds that are made rather than recorded.

/** Glides a parameter towards a value. Asks the sound card only when the value has really changed, so it can be called every frame. */
export function aim(ctx, param, value, glide = 0.12) {
  const last = param.aimed ?? param.value;
  if (Math.abs(value - last) <= Math.max(1e-5, Math.abs(last) * 0.012)) return;
  param.aimed = value;
  param.setTargetAtTime(value, ctx.currentTime, glide);
}
export function gain(ctx, to, value = 0) {
  const node = ctx.createGain();
  node.gain.value = value;
  if (to) node.connect(to);
  return node;
}
export function filter(ctx, type, frequency, q, to, boost = 0) {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  node.gain.value = boost;
  if (to) node.connect(to);
  return node;
}
function buffer(ctx, seconds, fill) {
  const b = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  fill(b.getChannelData(0), ctx.sampleRate);
  return b;
}
/** white noise, long enough and joined up so that its return is not heard */
export const whiteNoise = (ctx) => buffer(ctx, 11, (d) => d.forEach((_, i) => (d[i] = Math.random() * 2 - 1)));

/** a slow, smooth wandering about 0 (RMS 1): what keeps made tones from standing still */
export function wander(ctx, hz) {
  return buffer(ctx, 13, (d, rate) => {
    const step = Math.max(1, Math.round(rate / hz / 2));
    const n = Math.floor(d.length / step);
    const points = Array.from({ length: n }, () => (Math.random() + Math.random() + Math.random() - 1.5) * 2.2);
    for (let i = 0; i < d.length; i++) {
      const u = i / step;
      const k = u - Math.floor(u);
      const a = points[Math.floor(u) % n];
      d[i] = a + (points[(Math.floor(u) + 1) % n] - a) * k * k * (3 - 2 * k);
    }
  });
}
/** a source that goes round for ever */
export function endless(ctx, sound, to, from = Math.random() * sound.duration) {
  const s = ctx.createBufferSource();
  s.buffer = sound;
  s.loop = true;
  if (to) s.connect(to);
  s.start(0, from);
  return s;
}
/** One wheel over a gap in the rail: a dull blow of the axle, and the rail and the bogie ringing for an instant. */
export function knockSound(ctx) {
  const modes = [
    [62, 0.5, 26],
    [190, 0.5, 42],
    [330, 0.42, 55],
    [520, 0.3, 70],
    [840, 0.14, 95],
  ].map(([hz, loud, dies]) => [2 * Math.PI * hz * (0.9 + 0.2 * Math.random()), loud * (0.7 + 0.6 * Math.random()), dies]);
  return buffer(ctx, 0.2, (d, rate) => {
    let soft = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      soft += ((Math.random() * 2 - 1) * Math.exp(-t * 90) - soft) * 0.09;
      let y = soft * 1.1;
      for (const [w, loud, dies] of modes) y += loud * Math.sin(w * t) * Math.exp(-t * dies);
      d[i] = 0.42 * y * Math.min(1, t / 0.0025) * Math.min(1, (0.2 - t) / 0.03);
    }
  });
}
/** Plays a sound once. Nothing is kept: the nodes go when it ends. */
export function once(ctx, sound, to, { at = ctx.currentTime, loud = 1, rate = 1 } = {}) {
  const s = ctx.createBufferSource();
  const g = gain(ctx, to, loud);
  s.buffer = sound;
  s.playbackRate.value = rate;
  s.connect(g);
  s.onended = () => g.disconnect();
  s.start(at);
  return s;
}
