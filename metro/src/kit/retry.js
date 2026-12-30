// Scenery that could not be fetched is asked for again, a little later each time, and never given up.
const FIRST = 0.5; // seconds before the second try
const LONGEST = 8;
const TELL = 3; // different pieces lost in a row before the player hears of it
const GONE = 3; // tries after which the world is laid out without this piece until it comes

export class Retry {
  /** @param {(lost: boolean) => void} [tell] called once when the game server stops answering, and once when it is back @param {() => number} [now] seconds */
  constructor(tell = () => {}, now = () => performance.now() / 1000) {
    Object.assign(this, { tell, now, missed: new Map(), gone: new Set(), row: new Set(), lost: false });
  }
  /** @param {string} key @returns {boolean} may this be asked for now */
  may(key) {
    const m = this.missed.get(key);
    return !m || this.now() >= m.at;
  }
  /** @param {string} key it did not come */
  failed(key) {
    const before = this.missed.get(key);
    const wait = Math.min(LONGEST, (before?.wait ?? FIRST / 2) * 2);
    const tries = (before?.tries ?? 0) + 1;
    this.missed.set(key, { wait, tries, at: this.now() + wait });
    if (tries >= GONE) this.gone.add(key);
    this.row.add(key);
    if (this.lost || this.row.size < TELL) return;
    this.lost = true;
    this.tell(true);
  }
  /** @param {string} key it came */
  came(key) {
    this.missed.delete(key);
    this.gone.delete(key);
    this.row.clear();
    if (!this.lost) return;
    this.lost = false;
    this.tell(false);
  }
}
