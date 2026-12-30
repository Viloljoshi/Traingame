// Markings: the sheet of words and stickers of a rake, and where they and the displays go on a car.
import * as THREE from 'three';
import { DOOR_W, EAVE, bays, doorSpots } from './layout.js';
import { KIND, pen } from './shape.js';
import { lining, wall } from './body.js';
import { cove } from './saloon.js';
import { doorFace } from './doors.js';
import { SIGN } from './signs.js';
import { emblem } from './emblem.js';
import { colourOf } from './looks.js';

const SIZE = 1024;
const LATIN = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const HINDI = "'Mukta', 'Kohinoor Devanagari', 'Devanagari MT', sans-serif";
/** places on the sheet in pixels: [x, y, w, h] */
const AT = {
  name: [0, 0, 640, 150],
  number: [660, 0, 340, 90],
  lean: [0, 170, 150, 150],
  gap: [160, 170, 150, 150],
  priority: [330, 170, 330, 150],
  alarm: [680, 110, 150, 210],
  button: [850, 110, 90, 150],
  poster: [0, 340, 330, 440],
  poster2: [350, 340, 330, 440],
  map: [0, 800, 1024, 120],
  shut: [700, 340, 150, 150],
  data: [700, 510, 300, 200],
  plate: [700, 720, 300, 64],
  front: [0, 930, 380, 90],
  side: [390, 930, 180, 90],
  label: [580, 930, 150, 90],
};
const rect = (k) => {
  const [x, y, w, h] = AT[k];
  return [x / SIZE, 1 - (y + h) / SIZE, (x + w) / SIZE, 1 - y / SIZE];
};
/** colour that can be read on the side of the car */
const dark = (hex) => new THREE.Color(hex).getHSL({}).l < 0.45;

/** draws the sheet of a rake */
export function markSheet(rake, look) {
  const ink = { name: '#1b2024', number: '#1b2024', ...look.ink };
  const number = `${rake.line}-0${1 + (rake.id.length % 7)} · ${2100 + rake.id.charCodeAt(0) * 7}`;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const box = (k, draw) => {
    const [x, y, w, h] = AT[k];
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(w, h);
    g.restore();
  };
  const text = (s, x, y, font, colour, align = 'left') => {
    g.font = font;
    g.fillStyle = colour;
    g.textAlign = align;
    g.fillText(s, x, y);
  };
  const { band, accent } = rake.paint;
  box('name', () => {
    // the sign: a ring with a rising track through it, drawn for this game and not the operator's own
    g.lineWidth = 15;
    g.strokeStyle = ink.name;
    g.beginPath();
    g.arc(76, 75, 56, 0, 7);
    g.stroke();
    g.fillStyle = dark(band) ? band : accent;
    g.fillRect(8, 58, 136, 34);
    g.lineWidth = 4;
    g.strokeStyle = '#fff';
    g.strokeRect(8, 58, 136, 34);
    text(rake.line, 76, 86, `700 32px ${LATIN}`, '#fff', 'center');
    text('मुंबई मेट्रो', 160, 66, `700 66px ${HINDI}`, ink.name);
    text('MUMBAI METRO', 162, 128, `700 56px ${LATIN}`, ink.name);
  });
  box('number', () => text(number, 6, 66, `600 70px ${LATIN}`, ink.number));
  box('plate', (w, h) => {
    g.fillStyle = '#eef0f0';
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 10);
    g.fill();
    text(number, w / 2, 50, `600 52px ${LATIN}`, '#1b2024', 'center');
  });
  const round = (k, colour, draw) =>
    box(k, () => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(75, 75, 72, 0, 7);
      g.fill();
      g.lineWidth = 12;
      g.strokeStyle = colour;
      g.beginPath();
      g.arc(75, 75, 62, 0, 7);
      g.stroke();
      draw();
      g.beginPath();
      g.moveTo(32, 32);
      g.lineTo(118, 118);
      g.stroke();
    });
  const figure = (x, lean) => {
    g.fillStyle = '#16191c';
    g.beginPath();
    g.arc(x + lean * 1.5, 40, 10, 0, 7);
    g.fill();
    g.lineWidth = 13;
    g.save();
    g.strokeStyle = '#16191c';
    g.beginPath();
    g.moveTo(x + lean, 58);
    g.lineTo(x, 92);
    g.lineTo(x - lean * 0.4, 122);
    g.stroke();
    g.restore();
    g.lineWidth = 12;
  };
  round('lean', '#cf2a22', () => {
    figure(74, 14);
    g.fillStyle = '#16191c';
    g.fillRect(100, 30, 8, 90);
  });
  round('shut', '#cf2a22', () => {
    g.fillStyle = '#16191c';
    g.fillRect(40, 40, 30, 70);
    g.fillRect(80, 40, 30, 70);
  });
  box('gap', (w, h) => {
    g.fillStyle = '#f0c018';
    g.beginPath();
    g.moveTo(w / 2, 6);
    g.lineTo(w - 6, h - 12);
    g.lineTo(6, h - 12);
    g.closePath();
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = '#16191c';
    g.stroke();
    text('!', w / 2, h - 26, `700 92px ${LATIN}`, '#16191c', 'center');
  });
  box('priority', (w, h) => {
    g.fillStyle = '#1c5fa8';
    g.fillRect(0, 0, w, h);
    text('राखीव आसन', w / 2, 62, `700 48px ${HINDI}`, '#fff', 'center');
    text('PRIORITY SEAT', w / 2, 116, `600 44px ${LATIN}`, '#fff', 'center');
  });
  box('alarm', (w, h) => {
    g.fillStyle = '#c9261f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#eceff0';
    g.fillRect(22, 70, w - 44, 92);
    g.fillStyle = '#c9261f';
    g.beginPath();
    g.arc(w / 2, 116, 30, 0, 7);
    g.fill();
    text('SOS', w / 2, 52, `700 46px ${LATIN}`, '#fff', 'center');
    text('आपत्कालीन', w / 2, 194, `700 26px ${HINDI}`, '#fff', 'center');
  });
  box('button', (w, h) => {
    g.fillStyle = '#c4c9cc';
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, 34);
    g.fill();
    g.fillStyle = '#1d8f4a';
    g.beginPath();
    g.arc(w / 2, 52, 27, 0, 7);
    g.fill();
    g.fillStyle = '#23282b';
    g.beginPath();
    g.arc(w / 2, 110, 18, 0, 7);
    g.fill();
  });
  for (const k of ['front', 'side']) if (look.sheet[k]) box(k, (w, h) => emblem(g, look.sheet[k], w, h, LATIN));
  if (look.door.label)
    box('label', (w, h) => {
      g.fillStyle = colourOf(rake, look.door.label);
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (const [y, l] of [[20, 0.7], [44, 0.82], [66, 0.5]]) g.fillRect(12, y, (w - 24) * l, 7); // prettier-ignore
    });
  poster(g, box, text, 'poster', [band, '#fff', accent], 'स्वच्छ मेट्रो', 'KEEP YOUR METRO CLEAN');
  poster(g, box, text, 'poster2', ['#12344d', '#f5d36a', '#e9f1f4'], 'एक प्रवास, एक कार्ड', 'ONE CARD, EVERY LINE');
  box('map', (w, h) => {
    g.fillStyle = '#f4f6f6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = dark(band) ? band : accent;
    g.fillRect(24, 74, w - 48, 9);
    for (let i = 0; i < 24; i++) {
      const x = 34 + i * ((w - 68) / 23);
      g.fillStyle = '#fff';
      g.lineWidth = 4;
      g.strokeStyle = '#20262a';
      g.beginPath();
      g.arc(x, 78, i % 6 ? 6 : 10, 0, 7);
      g.fill();
      g.stroke();
      g.save();
      g.translate(x + 2, 62);
      g.rotate(-0.8);
      g.fillStyle = '#39424a';
      g.fillRect(0, -3, 34 + ((i * 37) % 26), 5);
      g.restore();
    }
  });
  box('data', () => {
    ['TARE 40.0 t', 'LOAD 25.5 t', '25 kV 50 Hz', 'REV 02-26'].forEach((s, i) => text(s, 4, 40 + i * 46, `600 40px ${LATIN}`, '#2a3034'));
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function poster(g, box, text, key, [ground, ink, spot], mr, en) {
  box(key, (w, h) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    g.fillStyle = spot;
    g.beginPath();
    g.arc(w * 0.62, h * 0.62, w * 0.42, 0, 7);
    g.fill();
    g.fillStyle = ground;
    g.beginPath();
    g.roundRect(w * 0.36, h * 0.44, w * 0.5, h * 0.34, 26);
    g.fill();
    g.fillStyle = ink;
    g.fillRect(w * 0.42, h * 0.5, w * 0.17, h * 0.13);
    g.fillRect(w * 0.63, h * 0.5, w * 0.17, h * 0.13);
    text(mr, w / 2, 74, `700 48px ${HINDI}`, ink, 'center');
    text(en, w / 2, 124, `600 34px ${LATIN}`, ink, 'center');
  });
}

const PLAIN = pen('#ffffff', 0.45, 0, 0, 0.95);
const INSIDE = pen('#ffffff', 0.4, 0, 40, 0.9);
const AMBER = pen('#ffffff', 0.25, 0, 1);
const SCREEN = pen('#ffffff', 0.25, 0, 2);

/** everything with a picture on it, in one shape */
export function drawMarks(rake, look, nose, s) {
  s.both(() => {
    outside(rake, look, nose, s);
    doorsAndInside(rake, look, s);
  });
  if (nose) frontMarks(rake, look, nose, s);
}
function outside(rake, look, nose, s) {
  const at = wall(rake);
  const b = bays(rake);
  const put = (key, x, y, w, h) => s.picture(at, x - w / 2, x + w / 2, y - h / 2, y + h / 2, rect(key), 0.003, 1, 2);
  s.use(PLAIN).mark();
  const mid = b[Math.floor(b.length / 2)];
  const y = look.nameAt ?? 1.62;
  const { sheet } = look;
  if (sheet.name) put('name', (b[0].x0 + b[0].x1) / 2, y, 1.15, 0.27);
  if (sheet.side) for (const q of b) put('side', (q.x0 + q.x1) / 2, sheet.side.y, sheet.side.w, sheet.side.h);
  put('number', mid.x1 - 0.75, sheet.numberAt, 0.42, 0.11);
  put('data', b[0].x0 + 0.5, 1.0, 0.24, 0.16);
  // destination over the window of the middle bay
  const c = (mid.x0 + mid.x1) / 2;
  s.use(AMBER);
  s.picture(at, c - 0.5, c + 0.5, EAVE - 0.17, EAVE - 0.035, SIGN.dest, 0.003, 1, 2);
}
function doorsAndInside(rake, look, s) {
  const out = wall(rake, doorFace(look));
  const inner = lining(rake);
  const slope = cove(rake);
  doorSpots(rake).forEach((x) => {
    // stickers on both leaves, outside and in
    for (const dir of [-1, 1]) {
      s.use(pen('#ffffff', 0.4, 0, KIND.door, 0.95)).mark(dir, 1);
      const c = x + dir * 0.35;
      if (look.door.label) s.picture(out, c - 0.17, c + 0.17, 2.7, 2.83, rect('label'), 0.006);
      s.picture(out, c - 0.055, c + 0.055, 1.44, 1.55, rect('lean'), 0.003);
    }
    s.use(PLAIN).mark();
    s.picture(wall(rake), x + DOOR_W / 2 + 0.1, x + DOOR_W / 2 + 0.17, 1.42, 1.54, rect('button'), 0.004);
    s.use(SCREEN);
    s.picture(slope, -x - 0.5, -x + 0.5, 0.2, 0.62, SIGN.next, 0.006);
    s.use(INSIDE);
    s.picture(inner, -(x + DOOR_W / 2 + 0.2), -(x + DOOR_W / 2 + 0.06), 2.02, 2.22, rect('alarm'), 0.004);
    s.picture(slope, -x + 0.6, -x + 1.9, 0.18, 0.7, rect('map'), 0.004);
  });
  for (const b of bays(rake)) {
    s.use(INSIDE);
    s.picture(inner, -b.x1 + 0.06, -b.x1 + 0.26, 2.3, 2.39, rect('priority'), 0.004);
  }
}
/** the sign over the windscreen and the number on the nose */
function frontMarks(rake, look, nose, s) {
  const front = (u, v) => nose.place(-u, v);
  s.mark();
  const { yt, zt } = nose.d.screen;
  const { dest } = look.sheet;
  const w = dest?.w ?? Math.min(0.72, zt - 0.12);
  const y = dest?.y ?? yt + 0.075;
  s.use(AMBER);
  s.picture(front, -w, w, y, dest ? y + (w * 2) / 7.5 : Math.min(y + (w * 2) / 7.5, EAVE - 0.01), SIGN.dest, 0.004, 14, 4);
  s.use(PLAIN);
  const { front: mark } = look.sheet;
  if (mark) s.picture(front, -mark.w / 2, mark.w / 2, mark.y - mark.h / 2, mark.y + mark.h / 2, rect('front'), 0.004, 6, 3);
  if (look.front.number !== false) s.picture(front, -0.15, 0.15, 1.1, 1.164, rect('plate'), 0.004, 4, 2);
}
