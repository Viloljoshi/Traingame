// The covered footbridge from the hall to the station of another line.
import { Frame } from '../frame.js';
import { bridgesOf } from './concourse.js';
import { BRIDGE, plainFeet } from '../ways.js';

const WIDE = 5; // inside
const TALL = 3;
const CLEAR = BRIDGE.clear; // metres before the middle of the other line at which its own station begins
const STEEL = { lit: 0.8, rough: 0.4, metal: 0.4, grime: 0.12 };

export function* skywalks(k, p, art) {
  for (const b of bridgesOf(p)) yield* skywalk(k, p, b, art);
}
function* skywalk(k, p, { link, s, d }, art) {
  const from = p.frame.at(d, s * (p.back - 0.1), p.hall);
  const [dx, dy] = [link.x - from.x, link.y - from.y];
  const far = Math.hypot(dx, dy) - CLEAR;
  if (far < 8) return;
  // it comes in at the height of the other hall, as far as a gentle slope allows
  const rise = Math.max(-far * 0.05, Math.min(far * 0.05, link.z - 7 - from.z));
  const before = k.into(Frame.straight(from.x, from.y, 0, Math.atan2(dy, dx)));
  const level = (u) => from.z + (rise * u) / far;
  const q = (u, o, h) => [u, o, level(u) + h];
  const n = Math.max(3, Math.round(far / 3));
  const half = WIDE / 2;
  for (let i = 0; i < n; i++) {
    piece(k, p, link, q, half, (i * far) / n, ((i + 1) * far) / n, i);
    if (i % 5 === 4) yield;
  }
  gate(k, q, half, far, p, art);
  for (const [u, off] of p.ways.feet[link.stop.id] || plainFeet(far + CLEAR)) {
    const at = k.main.frame.at(u, off, 0);
    const [g, h] = [p.ground(at.x, at.y), level(u)];
    if (h - g < 2) continue;
    const m = k.main.look({ lit: 0.35, rough: 0.8, grime: 0.5 });
    m.tube(u, off, g - 0.8, 0.6, h - g - 0.3, '#b9b5ab', 14);
    // a leg beside the bridge carries it on an arm
    const [a, b] = [Math.min(-half, off - 0.7), Math.max(half, off + 0.7)];
    m.box(u, (a + b) / 2, h - 1.15, 1.1, b - a, 0.65, '#b9b5ab');
  }
  k.into(before);
  yield;
}
/** one bay: floor, colour bands of both lines, glass, trusses, and a round roof */
function piece(k, p, link, q, half, a, b, i) {
  const m = k.main;
  k.floor.look({ lit: 1, rough: 0.35, grime: 0.12 }).quad(q(a, -half, 0), q(b, -half, 0), q(b, half, 0), q(a, half, 0), i % 2 ? '#b3afa6' : '#a8a49b');
  m.look({ lit: 0.3, rough: 0.7, grime: 0.4 }).quad(q(a, half, -0.5), q(b, half, -0.5), q(b, -half, -0.5), q(a, -half, -0.5), '#9b988f');
  for (const s of [-1, 1]) {
    const o = s * (half + 0.05);
    m.look(STEEL);
    m.quad(q(a, o, -0.55), q(b, o, -0.55), q(b, o, 0), q(a, o, 0), p.colour);
    m.quad(q(a, o, 0), q(b, o, 0), q(b, o, 0.45), q(a, o, 0.45), link.line.colour);
    m.bar(q(a, o, 0.45), q(a, o, TALL), 0.12, p.style.steel);
    m.bar(q(a, o, i % 2 ? 0.5 : TALL), q(b, o, i % 2 ? TALL : 0.5), 0.09, p.style.steel);
    m.bar(q(a, o, TALL), q(b, o, TALL), 0.16, p.style.steel);
    k.glass.look({ lit: 0.45, rough: 0.05, grime: 0, clear: 0.2 }).quad(q(a, o, 0.45), q(b, o, 0.45), q(b, o, TALL - 0.5), q(a, o, TALL - 0.5), '#bcd4d1');
  }
  const roof = (up) => (u, v) => q(a + (b - a) * u, (v * 2 - 1) * (half + 0.4), TALL + 0.05 + 0.75 * Math.sin(Math.PI * v) + up);
  m.look({ lit: 0, rough: 0.4, metal: 0.3, grime: 0.3 }).sheet(1, 6, roof(0.06), i % 3 === 1 ? '#b9cdd0' : p.style.skin);
  m.look({ lit: 1, rough: 0.5, grime: 0.05, clear: i % 3 === 1 ? 0.4 : 0 }).sheet(1, 6, roof(0), '#e8ebe9', -1);
  k.glow.bar(q(a + 0.6, 0, TALL + 0.62), q(b - 0.6, 0, TALL + 0.62), 0.05, '#fff4e0', 0.14);
}
/** the far end, with the way to the other line above it */
function gate(k, q, half, far, p, art) {
  const h = q(far, 0, 0)[2];
  k.main.look(STEEL).box(far, 0, h + TALL - 0.7, 0.3, WIDE + 0.5, 0.75, p.colour);
  for (const s of [-1, 1]) k.sign.look({ lit: 1.6, rough: 0.5, grime: 0 }).banner(far + s * 0.17, 0, h + TALL - 0.62, WIDE, 0.58, s, art.change);
  const start = q(1.2, 0, 0)[2];
  k.sign.banner(1.2, 0, start + TALL - 0.72, WIDE - 0.4, 0.53, -1, art.change);
}
