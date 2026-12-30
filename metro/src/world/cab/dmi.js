// The numbers behind the driver's speed screen and its picture. Everything above the line "picture" is plain arithmetic and tested by itself.
import { FONT } from './sheet.js';
import { FLAT_OUT } from '../../sim/player.js';

const FROM = 144; // degrees clockwise to the left of upright where the scale begins
export const COLOURS = {
  grey: '#c6ccd0',
  dim: '#5f686e',
  white: '#f1f4f5',
  yellow: '#f0c419',
  orange: '#f08a1c',
  red: '#e5261f',
  green: '#3ccf6e',
  back: '#0a1018',
  line: '#24313d',
};

const num = (v, or = 0) => (Number.isFinite(v) ? v : or);
/** the end of the scale: the next full 20 above the fastest a train can be driven */
export const dialMax = (maxV) => Math.ceil((num(maxV, 80) * FLAT_OUT) / 20) * 20;
/** angle of a speed on the dial, radians clockwise from upright */
export const dialAngle = (v, max) => ((-FROM + (Math.min(Math.max(num(v), 0), max) / max) * 2 * FROM) * Math.PI) / 180;
/** height of the distance bar, 0..1: even up to 100 m, then ever finer to 1000 m, so that the last metres can be read */
export function barShare(dist) {
  const d = Math.min(1000, Math.max(0, num(dist)));
  return d <= 100 ? (d / 100) * 0.4 : 0.4 + 0.6 * Math.log10(d / 100);
}
/** what the lever is doing, as the driver reads it: share of full power or of full brake */
export function effort(notch) {
  const n = Math.max(-1, Math.min(1, num(notch)));
  if (Math.abs(n) < 0.02) return { name: 'COAST  मोकळी', share: 0, colour: 'grey' };
  return n > 0 ? { name: 'POWER  शक्ती', share: n, colour: 'green' } : { name: 'BRAKE  ब्रेक', share: -n, colour: 'yellow' };
}
/** metres as a driver reads them: tens above 100, kilometres above 1000 */
export function metres(dist) {
  const d = Math.max(0, num(dist));
  if (d >= 1000) return `${(d / 1000).toFixed(1)} km`;
  return `${d >= 100 ? Math.round(d / 10) * 10 : Math.round(d)} m`;
}
/** hours (0..24), seconds of the day or ready text as hh:mm:ss */
export function clockText(clock) {
  if (typeof clock === 'string') return clock;
  const s = Math.floor((num(clock) <= 24 ? num(clock) * 3600 : num(clock)) % 86400);
  return [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');
}
/** a station or a place given as text or as { mr, en } */
export const nameOf = (place) => (typeof place === 'string' ? { mr: '', en: place } : { mr: place?.mr ?? '', en: place?.en ?? '' });

// ---- picture ----

/** text on a canvas; o.a alignment, o.w weight, o.room widest it may be */
export function write(g, words, x, y, px, colour, o = {}) {
  g.font = `${o.w ?? 600} ${px}px ${FONT}`;
  g.textAlign = o.a ?? 'center';
  g.textBaseline = 'middle';
  g.fillStyle = colour;
  g.fillText(words, x, y, o.room);
}
export function panel(g, x, y, w, h, fill, edge) {
  g.beginPath();
  g.roundRect(x, y, w, h, 6);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = 2;
    g.stroke();
  }
}
const arc = (g, x, y, r, a, b, wide, colour) => {
  if (b <= a) return;
  g.beginPath();
  g.arc(x, y, r, a - Math.PI / 2, b - Math.PI / 2);
  g.lineWidth = wide;
  g.strokeStyle = colour;
  g.stroke();
};
/** the round speedometer centred on (x, y) with radius r */
function dial(g, s, max, x, y, r) {
  const at = (v) => dialAngle(v, max);
  arc(g, x, y, r, at(0), at(max), 10, '#1b2631');
  arc(g, x, y, r, at(0), at(s.v), 10, COLOURS.grey);
  for (let v = 0; v <= max; v += 5) {
    const [a, big] = [at(v) - Math.PI / 2, v % 20 === 0];
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const [r0, r1] = [r - (big ? 34 : v % 10 ? 21 : 27), r - 13];
    g.beginPath();
    g.moveTo(x + c * r0, y + d * r0);
    g.lineTo(x + c * r1, y + d * r1);
    g.lineWidth = big ? 4 : 2;
    g.strokeStyle = COLOURS.white;
    g.stroke();
    if (big) write(g, String(v), x + c * (r - 55), y + d * (r - 53), 31, COLOURS.white);
  }
  needle(g, at(s.v), x, y, r, COLOURS.grey);
  write(g, String(Math.round(num(s.v))), x, y + 3, 66, '#0a0f14', { w: 700 });
  write(g, 'km/h', x, y + r * 0.62, 24, COLOURS.grey);
}
function needle(g, a, x, y, r, colour) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(-7, 0);
  g.lineTo(-7, -r * 0.62);
  g.lineTo(-2.5, -r * 0.7);
  g.lineTo(-2.5, -r + 18);
  g.lineTo(2.5, -r + 18);
  g.lineTo(2.5, -r * 0.7);
  g.lineTo(7, -r * 0.62);
  g.lineTo(7, 0);
  g.fill();
  g.beginPath();
  g.arc(0, 0, 47, 0, 7);
  g.fill();
  g.restore();
}
/** bar at the left that shrinks towards the stopping place */
function distance(g, s, x, y, w, h) {
  write(g, metres(s.dist), x + w / 2 + 6, y - 20, 32, COLOURS.white, { w: 700, room: w + 44 });
  for (const d of [0, 25, 50, 75, 100, 200, 400, 700, 1000]) {
    const at = y + h - barShare(d) * h;
    g.fillStyle = d % 100 ? COLOURS.dim : COLOURS.grey;
    g.fillRect(x, at - 1, d % 100 ? 12 : 20, d % 100 ? 2 : 3);
  }
  const high = barShare(s.dist) * h;
  g.fillStyle = s.dist < 60 && s.v > 1 ? COLOURS.yellow : COLOURS.grey;
  g.fillRect(x + 28, y + h - high, w - 34, high);
}
const MODES = { ATO: ['#1f8f4a', '#ffffff'], ATP: ['#1d5fae', '#ffffff'], OFF: ['#7a1a17', '#ffffff'] };
/** boxes at the right: mode, power or brake, doors */
function boxes(g, s, x, w) {
  const mode = MODES[s.mode] ? s.mode : 'OFF';
  panel(g, x, 16, w, 78, MODES[mode][0]);
  write(g, mode, x + w / 2, 58, 58, MODES[mode][1], { w: 700 });
  const { name, share, colour } = effort(s.notch);
  panel(g, x, 104, w, 168, '#121b25', COLOURS.line);
  write(g, name, x + 10, 124, 20, COLOURS.grey, { a: 'left', room: w - 20 });
  write(g, `${Math.round(share * 100)}%`, x + w / 2, 174, 50, COLOURS[colour], { w: 700 });
  g.fillStyle = COLOURS.line;
  g.fillRect(x + 14, 222, w - 28, 26);
  g.fillStyle = COLOURS[colour];
  g.fillRect(x + 14, 222, (w - 28) * share, 26);
  const doors = Math.max(num(s.doors?.left), num(s.doors?.right)) > 0.02;
  panel(g, x, 282, w, 44, doors ? COLOURS.yellow : '#12331f', doors ? null : '#2a7a48');
  write(g, doors ? 'DOORS OPEN' : 'DOORS SHUT', x + w / 2, 306, 25, doors ? '#15181a' : '#8ff0b1', { room: w - 10 });
}
/** line of words at the foot */
function message(g, s, w, h) {
  const alarm = s.alarm ? (typeof s.alarm === 'string' ? s.alarm : 'ALARM  सूचना') : '';
  panel(g, 10, h - 74, w - 20, 64, alarm ? '#a3150f' : '#101923', alarm ? null : COLOURS.line);
  if (alarm) return write(g, alarm, w / 2, h - 40, 36, '#ffffff', { w: 700, room: w - 40 });
  const { mr, en } = nameOf(s.next);
  write(g, mr || en, 24, h - 40, 36, COLOURS.white, { a: 'left', w: 700, room: w * 0.46 });
  if (mr) write(g, en, w - 24, h - 40, 30, COLOURS.grey, { a: 'right', room: w * 0.46 });
}
/** draws the whole speed screen */
export function drawDmi(g, w, h, s, rake) {
  g.fillStyle = COLOURS.back;
  g.fillRect(0, 0, w, h);
  const r = (h - 92) / 2 - 6;
  distance(g, s, 18, 52, 84, h - 142);
  dial(g, s, dialMax(rake.maxV), 128 + r, 14 + r + 10, r);
  boxes(g, s, w - 176, 166);
  message(g, s, w, h);
}
