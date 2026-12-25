// The tracks of the other railway where it runs beside the player's own, as at Dadar and Prabhadevi. No trains run on them.
import { Track } from '../track.js';

const TOUCH = 650; // stations closer than this stand side by side
const SHOW = 1300; // metres from such a pair at which its tracks are laid
const HIDE = 1900;

/** draws the other railway's tracks near the places where both meet */
export class Beside {
  constructor(scene, net, lines, parts) {
    const own = new Set(lines);
    const other = Object.values(net.lines).filter((l) => !own.has(l));
    const codes = (list) => [...new Set(list.flatMap((l) => Object.keys(l.st)))].map((c) => net.stations[c]);
    const mine = codes(lines);
    this.places = codes(other).filter((s) => mine.some((q) => Math.hypot(s.x - q.x, s.y - q.y) < TOUCH));
    this.make = () => new Track(scene, net, other, parts);
    this.track = null;
  }
  update(x, y) {
    const d = Math.min(...this.places.map((s) => Math.hypot(s.x - x, s.y - y)));
    if (d < SHOW) {
      this.track ||= this.make();
      this.track.group.visible = true;
      this.track.update(x, y);
    } else if (this.track && d > HIDE) this.track.group.visible = false;
  }
}
