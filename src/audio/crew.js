// The few times on a run when the whole brake pipe is let go with that long roar: an emergency, the crew closing one cab at the end of the line, now and then a brake test.
const RARE = 0.07; // share of ordinary stops at which it happens
const TEST = 0.3; // share of runs that begin with a brake test

/** repeatable 0..1 for one stop of one train */
function luck(train, stop) {
  let k = 17 + stop * 101;
  for (const c of String(train.id)) k = (Math.imul(k, 33) + c.charCodeAt(0)) | 0;
  const x = Math.sin(k * 0.0171) * 24634.6345;
  return x - Math.floor(x);
}
/** seconds after coming to a stand at which the pipe is let go, or null */
export function ventAfter(train) {
  const r = luck(train, train.si);
  if (train.si >= train.stops.length - 1) return 6 + 6 * r;
  if (train.si === 0) return r < TEST ? 3 + 8 * r : null;
  return r < RARE ? 2 + 60 * r : null;
}

export class Crew {
  constructor() {
    this.vents = 0;
    this.stood = 0;
    this.at = -1;
  }
  /** @param {number} dt @param {object} player @returns {boolean} true at the moment the pipe is thrown open */
  update(dt, player) {
    const t = player.t;
    const pulled = (player.vents || 0) > this.vents;
    this.vents = player.vents || 0;
    if (t.v > 0.02 || t.state !== 'dwell') {
      this.stood = 0;
      this.at = -1;
      return pulled;
    }
    if (this.at !== t.si) {
      this.at = t.si;
      this.stood = 0;
      this.due = ventAfter(t);
    }
    const before = this.stood;
    this.stood += dt;
    return pulled || (this.due !== null && before < this.due && this.stood >= this.due);
  }
}
