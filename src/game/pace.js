// Keeps the picture smooth: lowers the drawing resolution when frames run late and raises it again when there is room.
const SLOW = 20.5; // ms a frame; anything above this is below about 49 frames a second
const FAST = 17.6;
const LOOK = 40; // frames judged together
const FLOOR = 0.5;

const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

export class Pace {
  /** @param {(scale: number) => void} apply called with the new share of full resolution, FLOOR to 1 */
  constructor(apply) {
    this.apply = apply;
    this.scale = 1;
    this.times = [];
    this.calm = 0; // seconds of steady running since the last change
    this.patience = 5; // how long to stay calm before trying a sharper picture
  }
  /** @param {number} ms real time since the previous frame */
  frame(ms) {
    if (ms > 250) return; // a tab switch or a breakpoint, not a slow scene
    this.times.push(ms);
    this.calm += ms / 1000;
    if (this.times.length < LOOK) return;
    const typical = median(this.times);
    this.times = [];
    if (typical > SLOW) this.lower(typical);
    else if (typical < FAST && this.scale < 1 && this.calm > this.patience) this.raise();
  }
  lower(typical) {
    if (this.scale <= FLOOR) return;
    if (this.raised && this.calm < 6) this.patience = Math.min(90, this.patience * 2); // that was a step too far; wait longer next time
    this.raised = false;
    this.set(Math.max(FLOOR, this.scale * Math.max(0.78, Math.sqrt(16.7 / typical))));
  }
  raise() {
    this.raised = true;
    this.set(Math.min(1, this.scale * 1.1));
  }
  set(scale) {
    this.scale = scale;
    this.calm = 0;
    this.apply(scale);
  }
}
