// The saved games of this browser. A short list says what there is; each game lies beside it and is only read when somebody goes on with it.
const LIST = 'mumbai-local.saves';
const GAME = 'mumbai-local.save.';
const VERSION = 1;
const MOST = 5; // games saved by hand, and one more that the game keeps by itself
export const AUTO = 'auto';

const text = (v) => typeof v === 'string' && v.length < 200;
const isHead = (x) => !!x && text(x.id) && text(x.title) && text(x.where) && Number.isFinite(x.at) && x.v === VERSION;
const isGame = (d) =>
  Array.isArray(d?.train) && d.train.every(text) && !!d.chosen && Number.isFinite(d.own?.t) && Array.isArray(d.own.trains) && Array.isArray(d.others) && !!d.player;

/** the browser's own store, or one that lasts until the page is closed where the browser allows none @returns {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} */
export function browserStore() {
  try {
    return globalThis.localStorage || memory();
  } catch {
    return memory(); // storage is switched off for this page
  }
}
function memory() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}
/** the list of saved games and the games themselves */
export class Saves {
  /** @param {Storage} store @param {() => number} [now] */
  constructor(store, now = Date.now) {
    this.store = store;
    this.now = now;
  }
  /** @returns {{id: string, title: string, where: string, at: number}[]} the newest first; anything unreadable is left out */
  list() {
    return this.entries()
      .filter(isHead)
      .sort((a, b) => b.at - a.at);
  }
  /** everything in the list, also what another version of the game has put there */
  entries() {
    try {
      const all = JSON.parse(this.store.getItem(LIST) || '[]');
      return Array.isArray(all) ? all.filter((x) => text(x?.id)) : [];
    } catch {
      return [];
    }
  }
  /**
   * @param {object} game plain data @param {{id?: string, title: string, where: string}} head without a number it gets a place of its own
   * @returns {string} the number it is kept under
   */
  save(game, { id = `s${this.now().toString(36)}`, title, where }) {
    const others = this.entries().filter((x) => x.id !== id);
    if (id !== AUTO && others.filter((x) => isHead(x) && x.id !== AUTO).length >= MOST)
      throw new Error(`There are ${MOST} saved games already. Remove one from the first page.`);
    const before = this.store.getItem(GAME + id);
    try {
      this.store.setItem(GAME + id, JSON.stringify(game));
      this.store.setItem(LIST, JSON.stringify([...others, { v: VERSION, id, title, where, at: this.now() }]));
    } catch (e) {
      if (before === null) this.store.removeItem(GAME + id);
      throw new Error('The browser has no room for another saved game. Remove one from the first page.', { cause: e });
    }
    return id;
  }
  /** @returns {object} the game @throws when it is not there or damaged */
  load(id) {
    let d = null;
    try {
      d = JSON.parse(this.store.getItem(GAME + id));
    } catch {
      /* the same as nothing: told below */
    }
    if (!isGame(d)) throw new Error('the saved game cannot be read');
    return d;
  }
  remove(id) {
    this.store.setItem(LIST, JSON.stringify(this.entries().filter((x) => x.id !== id)));
    this.store.removeItem(GAME + id);
  }
}
