// Small helpers for painting on a canvas, shared by the sheets of signs, pictures and displays.
export const DEVA = '"Mukta","Kohinoor Devanagari","Noto Sans Devanagari",sans-serif';
export const LATIN = '"Barlow Condensed","Mukta",sans-serif';
const isDeva = (t) => /[\u0900-\u097f]/.test(t);
/** text no wider than `max`; the script decides the font */
export function fit(g, text, x, y, px, max, weight = 700, align = 'left') {
  g.textAlign = align;
  let p = px;
  const set = () => (g.font = `${weight} ${p}px ${isDeva(text) ? DEVA : LATIN}`);
  set();
  while (g.measureText(text).width > max && p > 9) {
    p -= Math.max(1, Math.round(p * 0.05));
    set();
  }
  g.fillText(text, x, y);
  return g.measureText(text).width;
}
export const fill = (g, hex, x, y, w, h) => {
  g.fillStyle = hex;
  g.fillRect(x, y, w, h);
};
export const disc = (g, hex, x, y, r) => {
  g.fillStyle = hex;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
export const poly = (g, hex, pts) => {
  g.fillStyle = hex;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};
export const line = (g, hex, w, pts) => {
  g.strokeStyle = hex;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
export const ring = (g, hex, w, x, y, r, a = 0, b = 7) => {
  g.strokeStyle = hex;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, a, b);
  g.stroke();
};
/** draws inside one cell of a sheet, with its corner as the origin and nothing running over its border */
export function within(g, [x, y, w, h], f) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x, y);
  g.textBaseline = 'middle';
  f(g, w, h);
  g.restore();
}
/** how light a colour is, 0 to 1 */
export const lightness = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
};
export const inkOn = (hex) => (lightness(hex) > 0.62 ? '#14181b' : '#ffffff');
/** figures as they are written in Marathi */
export const marathi = (t) => String(t).replace(/\d/g, (c) => '०१२३४५६७८९'[c]);
export const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
