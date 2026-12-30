// Where wheels meet something in the rail. The metro's rails are welded, so there is only now and then an expansion gap on a viaduct, more at points and in the depot.

/** metres between knocks: least, most */
const APART = { via: [260, 640], ramp: [380, 900], bore: [900, 2200], yard: [24, 38], points: [5.5, 11] };
/** strength of a knock */
const HARD = { via: 0.62, ramp: 0.5, bore: 0.42, yard: 0.75, points: 1 };
const AXLES = [2.6, 4.9, 17.4, 19.7]; // metres behind the front of a 22.3 m car
const CAR = 22.3;
const EAR = { cab: 1.6, saloon: 33, out: 11 }; // metres behind the front of the train
const NEAR = 7; // metres at which a knock has lost half its strength
const FAINT = 0.07;
const LEAST_SPEED = 0.6; // m/s

const between = ([a, b], random) => a + (b - a) * random();

export class Rails {
  /** @param {() => number} [random] */
  constructor(random = Math.random) {
    this.random = random;
    this.left = between(APART.via, random);
    this.kind = 'via';
  }
  /**
   * Moves on and tells which knocks begin now.
   * @param {number} dx metres since the last call @param {number} v m/s @param {string} kind of track, or 'points' @param {'cab'|'saloon'|'out'} where the listener is
   * @param {(after: number, strength: number) => void} knock told of every wheel: seconds from now, 0..1
   */
  advance(dx, v, kind, where, knock) {
    const now = APART[kind] ? kind : 'via';
    if (now !== this.kind) {
      this.kind = now;
      this.left = Math.min(this.left, between(APART[now], this.random) * (now === 'points' ? 0.2 : 1));
    }
    this.left -= dx;
    if (this.left > 0) return;
    this.left = between(APART[now], this.random);
    if (v >= LEAST_SPEED) this.pass(v, HARD[now] * (0.75 + 0.5 * this.random()), EAR[where] ?? EAR.out, knock);
  }
  /** one gap, met by one axle after the other; those far from the listener are too faint to play */
  pass(v, hard, ear, knock) {
    const loud = hard * Math.min(1, 0.25 + v / 20);
    const first = Math.max(0, Math.floor((ear - 26) / CAR));
    let from = -1;
    for (let car = first; car < first + 3; car++) {
      for (const a of AXLES) {
        const at = car * CAR + a;
        const strength = loud / (1 + ((at - ear) / NEAR) ** 2);
        if (strength < FAINT) continue;
        if (from < 0) from = at;
        knock((at - from) / v, strength * (0.88 + 0.24 * this.random()));
      }
    }
  }
}
