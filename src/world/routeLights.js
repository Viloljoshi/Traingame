// The slanted row of white lamps on top of a signal: lit when the points ahead are set for another track.
const LAMPS = 5;
const GAP = 0.3; // metres between lamps
const FOOT = 1.72; // height of the first lamp above the bottom of the signal head
const BOARD = 0.32; // metres of black behind the lamps, or white ones could not be seen against the sky
const LEAN = Math.SQRT1_2;

/** which way a crossing leads, seen by the driver: 1 right, -1 left */
export function leadsTo(j) {
  const a = j.A.at(j.sA, {});
  const b = j.B.at(j.sB, {});
  return (b.x - a.x) * a.ty - (b.y - a.y) * a.tx >= 0 ? 1 : -1;
}
const ROADS = { DS: 'slow line', US: 'slow line', DF: 'fast line', UF: 'fast line', D5: '5th line', U6: '6th line' };
/** the name of the track a crossing leads to, as told to the driver */
export const roadName = (line) => (line.yard ? 'the sidings' : line.loop ? `platform ${line.no}` : ROADS[line.id.slice(2)] || 'next line');

const LOOK = 3; // signals ahead that are searched for a change of track
/**
 * The next change of track a driver should know about, until the front of the train is over the points.
 * @returns {{side: number, to: string, d: number, here: boolean, past: boolean} | null} side 1 right, -1 left; metres to the points;
 * whether the next signal is the one before them; whether that signal has been passed
 */
export function changeAhead(train) {
  const c = train.path.jn.find((q) => q.end > train.p);
  if (!c?.j) return null;
  const at = c.sig ? train.path.sig.indexOf(c.sig) : train.sg;
  if (at >= train.sg + LOOK) return null;
  return { side: leadsTo(c.j), to: roadName(c.j.B), d: c.p - train.p, here: at === train.sg, past: at < train.sg };
}
/** the signal in front of the points of a crossing */
const signalOf = (j) => j.A.sig.findLast((g) => g.s < j.sA - 5);

/** notes on every signal the sides its crossings lead to; call it after the crossings are laid */
export function fitRouteLights(net) {
  for (const j of net.jns.values()) {
    const g = signalOf(j);
    if (g) g.arms = new Set([...(g.arms || []), leadsTo(j)]);
  }
}
/** place of lamp i: metres to the right of the post, and above the bottom of the head */
export const lampAt = (side, i) => [side * i * GAP * LEAN, FOOT + i * GAP * LEAN];

/** the black arm that carries the lamps; `at(right, up)` gives a point on the face of the signal */
export function drawArms(mesher, arms, at) {
  for (const side of arms) {
    const [r0, u0] = lampAt(side, -0.6);
    const [r1, u1] = lampAt(side, LAMPS - 0.4);
    mesher.bar(at(r0, u0), at(r1, u1), BOARD, '#141517');
  }
}
/** adds the lit lamps of one signal */
export function eachLamp(side, put) {
  for (let i = 0; i < LAMPS; i++) put(...lampAt(side, i));
}
/**
 * What the signals ahead of trains that change track are showing, other than to the player.
 * @returns {Map<object, {asp: number, side: number}>}
 */
export function routesSet(sim) {
  const out = new Map();
  for (const j of sim.points.crossings) {
    const tr = j.owner;
    const i = tr ? tr.path.sig.findIndex((q) => q.j?.j === j) : -1;
    if (i < tr?.sg || i < 0) continue;
    const asp = sim.aspect(tr, i);
    if (asp > 0) out.set(tr.path.sig[i].g, { asp, side: leadsTo(j) });
  }
  return out;
}
