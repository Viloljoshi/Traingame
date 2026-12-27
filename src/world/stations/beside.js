// The tracks of the other railways where they run beside or across the player's own, as at Dadar, or the Harbour line from Mahim to Goregaon. The trains on them are in src/sim/neighbours.js.
import { Track } from '../track.js';

const TOUCH = 650; // stations closer than this stand side by side
const ALONG = 130; // metres from the player's lines at which another line is in plain view
const EVERY = 200; // metres between the places looked at along a line
const SHOW = 1300; // metres from such a place at which its tracks are laid
const HIDE = 1900;

/** points along a line, `step` metres apart */
const along = (line, step) => Array.from({ length: Math.floor(line.len / step) + 1 }, (_, i) => line.at(i * step, {}));
const cell = (x, y, i = 0, j = 0) => `${Math.floor(x / ALONG) + i}_${Math.floor(y / ALONG) + j}`;
/**
 * Where lines of other railways come close to the player's own.
 * @param {object[]} own the lines of the player's railway @param {object[]} other all the others
 * @returns {{x: number, y: number}[]}
 */
export function meetings(own, other) {
  const seen = new Set(own.flatMap((l) => along(l, 60)).map((p) => cell(p.x, p.y)));
  const near = (p) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => seen.has(cell(p.x, p.y, i, j))));
  return other
    .filter((l) => !l.loop)
    .flatMap((l) => along(l, EVERY))
    .filter(near)
    .map(({ x, y }) => ({ x, y }));
}

/** draws the other railways' tracks near the places where both meet */
export class Beside {
  constructor(scene, net, lines, parts) {
    const own = new Set(lines);
    const other = Object.values(net.lines).filter((l) => !own.has(l));
    const codes = (list) => [...new Set(list.flatMap((l) => Object.keys(l.st)))].map((c) => net.stations[c]);
    const mine = codes(lines);
    this.places = [...codes(other).filter((s) => mine.some((q) => Math.hypot(s.x - q.x, s.y - q.y) < TOUCH)), ...meetings(lines, other)];
    this.make = () => new Track(scene, net, other, parts);
    this.track = null;
  }
  /** are those tracks, and so the trains on them, in view? */
  get shown() {
    return !!this.track?.group.visible;
  }
  update(x, y) {
    let d = Infinity;
    for (const s of this.places) d = Math.min(d, Math.hypot(s.x - x, s.y - y));
    if (d < SHOW) {
      this.track ||= this.make();
      this.track.group.visible = true;
      this.track.update(x, y);
    } else if (this.track && d > HIDE) this.track.group.visible = false;
  }
}
