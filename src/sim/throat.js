// Where platform tracks run together: a rake put down at one of them must not touch the rake that stands at the other.
const STEP = 20; // metres between two looks along a rake
const REACH = 60; // metres from the front of a rake that may lie where the tracks meet
const AWAY = 1200; // metres
const TOUCH = 3; // metres between track centres below which two rakes touch

/** are these two trains far from each other? @param {object} a @param {object} b @returns {boolean} */
export function wellAway(a, b) {
  const [p, q] = [a.path.at(a.p, {}), b.path.at(b.p, {})];
  return Math.hypot(p.x - q.x, p.y - q.y) > AWAY + a.len;
}
/**
 * Would a train that is about to appear touch one that is there already, on a track that is not its own?
 * @param {object} train @param {object[]} others
 * @returns {boolean}
 */
export function touchesNeighbour(train, others) {
  const { line } = train.path.piece(train.p);
  if (!line.loop) return false;
  const near = others
    .filter((o) => o !== train && !o.gone)
    .flatMap((o) => o.spans.filter((s) => s.line.loop?.code === line.loop.code && s.line !== line && s.line !== line.twin));
  if (!near.length) return false;
  for (let d = 0; d <= REACH; d += STEP) {
    const p = train.path.at(Math.max(0, train.p - d), {});
    for (const { line: other, a, b } of near) {
      const q = other.project(p.x, p.y);
      if (q.d < TOUCH && q.s > a - STEP && q.s < b + STEP) return true;
    }
  }
  return false;
}
