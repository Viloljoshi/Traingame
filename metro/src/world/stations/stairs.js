// A stair with escalators beside it, between any two levels.
const ESCALATOR = 1.18; // width over the balustrades
const STEEL = { rough: 0.32, metal: 0.85, grime: 0.05 };

/**
 * @param {import('./kit.js').Kits} k
 * @param {{d: number, to: number, o: number, w: number, h0: number, h1: number}} f from d at height h0 to `to` at height h1
 * @param {{lit?: number, escalators?: number[], under?: string, side?: string}} [look] escalators: -1 and/or 1, the sides on which they lie
 */
export function flight(k, f, { lit = 1, escalators = [-1], under = '#d7d9d8', side = '#c9cdcf' } = {}) {
  const e = Math.sign(f.to - f.d);
  const run = Math.abs(f.to - f.d);
  const flat = Math.min(0.7, run * 0.06);
  const rise = f.h1 - f.h0;
  /** height of the walking line s metres from the start */
  const level = (s) => f.h0 + rise * Math.max(0, Math.min(1, (s - flat) / (run - 2 * flat)));
  const at = (s) => f.d + e * s;
  const [lo, hi] = [f.o - f.w / 2, f.o + f.w / 2];
  const left = escalators.includes(-1) ? ESCALATOR : 0;
  const right = escalators.includes(1) ? ESCALATOR : 0;
  const part = { k, e, run, flat, rise, level, at, lit, h0: f.h0 };
  steps(part, lo + left, hi - right);
  if (left) escalator(part, lo, lo + left);
  if (right) escalator(part, hi - right, hi);
  soffit(part, lo, hi, under, side);
}
function steps(part, o0, o1) {
  const { k, run, flat, rise, at, lit, h0 } = part;
  const n = Math.max(2, Math.round(Math.abs(rise) / 0.16));
  const go = (run - 2 * flat) / n;
  const m = k.main.look({ lit, rough: 0.55, grime: 0.1 });
  const up = Math.sign(rise);
  const tread = '#b4b0a8';
  for (let i = 0; i < n; i++) {
    const [s0, s1] = [flat + i * go, flat + (i + 1) * go];
    const [h, g] = [h0 + (rise * (i + (up > 0 ? 1 : 0))) / n, h0 + (rise * (i + (up > 0 ? 0 : 1))) / n];
    m.slab(Math.min(at(s0), at(s1)), Math.max(at(s0), at(s1)), o0, o1, h, 1, tread, 9);
    const edge = up > 0 ? s0 : s1;
    m.end(at(edge), o0, o1, g, h, at(1) > at(0) === up > 0 ? -1 : 1, '#8f8b84');
    m.slab(Math.min(at(edge), at(edge + up * 0.05)), Math.max(at(edge), at(edge + up * 0.05)), o0 + 0.1, o1 - 0.1, h + 0.004, 1, '#d8a91c', 9);
  }
  for (const s of [0, run - flat]) m.slab(Math.min(at(s), at(s + flat)), Math.max(at(s), at(s + flat)), o0, o1, s ? h0 + rise : h0, 1, tread, 9);
  rails(part, o0 + 0.1, o1 - 0.1);
}
/** steel handrails on both sides of the stair */
function rails({ k, run, at, level, lit }, ...sides) {
  const m = k.small.look({ lit, ...STEEL });
  for (const o of sides) {
    for (const up of [0.95, 0.6])
      m.pipe(
        [0.05, 0.7, run - 0.7, run - 0.05].map((s) => [at(s), o, level(s) + up]),
        0.025,
        '#c7ccd0',
        6,
      );
    const n = Math.round(run / 1.6);
    for (let i = 0; i <= n; i++) {
      const s = 0.1 + (i / n) * (run - 0.2);
      m.tube(at(s), o, level(s), 0.02, 0.95, '#c7ccd0', 6);
    }
  }
}
function escalator({ k, run, flat, rise, at, level, lit, h0 }, o0, o1) {
  const n = Math.max(3, Math.round(Math.abs(rise) / 0.2));
  const go = (run - 2 * flat) / n;
  const m = k.main.look({ lit: lit * 0.8, rough: 0.4, metal: 0.5, grime: 0.05 });
  const up = Math.sign(rise);
  const [a, b] = [o0 + 0.16, o1 - 0.16];
  for (let i = 0; i < n; i++) {
    const [s0, s1] = [flat + i * go, flat + (i + 1) * go];
    const [h, g] = [h0 + (rise * (i + (up > 0 ? 1 : 0))) / n, h0 + (rise * (i + (up > 0 ? 0 : 1))) / n];
    m.slab(Math.min(at(s0), at(s1)), Math.max(at(s0), at(s1)), a, b, h, 1, '#6c7174', 9);
    m.end(at(up > 0 ? s0 : s1), a, b, g, h, at(1) > at(0) === up > 0 ? -1 : 1, '#4a4e51');
  }
  for (const s of [0, run - flat]) m.slab(Math.min(at(s), at(s + flat)), Math.max(at(s), at(s + flat)), a, b, (s ? h0 + rise : h0) + 0.01, 1, '#9ba1a5', 9);
  const S = [-0.35, flat * 0.6, flat * 1.4, run - flat * 1.4, run - flat * 0.6, run + 0.35];
  for (const o of [o0 + 0.09, o1 - 0.09])
    balustrade(
      k,
      lit,
      S.map((s) => [at(s), o, level(s)]),
    );
}
/** skirt, glass and black handrail along a list of floor points */
function balustrade(k, lit, P) {
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b] = [P[i], P[i + 1]];
    const lift = (p, h) => [p[0], p[1], p[2] + h];
    k.main.look({ lit, ...STEEL }).bar(lift(a, 0.08), lift(b, 0.08), 0.3, '#c3c8cb', 0.1);
    k.glass.look({ lit: lit * 0.5, rough: 0.05, clear: 0.16, grime: 0 }).quad(lift(a, 0.22), lift(b, 0.22), lift(b, 0.92), lift(a, 0.92), '#bcd6d4');
  }
  k.small.look({ lit: lit * 0.5, rough: 0.5, grime: 0 }).pipe(
    P.map((p) => [p[0], p[1], p[2] + 0.95]),
    0.045,
    '#17181a',
    6,
  );
}
/** the closed underside and the stringers */
function soffit({ k, run, level, at, lit }, lo, hi, under, side) {
  const m = k.main.look({ lit: lit * 0.55, rough: 0.6, grime: 0.15 });
  const S = [0, 0.7, run / 2, run - 0.7, run];
  for (let i = 0; i + 1 < S.length; i++) {
    const [a, b] = [S[i], S[i + 1]];
    const p = (s, o, h) => [at(s), o, level(s) + h];
    m.quad(p(a, lo, -0.55), p(a, hi, -0.55), p(b, hi, -0.55), p(b, lo, -0.55), under);
    for (const o of [lo - 0.01, hi + 0.01]) m.quad(p(a, o, -0.55), p(b, o, -0.55), p(b, o, 0.2), p(a, o, 0.2), side);
  }
}
