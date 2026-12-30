// The train management screen and the camera screen.
import { clockText, COLOURS as C, nameOf, panel, write } from './dmi.js';

const share = (v) => Math.min(1, Math.max(0, Number(v) || 0));
/** kilovolts from volts or kilovolts */
export const kilovolts = (v) => (Number.isFinite(v) ? (v > 1000 ? v / 1000 : v) : 0);
/** cooler, warmer: the ground of a train maker's screens */
const GROUNDS = ['#0b1826', '#101418', '#0c1d1b', '#17131f'];

/** the train from the side it runs, one box for each car with its doors above and below */
function train(g, s, rake, x, y, w) {
  const n = rake.cars;
  const gap = 5;
  const long = (w - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const at = x + i * (long + gap);
    g.beginPath();
    g.roundRect(at, y, long, 58, i === 0 ? [6, 6, 6, 6] : i === n - 1 ? [6, 26, 26, 6] : 6);
    g.fillStyle = '#2c3a48';
    g.fill();
    g.fillStyle = rake.paint.band;
    g.fillRect(at + 3, y + 25, long - 6, 8);
    write(g, String(n - i), at + long / 2, y + 30, 25, C.white, { w: 700 });
    for (let d = 0; d < rake.doors; d++) {
      const [dw, dx] = [(long - 8) / rake.doors, at + 4 + (d * (long - 8)) / rake.doors];
      door(g, dx + 1.5, y - 13, dw - 3, s.doors?.left);
      door(g, dx + 1.5, y + 62, dw - 3, s.doors?.right);
    }
  }
}
function door(g, x, y, w, open) {
  g.fillStyle = share(open) > 0.02 ? C.yellow : '#2fa65a';
  g.fillRect(x, y, w, 9);
}
/** an upright bar with its name and value */
function gauge(g, x, y, w, h, name, k, words, colour) {
  panel(g, x, y, w, h, '#0a121b', '#33475a');
  g.fillStyle = colour;
  g.fillRect(x + 4, y + 4 + (h - 8) * (1 - share(k)), w - 8, (h - 8) * share(k));
  write(g, name, x + w / 2, y + h + 15, 20, C.grey);
  write(g, words, x + w / 2, y - 14, 22, C.white, { w: 700 });
}
/** names in both scripts under a small heading */
function place(g, x, y, w, heading, name) {
  const { mr, en } = nameOf(name);
  write(g, heading, x, y, 20, '#7fa3c0', { a: 'left' });
  write(g, mr || en, x, y + 32, 38, C.white, { a: 'left', w: 700, room: w });
  if (mr) write(g, en, x, y + 66, 28, C.grey, { a: 'left', room: w });
}
/** draws the train screen */
export function drawTcms(g, w, h, s, rake, seed = 0) {
  g.fillStyle = GROUNDS[seed % GROUNDS.length];
  g.fillRect(0, 0, w, h);
  g.fillStyle = rake.paint.band;
  g.fillRect(0, 0, w, 6);
  write(g, `LINE ${rake.line}`, 16, 32, 32, C.white, { a: 'left', w: 700 });
  write(g, 'TCMS', w / 2, 32, 26, '#7fa3c0');
  write(g, clockText(s.clock), w - 16, 32, 34, C.white, { a: 'right', w: 700 });
  train(g, s, rake, 16, 76, w - 32);
  const notch = Number(s.notch) || 0;
  const low = 206;
  const high = h - low - 34;
  gauge(g, 20, low, 48, high, 'kV', kilovolts(s.volts) / 30, kilovolts(s.volts).toFixed(1), '#5aa9e6');
  gauge(g, 86, low, 48, high, 'TRAC', notch, `${Math.round(share(notch) * 100)}%`, C.green);
  gauge(g, 152, low, 48, high, 'BRK', Math.max(share(-notch), share(s.brake)), `${Math.round(Math.max(share(-notch), share(s.brake)) * 100)}%`, C.orange);
  place(g, 228, 200, w - 244, 'पुढील स्थानक  NEXT STATION', s.next);
  const { mr, en } = nameOf(s.dest);
  write(g, 'गंतव्य  TO', 228, h - 92, 20, '#7fa3c0', { a: 'left' });
  write(g, [mr, en].filter(Boolean).join('  '), 228, h - 64, 27, C.grey, { a: 'left', room: w - 244 });
  keys(g, w, h, s);
}
/** state lamps at the foot */
function keys(g, w, h, s) {
  const list = [['HVAC', true], ['LIGHTS', true], ['PANTO', kilovolts(s.volts) > 1], [s.alarm ? 'FAULT' : 'NO FAULT', !s.alarm]]; // prettier-ignore
  const wide = (w - 244) / list.length;
  list.forEach(([word, good], i) => {
    panel(g, 228 + i * wide, h - 40, wide - 6, 28, good ? '#123a25' : '#8d1712');
    write(g, word, 228 + i * wide + (wide - 6) / 2, h - 25, 18, good ? '#8ff0b1' : '#ffffff', { room: wide - 12 });
  });
}
const still = new Map();
/** the unmoving part of one camera's picture: platform, side of the train, people-sized shapes left out */
function view(kind, w, h, band) {
  const key = `${kind}/${w}/${h}/${band}`;
  if (still.has(key)) return still.get(key);
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  const g = c.getContext('2d');
  (kind === 'saloon' ? saloonView : platformView)(g, w, h, band);
  still.set(key, c);
  return c;
}
const shape = (g, colour, pts) => {
  g.fillStyle = colour;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
};
function platformView(g, w, h, band) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#39424a');
  sky.addColorStop(0.45, '#8f9aa0');
  sky.addColorStop(1, '#a9aca6');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const [vx, vy] = [w * 0.62, h * 0.3];
  shape(g, '#4b5359', [[0, 0], [w, 0], [w, h * 0.06], [vx, vy - 3], [0, h * 0.12]]); // prettier-ignore
  shape(g, '#c3c5bf', [[0, h], [w * 0.72, h], [vx, vy + 5], [0, h * 0.56]]); // prettier-ignore
  shape(g, '#e2c12c', [[w * 0.55, h], [w * 0.62, h], [vx, vy + 5], [vx - 1, vy + 5]]); // prettier-ignore
  shape(g, '#c9d0d3', [[w * 0.74, h], [w, h], [w, 0], [w * 0.97, h * 0.05], [vx + 1, vy - 2], [vx + 1, vy + 5]]); // prettier-ignore
  shape(g, band, [[w, h * 0.62], [w, h * 0.72], [vx + 1, vy + 3], [vx + 1, vy + 2]]); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const k = 0.93 * 0.62 ** i;
    const [x, dx] = [vx + (w - vx) * k, (w - vx) * k * 0.2];
    shape(g, '#27323a', [[x, vy - vy * k * 0.72], [x - dx, vy - vy * k * 0.55], [x - dx, vy + h * 0.5 * k * 0.75], [x, vy + h * 0.6 * k * 0.8]]); // prettier-ignore
    const px = vx - vx * k * 0.92;
    g.fillStyle = '#6d757a';
    g.fillRect(px, vy - h * 0.24 * k, 10 * k + 1, h * 0.55 * k);
  }
}
function saloonView(g, w, h, band) {
  g.fillStyle = '#cfd3d2';
  g.fillRect(0, 0, w, h);
  const [x, y] = [w / 2, h * 0.36];
  shape(g, '#70777b', [[0, h], [w, h], [x + 9, y + 12], [x - 9, y + 12]]); // prettier-ignore
  shape(g, '#eef0ee', [[0, 0], [w, 0], [x + 9, y - 8], [x - 9, y - 8]]); // prettier-ignore
  for (const way of [-1, 1]) {
    shape(g, band, [[x + way * w * 0.5, h * 0.98], [x + way * w * 0.3, h * 0.98], [x + way * 8, y + 11], [x + way * 12, y + 7], [x + way * w * 0.5, h * 0.62]]); // prettier-ignore
    shape(g, '#34424c', [[x + way * w * 0.5, h * 0.12], [x + way * w * 0.5, h * 0.5], [x + way * 14, y + 4], [x + way * 14, y - 4]]); // prettier-ignore
    for (const k of [0.75, 0.42, 0.22]) {
      g.fillStyle = '#e9b23a';
      g.fillRect(x + way * w * 0.36 * k, y - h * 0.3 * k, 2.5 * k + 1, h * 0.75 * k);
    }
  }
}
/** people as small upright shapes who wander on the spot from one picture to the next */
function people(g, x, y, w, h, n, seed, t) {
  for (let i = 0; i < n; i++) {
    const r = (k) => Math.abs(Math.sin((i + 1) * 12.9898 * k + seed * 78.233) * 43758.5453) % 1;
    const far = 0.25 + 0.75 * r(1.7);
    const px = x + w * (0.06 + 0.5 * r(3.1) * far + (1 - far) * 0.45) + Math.sin(t * 0.4 + i * 2) * 2 * far;
    const [high, foot] = [h * 0.42 * far, y + h * (0.36 + 0.55 * far)];
    g.fillStyle = ['#23303c', '#5b2f35', '#e0ddd2', '#3d5d7c', '#8a6a3a', '#2f4a3a'][i % 6];
    g.beginPath();
    g.roundRect(px - high * 0.14, foot - high * 0.84, high * 0.28, high * 0.84, high * 0.1);
    g.fill();
    g.fillStyle = '#6b4a36';
    g.beginPath();
    g.arc(px, foot - high * 0.91, high * 0.1, 0, 7);
    g.fill();
  }
}
const CAMERAS = [['PLATFORM  FRONT', 'left', 7], ['PLATFORM  REAR', 'left', 5], ['SALOON  CAR 1', 'saloon', 4], ['PLATFORM  FAR SIDE', 'right', 3]]; // prettier-ignore

/** draws four camera pictures */
export function drawCctv(g, w, h, s, rake, seed = 0) {
  g.fillStyle = '#05080a';
  g.fillRect(0, 0, w, h);
  const [tw, th] = [Math.floor(w / 2) - 3, Math.floor((h - 34) / 2) - 3];
  const t = s.time ?? 0;
  CAMERAS.forEach(([name, kind, n], i) => {
    const [x, y] = [(i % 2) * (tw + 6), Math.floor(i / 2) * (th + 6)];
    g.save();
    g.beginPath();
    g.rect(x, y, tw, th);
    g.clip();
    g.translate(kind === 'right' ? x * 2 + tw : 0, 0);
    if (kind === 'right') g.scale(-1, 1);
    g.drawImage(view(kind === 'saloon' ? 'saloon' : 'platform', tw, th, rake.paint.band), x, y);
    if (kind !== 'saloon') people(g, x, y, tw, th, n + (seed % 3), i + seed, t);
    g.restore();
    g.fillStyle = `rgba(8,16,22,${0.12 + 0.3 * share(s.night) * 0.4})`;
    g.fillRect(x, y, tw, th);
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.fillRect(x, y, tw, 26);
    write(g, name, x + 8, y + 14, 21, '#f4f6f5', { a: 'left', room: tw - 16 });
  });
  const [l, r] = [share(s.doors?.left), share(s.doors?.right)];
  const state = (x, word, open) => {
    panel(g, x, h - 30, w / 2 - 8, 28, open > 0.02 ? C.yellow : '#123a25');
    write(g, `${word}  ${open > 0.02 ? 'OPEN' : 'CLOSED'}`, x + w / 4 - 4, h - 15, 22, open > 0.02 ? '#15181a' : '#8ff0b1');
  };
  state(4, '◀ DOORS', l);
  state(w / 2 + 4, 'DOORS ▶', r);
}
