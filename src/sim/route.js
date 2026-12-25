// Every station a train meets on its way, and whether it stops there.

/** @returns {{c: string, p: number, halt: boolean, stop: object|null}[]} in running order */
export function callingPoints(train) {
  const path = train.path;
  const stops = new Map(train.stops.map((s) => [s.c, s]));
  const seen = new Map();
  for (const piece of path.pc)
    for (const [c, s] of piece.line.stations) {
      if (s < piece.s0 - 1 || s > piece.s1 + 1) continue;
      const stop = stops.get(c) || null;
      seen.set(c, { c, p: stop ? stop.p : piece.p0 + s - piece.s0, halt: !!stop, stop });
    }
  for (const s of train.stops) if (!seen.has(s.c)) seen.set(s.c, { c: s.c, p: s.p, halt: true, stop: s });
  const first = train.stops[0].p;
  const last = train.stops.at(-1).p;
  return [...seen.values()].filter((q) => q.p >= first - 1 && q.p <= last + 1).sort((a, b) => a.p - b.p);
}
