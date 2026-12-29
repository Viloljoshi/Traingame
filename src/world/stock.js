// The scenery of the whole run, taken in while the train sets off: whatever happens to the game server later, the line stays complete to the end.
const HANDS = 2; // pieces asked for at once, so that what is needed right now is not held up
const SOON = 1000; // ms before a silent server is asked again, twice as long each time
const LATE = 15000;
const PACE = 250; // metres between two looks at the route

/**
 * The scenery squares along a path, in the order a train comes to them.
 * @param {{len: number, at: (p: number, out: object) => {x: number, y: number}}} path @param {{from: number, has: (key: string) => boolean, size: number, reach: number}} o where the train stands, which squares exist, their size, and how far around the track they are shown
 * @returns {string[]}
 */
export function along(path, { from, has, size, reach }) {
  const keys = new Set();
  const square = (v) => Math.floor(v / size);
  for (let p = from; p <= path.len; p += PACE) {
    const { x, y } = path.at(p, {});
    for (let i = square(x - reach); i <= square(x + reach); i++) for (let j = square(y - reach); j <= square(y + reach); j++) if (has(`${i}_${j}`)) keys.add(`${i}_${j}`); // prettier-ignore
  }
  return [...keys];
}

export class Stock {
  /** @param {(key: string) => Promise<Response>} ask fetches one piece @param {(ms: number) => Promise<void>} [rest] waits, before a server that did not answer is asked again */
  constructor(ask, rest = (ms) => new Promise((r) => setTimeout(r, ms))) {
    Object.assign(this, { ask, rest, kept: new Map(), over: false });
  }
  /** @returns {Promise<{text: string, data: object}>} only what can be read: an error page is no scenery */
  async fetch(key) {
    const r = await this.ask(key);
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { missing: r.status === 404 });
    const text = await r.text();
    return { text, data: JSON.parse(text) };
  }
  /** @param {string} key @returns {Promise<object>} the piece, from the stock or from the server */
  async get(key) {
    const text = this.kept.get(key);
    return text === undefined ? (await this.fetch(key)).data : JSON.parse(text);
  }
  /** takes in pieces a few at a time, and asks again for those that do not come until the game is left @param {string[]} keys */
  async fill(keys) {
    const todo = keys.filter((k) => !this.kept.has(k));
    const hand = async () => {
      let wait = SOON;
      while (todo.length && !this.over) {
        const key = todo.shift();
        try {
          this.kept.set(key, (await this.fetch(key)).text);
          wait = SOON;
        } catch (e) {
          if (e.missing) continue; // the server is there, the piece is not
          todo.push(key);
          await this.rest(wait);
          wait = Math.min(LATE, wait * 2);
        }
      }
    };
    await Promise.all(Array.from({ length: HANDS }, hand));
  }
  stop() {
    this.over = true;
  }
}
