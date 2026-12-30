// The run of a train along a line: how fast it may go everywhere, and a whole trip second by second.
const DS = 5; // metres between the points a speed profile is worked out at
const DT = 0.5; // seconds between the points a trip is stored at
const SIDEWAYS = 1.15; // m/s2 passengers may feel across the car, with the track tilted for the rest
const SLOWEST = 9; // m/s through the tightest curve
const CREEP = 0.35; // m/s at which a train is taken to stand
const SHY = 16.7; // m/s along a platform a train does not stop at
export const TURN = 6.9; // m/s over the crossovers behind a terminus
export const DWELL = { stop: 26, busy: 38, end: 45 };

/** highest speed on the line every DS metres, m/s, slowed for curves */
export function limits(line) {
  const n = Math.ceil(line.length / DS) + 1;
  const top = line.top / 3.6;
  const v = new Float32Array(n).fill(top);
  const o = {};
  const bend = new Float32Array(n);
  for (let i = 0; i < n; i++) bend[i] = Math.abs(line.at(i * DS, 1, 0, o).curve);
  for (let i = 0; i < n; i++) {
    let k = 0;
    for (let j = -8; j <= 8; j++) k += bend[Math.max(0, Math.min(n - 1, i + j))];
    const r = 17 / Math.max(1e-6, k);
    // signs go by steps of 5 km/h
    v[i] = Math.min(top, Math.max(SLOWEST, (Math.floor((Math.sqrt(SIDEWAYS * r) * 3.6) / 5) * 5) / 3.6));
  }
  for (const end of [1, -1]) {
    const { from, stand } = line.turnback(end);
    const [a, b] = [Math.min(from, stand), Math.max(from, stand)];
    for (let i = Math.max(0, Math.floor(a / DS)); i <= Math.min(n - 1, Math.ceil(b / DS)); i++) v[i] = TURN;
  }
  return v;
}
/** The limit at a place on the line, m/s: the lowest under any part of the train. */
export function limitAt(v, s, dir, length = 0) {
  const [a, b] = [s, s - dir * length].map((q) => Math.max(0, Math.min(v.length - 1, Math.round(q / DS))));
  let least = Infinity;
  for (let i = Math.min(a, b); i <= Math.max(a, b); i++) least = Math.min(least, v[i]);
  return least;
}
/** Highest speed from which a train can still brake to every lower limit and to a stop at `end`, m/s. */
export function allowed(v, s, dir, end, brake, length = 0) {
  const room = (end - s) * dir;
  if (room <= 0) return 0;
  let best = Math.min(limitAt(v, s, dir, length), Math.sqrt(2 * brake * room));
  const i0 = Math.round(s / DS);
  for (let k = 1; k * DS < Math.min(room, 420); k++) {
    const i = i0 + k * dir;
    if (i < 0 || i >= v.length) break;
    best = Math.min(best, Math.sqrt(v[i] * v[i] + 2 * brake * k * DS));
  }
  return best;
}

/** speed along the way from a to b with stops at both ends, and the seconds it takes to each point */
function leg(v, a, b, { accel, brake }, length) {
  const dir = Math.sign(b - a);
  const n = Math.max(2, Math.round(Math.abs(b - a) / DS));
  const ds = Math.abs(b - a) / n;
  const u = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) u[i] = Math.min(limitAt(v, a + dir * i * ds, dir, length), v[Math.round((a + dir * i * ds) / DS)] ?? TURN);
  u[0] = u[n] = CREEP;
  // the pull falls away at speed: constant force first, then constant power
  for (let i = 1; i <= n; i++) u[i] = Math.min(u[i], Math.sqrt(u[i - 1] ** 2 + 2 * ds * accel * Math.min(1, 11 / Math.max(u[i - 1], 1))));
  for (let i = n - 1; i >= 0; i--) u[i] = Math.min(u[i], Math.sqrt(u[i + 1] ** 2 + 2 * ds * brake));
  const t = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) t[i] = t[i - 1] + (2 * ds) / (u[i] + u[i - 1]);
  return { t, ds, dir, a };
}
/**
 * A trip from one turnback to the other. Second 0 is the departure from the first station.
 * `s[i]` is where the middle of the train is at `from + i * DT`; `calls` tells when it stands at each station.
 */
export function tripOf(line, dir, rake, v = limits(line)) {
  const stops = dir > 0 ? line.stops : line.stops.toReversed();
  const half = (rake.cars * rake.carL) / 2;
  const pull = { accel: rake.accel * 0.9, brake: rake.brake * 0.8 };
  const [home, away] = [line.turnback(-dir), line.turnback(dir)];
  const places = [home.stand + dir * half, ...stops.map((q) => q.s), away.stand - dir * half];
  const waits = [
    0,
    ...stops.map((q, i) => (i === 0 || i === stops.length - 1 ? DWELL.end : /Andheri|Ghatkopar|BKC|Bandra Kurla|Marol|Dahisar \(E/.test(q.en) ? DWELL.busy : DWELL.stop)),
  ];
  const out = [];
  const calls = [];
  let t = 0;
  for (let k = 0; k + 1 < places.length; k++) {
    const l = leg(v, places[k], places[k + 1], pull, half * 2);
    let i = 0;
    while (out.length * DT <= t + l.t.at(-1)) {
      const q = out.length * DT - t;
      while (i < l.t.length - 2 && l.t[i + 1] < q) i++;
      out.push(l.a + l.dir * l.ds * (i + (q - l.t[i]) / (l.t[i + 1] - l.t[i])));
    }
    t += l.t.at(-1);
    if (k < stops.length) {
      calls.push({ stop: stops[k], in: t, out: t + waits[k + 1] });
      t += waits[k + 1];
      while (out.length * DT <= t) out.push(places[k + 1]);
    }
  }
  const zero = calls[0].out;
  return {
    s: Float32Array.from(out),
    from: -zero,
    to: out.length * DT - zero,
    calls: calls.map((c) => ({ stop: c.stop, in: c.in - zero, out: c.out - zero })),
    dir,
    half,
  };
}
/** where the middle of a train is, how fast and whether it pulls or brakes, q seconds after its departure */
export function onTrip(trip, q, o = {}) {
  const u = Math.max(0, Math.min(trip.s.length - 2.001, (q - trip.from) / DT));
  const i = Math.floor(u);
  const { s } = trip;
  o.s = s[i] + (s[i + 1] - s[i]) * (u - i);
  const [v0, v1] = [i ? s[i] - s[i - 1] : 0, s[i + 1] - s[i]];
  o.v = Math.abs(v1) / DT;
  o.a = (Math.abs(v1) - Math.abs(v0)) / (DT * DT);
  return o;
}
export { SHY };
