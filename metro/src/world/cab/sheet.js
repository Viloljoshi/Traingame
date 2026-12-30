// Everything printed in a cab on one picture: places are given out first, drawing comes later in the browser.
import { canvasTex } from '../../kit/mesher.js';

/** lettering used on plates and screens: Latin and Devanagari */
export const FONT = '"Barlow Condensed","Mukta","Kohinoor Devanagari","Arial Narrow",Arial,sans-serif';
const SIZE = 1024;
const GAP = 3;

/** a sheet that hands out places on shelves */
export class Sheet {
  constructor() {
    this.jobs = new Map();
    this.x = GAP;
    this.y = GAP;
    this.high = 0;
  }
  /** a place of w by h pixels drawn by draw(g, w, h); the same key always gives the same place */
  place(key, w, h, draw) {
    const have = this.jobs.get(key);
    if (have) return have.r;
    if (this.x + w + GAP > SIZE) {
      this.x = GAP;
      this.y += this.high + GAP;
      this.high = 0;
    }
    if (this.y + h + GAP > SIZE) throw new Error(`the cab's print sheet is full at ${key}`);
    const { x, y } = this;
    this.x += w + GAP;
    this.high = Math.max(this.high, h);
    const r = { u0: x / SIZE, u1: (x + w) / SIZE, v0: 1 - (y + h) / SIZE, v1: 1 - y / SIZE };
    this.jobs.set(key, { r, x, y, w, h, draw });
    return r;
  }
  /** lettering `high` metres tall; o.back paints a plate behind it, o.weight, o.wide width of a letter against its height */
  text(words, high, ink, o = {}) {
    const lines = words.split('\n');
    const px = Math.max(20, Math.min(46, high * 3600));
    const w = Math.ceil(Math.max(...lines.map((l) => [...l].length)) * px * (o.wide ?? 0.5) + px * 0.7);
    const h = Math.ceil(lines.length * px * 1.2 + 4);
    const r = this.place(`${words}/${high}/${ink}/${o.back ?? ''}`, w, h, (g) => {
      if (o.back) {
        g.fillStyle = o.back;
        g.fillRect(0, 0, w, h);
      }
      g.fillStyle = ink;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `${o.weight ?? 600} ${px}px ${FONT}`;
      lines.forEach((l, i) => g.fillText(l, w / 2, ((i + 0.54) * h) / lines.length, w - 4));
    });
    const k = high / px;
    return { r, w: w * k, h: h * k };
  }
  /** draws everything asked for */
  texture() {
    return canvasTex(SIZE, SIZE, (g) => {
      for (const { x, y, w, h, draw } of this.jobs.values()) {
        g.save();
        g.translate(x, y);
        g.beginPath();
        g.rect(0, 0, w, h);
        g.clip();
        draw(g, w, h);
        g.restore();
      }
    });
  }
}
