// One sheet with everything that is printed or painted on the street: hoardings, posters, shop boards, banners, packets. All brands are made up.
import { canvasTex } from '../../../kit/mesher.js';

const W = 1024;
const FONT = '"Kohinoor Devanagari","Noto Sans Devanagari","Mukta","Barlow Condensed",sans-serif';
/** places in the sheet: [x, y, w, h] in pixels from the top left */
const TILES = {
  ...grid('hoarding', 4, 2, 0, 0, 512, 256),
  ...grid('poster', 6, 6, 0, 512, 128, 192),
  packets: [768, 512, 256, 96],
  strips: [768, 608, 256, 96],
  ...grid('board', 8, 4, 0, 704, 256, 64),
  ...grid('banner', 4, 4, 0, 832, 256, 96),
  stop: [0, 928, 512, 48],
  sign: [512, 928, 64, 96],
  danger: [576, 928, 64, 64],
  plate: [640, 928, 96, 32],
  white: [992, 992, 32, 32],
};
function grid(name, n, cols, x, y, w, h) {
  return Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}${i}`, [x + (i % cols) * w, y + Math.floor(i / cols) * h, w, h]]));
}
/** where a picture lies in the texture: [u0, v0, u1, v1], v up */
export function tileOf(name) {
  const [x, y, w, h] = TILES[name];
  const e = 1.5;
  return [(x + e) / W, 1 - (y + h - e) / W, (x + w - e) / W, 1 - (y + e) / W];
}
/** [upper colour, lower colour, ink, large, small, drawing] */
const HOARDINGS = [
  ['#0d3b66', '#1b6ca8', '#fff6d5', 'सागर चहा', 'दिवसाची गोड सुरुवात', 'cup'],
  ['#f6e7c1', '#efb43c', '#7a1f1f', 'SWARNADEEP', 'JEWELLERS SINCE 1962', 'ring'],
  ['#e9f3ee', '#9ecfb9', '#0f4c3a', 'HILLVIEW HEIGHTS', '2 & 3 BHK  THANE WEST', 'towers'],
  ['#3b1053', '#a02d7a', '#ffe9f6', 'ZIPPO FRESH', 'भाजी घरपोच 15 मिनिटांत', 'bag'],
];
const POSTERS = [
  ['#c8321f', '#f7d046', '#fff', 'मसाला', 'पापड', 'ring'],
  ['#0b6e8c', '#7fd0d6', '#fff', 'NIRJAL', 'शुद्ध पाणी', 'cup'],
  ['#16161c', '#5b2c83', '#f5e6ff', 'रंगमंच', 'नवे नाटक', 'ring'],
  ['#f3efe4', '#d9c48f', '#3b2b1a', 'KALA', 'SAREES', 'bag'],
  ['#155a35', '#8cc152', '#fffbe0', 'HARIT', 'BANK', 'towers'],
  ['#f28a1d', '#ffd27a', '#5a1500', 'MANGO', 'आंबा बर्फी', 'cup'],
];
const BOARDS = [
  ['#b81f1b', '#ffe9a8', 'आमचा वडापाव'],
  ['#6b3a1c', '#ffe7bd', 'कटिंग चहा'],
  ['#f2b632', '#7a1712', 'ताजा रस  JUICE'],
  ['#1d7a43', '#ffffff', 'नारळ पाणी'],
  ['#7a1f3d', '#ffd98a', 'पान शॉप  PAAN'],
  ['#1f4f9a', '#ffffff', 'सँडविच SANDWICH'],
  ['#e0632a', '#fff5d6', 'पाव भाजी'],
  ['#efe8d6', '#a01f1f', 'फुल भंडार'],
];
const BANNERS = [
  ['#f07c1b', '#7a1200', 'हार्दिक शुभेच्छा', 'नवचैतन्य मित्र मंडळ'],
  ['#fdf6e3', '#1c4a8c', 'भव्य सेल 50%', 'आनंद वस्त्र दालन'],
  ['#0f7a70', '#ffffff', 'रक्तदान शिबिर', 'रविवारी सकाळी 9'],
  ['#f6cf3a', '#8c1515', 'COACHING CLASSES', 'SSC  HSC  JEE'],
];
const hash = (n) => {
  const v = Math.sin(n * 91.7) * 43758.5453;
  return v - Math.floor(v);
};
function text(g, words, x, y, size, room, weight = 700) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.save();
  g.translate(x, y);
  g.scale(Math.min(1, room / Math.max(1, g.measureText(words).width)), 1);
  g.fillText(words, 0, 0);
  g.restore();
}
function fade(g, [x, y, w, h], a, b) {
  const s = g.createLinearGradient(x, y, x, y + h);
  s.addColorStop(0, a);
  s.addColorStop(1, b);
  g.fillStyle = s;
  g.fillRect(x, y, w, h);
}
/** small drawings that give an advertisement something to look at; s = size */
const DRAW = {
  cup(g, x, y, s) {
    g.beginPath();
    g.moveTo(x - s * 0.4, y - s * 0.3);
    g.lineTo(x + s * 0.4, y - s * 0.3);
    g.lineTo(x + s * 0.28, y + s * 0.4);
    g.lineTo(x - s * 0.28, y + s * 0.4);
    g.fill();
    g.lineWidth = s * 0.07;
    for (const k of [-0.18, 0, 0.18]) {
      g.beginPath();
      g.moveTo(x + k * s, y - s * 0.38);
      g.quadraticCurveTo(x + k * s + s * 0.12, y - s * 0.52, x + k * s, y - s * 0.68);
      g.stroke();
    }
  },
  ring(g, x, y, s) {
    g.lineWidth = s * 0.1;
    g.beginPath();
    g.arc(x, y + s * 0.1, s * 0.33, 0, 7);
    g.stroke();
    for (let k = 0; k < 8; k++) {
      g.beginPath();
      g.arc(x + Math.cos(k * 0.785) * s * 0.33, y + s * 0.1 + Math.sin(k * 0.785) * s * 0.33, s * 0.085, 0, 7);
      g.fill();
    }
  },
  towers(g, x, y, s) {
    for (const [k, h] of [
      [-0.34, 0.6],
      [-0.08, 0.95],
      [0.18, 0.75],
    ]) {
      g.fillRect(x + k * s, y + s * 0.45 - h * s, s * 0.21, h * s);
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 0.45;
      for (let r = 0; r < h * 9; r++) g.fillRect(x + k * s + s * 0.03, y + s * 0.42 - r * s * 0.1, s * 0.15, s * 0.035);
      g.restore();
    }
  },
  bag(g, x, y, s) {
    g.fillRect(x - s * 0.32, y - s * 0.2, s * 0.64, s * 0.64);
    g.lineWidth = s * 0.07;
    g.beginPath();
    g.arc(x, y - s * 0.2, s * 0.17, Math.PI, 0);
    g.stroke();
  },
};
function advert(g, name, [top, low, ink, large, small, drawing], tall) {
  const [x, y, w, h] = TILES[name];
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  fade(g, TILES[name], top, low);
  g.fillStyle = 'rgba(255,255,255,.13)';
  g.beginPath();
  g.arc(x + w * (tall ? 0.5 : 0.8), y + h * (tall ? 0.36 : 0.5), h * (tall ? 0.3 : 0.62), 0, 7);
  g.fill();
  g.fillStyle = g.strokeStyle = ink;
  if (tall) {
    DRAW[drawing](g, x + w / 2, y + h * 0.36, w * 0.7);
    text(g, large, x + w / 2, y + h * 0.7, 34, w - 14);
    text(g, small, x + w / 2, y + h * 0.87, 22, w - 18, 500);
  } else {
    DRAW[drawing](g, x + w * 0.8, y + h * 0.52, h * 0.72);
    text(g, large, x + w * 0.33, y + h * 0.4, 82, w * 0.58);
    text(g, small, x + w * 0.33, y + h * 0.72, 38, w * 0.56, 500);
  }
  g.restore();
}
function boards(g) {
  BOARDS.forEach(([ground, ink, words], i) => {
    const [x, y, w, h] = TILES[`board${i}`];
    g.fillStyle = ground;
    g.fillRect(x, y, w, h);
    g.strokeStyle = g.fillStyle = ink;
    g.lineWidth = 2.5;
    g.strokeRect(x + 5, y + 5, w - 10, h - 10);
    text(g, words, x + w / 2, y + h / 2 + 3, 40, w - 26);
  });
  BANNERS.forEach(([ground, ink, large, small], i) => {
    const [x, y, w, h] = TILES[`banner${i}`];
    g.fillStyle = ground;
    g.fillRect(x, y, w, h);
    g.fillStyle = ink;
    g.fillRect(x, y + h - 9, w, 9);
    text(g, large, x + w / 2, y + 36, 42, w - 18);
    text(g, small, x + w / 2, y + 72, 23, w - 26, 500);
  });
}
/** rows of small packets for the kiosks */
function packets(g) {
  const HUES = ['#c22820', '#e9b52c', '#1f7a4a', '#2458a8', '#f1efe6', '#8c2f78', '#e4762a', '#15161a'];
  const [x, y, w, h] = TILES.packets;
  g.fillStyle = '#3a2a1e';
  g.fillRect(x, y, w, h);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 16; c++) {
      g.fillStyle = HUES[Math.floor(hash(r * 16 + (c >> 1)) * HUES.length)];
      g.fillRect(x + c * 16 + 1, y + r * 24 + 4, 14, 17);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fillRect(x + c * 16 + 4, y + r * 24 + 9, 8, 3);
    }
  const [a, b, l, t] = TILES.strips;
  g.fillStyle = '#4a3626';
  g.fillRect(a, b, l, t);
  for (let c = 0; c < 20; c++)
    for (let r = 0; r < 8; r++) {
      g.fillStyle = HUES[Math.floor(hash(c * 3 + 5) * HUES.length)];
      g.fillRect(a + c * 12.8 + 1.5, b + r * 12 + 0.5, 10, 10.5);
    }
}
function signs(g) {
  const at = (name, ground) => {
    const [x, y, w, h] = TILES[name];
    g.fillStyle = ground;
    g.fillRect(x, y, w, h);
    return [x, y, w, h];
  };
  let [x, y, w, h] = at('stop', '#b3201c');
  g.fillStyle = '#fff';
  text(g, 'बस थांबा     BUS STOP', x + w / 2, y + h / 2 + 2, 34, w - 60);
  [x, y, w, h] = at('sign', '#b3201c');
  g.fillStyle = '#fff';
  text(g, 'बस', x + w / 2, y + 24, 30, w - 10);
  g.fillRect(x + 6, y + 44, w - 12, h - 50);
  g.fillStyle = '#222';
  text(g, '27  88', x + w / 2, y + 58, 17, w - 16);
  text(g, '302  461', x + w / 2, y + 78, 17, w - 16);
  [x, y, w, h] = at('danger', '#f0c22a');
  g.fillStyle = '#a01510';
  text(g, 'धोका', x + w / 2, y + 22, 26, w - 10);
  text(g, '11000 V', x + w / 2, y + 48, 17, w - 10);
  [x, y, w, h] = at('plate', '#eeeeea');
  g.fillStyle = '#1b1b1b';
  text(g, 'MH 00 AB 0000', x + w / 2, y + h / 2 + 1, 17, w - 10);
  at('white', '#ffffff');
}
/** the sheet as a texture; whoever asks for it disposes of it */
export const sheet = () =>
  canvasTex(W, W, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, W);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    HOARDINGS.forEach((a, i) => advert(g, `hoarding${i}`, a, false));
    POSTERS.forEach((a, i) => advert(g, `poster${i}`, a, true));
    boards(g);
    packets(g);
    signs(g);
  });
