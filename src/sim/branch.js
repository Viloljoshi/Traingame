// The branch from Karjat to Khopoli is a single track between two platforms that both end there for its trains. Two trains that face each other on it would stand for ever, so the second one is kept out.

/** the points over which a train gets onto the single track, or undefined @param {object} sim @param {object} train */
const ontoIt = (sim, train) => {
  if (train.branch?.path !== train.path) {
    const q = train.path.jn.find((x) => sim.ontoSingle(x.j));
    const last = q && train.path.pc.find((c) => c.p0 >= q.p && c.line.loop);
    train.branch = { path: train.path, way: last ? { q, from: q.j.A, to: last.line, in: last.p0 + last.bl } : null };
  }
  return train.branch.way;
};
const sameTrack = (a, b) => a === b || a === b.twin || !!a.same?.includes(b);

/** is a train on the single track, or on the platform (or the points into it) from which it can only go there? */
function within(train, { q, from, in: end }) {
  if (train.p > q.p) return train.p - train.len < end;
  return train.path.piece(train.p).line === from || train.path.jn.some((x) => x.j.owner === train && x.j.B === from);
}
/** does one of them head for the platform where the other still stands, waiting to come the opposite way? */
const headsFor = (a, b, train) => sameTrack(a.to, b.from) && train.p <= b.q.p;

/**
 * Would two trains lock each other in on the single track? Only when both are there: one that is still on its way to Karjat is in nobody's way.
 * @param {object} sim @param {object} train @param {object} other @param {boolean} [entering] the first is about to come onto the platform before the single track
 * @returns {boolean}
 */
export function inEachOthersWay(sim, train, other, entering = false) {
  if (other === train || other.gone || other.dir === train.dir) return false;
  const mine = ontoIt(sim, train);
  if (!mine || !(entering || within(train, mine))) return false;
  const theirs = ontoIt(sim, other);
  if (!theirs || !within(other, theirs)) return false;
  return headsFor(theirs, mine, train) || headsFor(mine, theirs, other);
}
/** must a train wait before it comes onto this track, because another comes towards it over the single track? @param {object} [track] left out: may it appear where it stands? */
export function facesAnother(sim, train, track) {
  const way = ontoIt(sim, train);
  if (!way || (track && track !== way.from)) return false;
  return sim.trains.some((o) => inEachOthersWay(sim, train, o, !!track));
}
/**
 * Takes one of two trains away that already face each other, as they may in a game saved by an older version. Nobody could ever move them again.
 * @param {object} sim @param {object} [mine] the player's train: that one stays
 */
export function partThem(sim, mine) {
  for (const t of sim.trains) {
    if (t === mine || !sim.trains.some((o) => inEachOthersWay(sim, o, t))) continue;
    sim.points.forget(t);
    sim.trains = sim.trains.filter((o) => o !== t);
  }
}
