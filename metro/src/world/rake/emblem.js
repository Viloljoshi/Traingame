// The emblems painted on the trains, simplified: slanting bars, a star of crossed bars, or a word. Each fills the box it is given.
const slab = (g, colour, pts) => {
  g.fillStyle = colour;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
};
const KINDS = {
  /** two pairs of a slanting bar and an upright one */
  bars(g, { c: [slant, upright] }, w, h) {
    for (const k of [0, 1]) {
      const x = k * w * 0.46;
      slab(g, slant, [[x, h], [x + w * 0.17, h], [x + w * 0.51, 0], [x + w * 0.33, 0]]); // prettier-ignore
      slab(g, upright, [[x + w * 0.33, h], [x + w * 0.45, h], [x + w * 0.54, h * 0.06], [x + w * 0.42, h * 0.06]]); // prettier-ignore
    }
  },
  star(g, { c, w: wide, h: high }, w, h) {
    c.forEach((colour, i) => {
      g.save();
      g.translate(w / 2, h / 2);
      g.scale((w * high) / (wide * h), 1); // the box is stretched to its size on the train
      g.rotate((i * Math.PI) / 3 + 0.5);
      g.fillStyle = colour;
      for (const y of [-h * 0.13, h * 0.03]) g.fillRect(-h * 0.46, y, h * 0.92, h * 0.09);
      g.restore();
    });
  },
  word(g, { c, text }, w, h, font) {
    g.fillStyle = c;
    g.textAlign = 'center';
    g.font = `500 ${Math.round(h * 0.82)}px ${font}`;
    g.fillText(text, w / 2, h * 0.76, w);
  },
};
/** @param {CanvasRenderingContext2D} g moved to the corner of the box @param {{kind: string, c: string|string[], text?: string}} mark */
export const emblem = (g, mark, w, h, font) => KINDS[mark.kind](g, mark, w, h, font);
