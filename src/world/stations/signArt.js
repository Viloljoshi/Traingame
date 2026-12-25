// Paints the sheets of signs: posters, stalls, windows and marks shared by all stations, and the boards with a station's own name.
import { canvasTex } from '../mesher.js';
import { CELLS, LINE, MURALS, NUMBERS, OPENINGS, OWN, SHEET, STALLS } from './signs.js';

const FONT = '"Mukta","Barlow Condensed",sans-serif';
const YELLOW = '#f2c114';
const INK = '#15120a';
/** text no wider than `max` */
function fit(g, text, x, y, px, max, weight = 700) {
  let p = px;
  do g.font = `${weight} ${p}px ${FONT}`;
  while (g.measureText(text).width > max && (p -= 2) > 10);
  g.fillText(text, x, y);
}
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const fill = (g, hex, x, y, w, h) => {
  g.fillStyle = hex;
  g.fillRect(x, y, w, h);
};
const disc = (g, hex, x, y, r) => {
  g.fillStyle = hex;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};

// Made-up brands: ground, second colour, lettering, big line, small line, picture
const POSTERS = [
  ['#f6e9cf', '#c43d2b', '#7a1d14', 'SAGAR CHAI', 'सुबह की पहली घूंट', 'cup'],
  ['#1c5b8f', '#f3c22b', '#ffffff', 'KONKAN BANK', 'घर कर्ज ८.४% पासून', 'house'],
  ['#e9462f', '#ffffff', '#ffffff', 'VADA PAV JUNCTION', 'गरमागरम ₹20', 'bun'],
  ['#0f7a5a', '#d8f0c4', '#ffffff', 'NIRMAL COACHING', 'SSC  HSC  JEE  NEET', 'book'],
  ['#ffd33d', '#28201a', '#28201a', 'MASALA MUSIC FM', 'बजाते रहो  92.6', 'waves'],
  ['#5a2a78', '#f2a0c8', '#ffffff', 'PAITHANI SAREES', 'दादर  ठाणे  कल्याण', 'cloth'],
  ['#e8f1f4', '#1f8fb0', '#12445a', 'AARAM MATTRESS', 'झोप हवी? आराम करा', 'bed'],
  ['#22262b', '#ff8a1f', '#ffffff', 'TEJ MOBILES', 'EMI ₹999 पासून', 'phone'],
];
const PICTURES = {
  cup: (g, c) => {
    fill(g, c, 40, 100, 90, 70);
    g.strokeStyle = c;
    g.lineWidth = 10;
    g.strokeRect(126, 114, 26, 34);
    for (const x of [60, 84, 108]) fill(g, '#d8b48c', x, 62, 6, 28);
  },
  house: (g, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(30, 120);
    g.lineTo(95, 62);
    g.lineTo(160, 120);
    g.fill();
    fill(g, '#ffffff', 48, 120, 94, 62);
    fill(g, '#1c5b8f', 82, 140, 26, 42);
  },
  bun: (g) => {
    disc(g, '#e0a35a', 95, 122, 58);
    fill(g, '#7a3f1c', 36, 124, 118, 20);
    fill(g, '#4f9a3c', 40, 118, 110, 8);
  },
  book: (g, c) => {
    fill(g, c, 34, 82, 58, 84);
    fill(g, '#ffffff', 98, 82, 58, 84);
    for (let i = 0; i < 5; i++) fill(g, '#0f7a5a', 106, 94 + i * 14, 42, 4);
  },
  waves: (g, c) => {
    g.strokeStyle = c;
    g.lineWidth = 9;
    for (const r of [16, 34, 52]) {
      g.beginPath();
      g.arc(95, 125, r, -0.9, 0.9);
      g.stroke();
      g.beginPath();
      g.arc(95, 125, r, 2.2, 4.1);
      g.stroke();
    }
  },
  cloth: (g, c) => {
    for (let i = 0; i < 6; i++) fill(g, i % 2 ? c : '#d8a21e', 34 + i * 20, 74, 20, 104);
    fill(g, '#5a2a78', 34, 156, 120, 8);
  },
  bed: (g, c) => {
    fill(g, c, 26, 128, 140, 34);
    fill(g, '#ffffff', 36, 108, 40, 22);
    fill(g, '#12445a', 26, 90, 8, 84);
  },
  phone: (g, c) => {
    fill(g, c, 66, 66, 60, 116);
    fill(g, '#dfeaf0', 73, 78, 46, 86);
  },
};
function poster(g, i) {
  const [ground, second, letters, big, small, picture] = POSTERS[i];
  fill(g, ground, 0, 0, 512, 256);
  fill(g, second, 0, 226, 512, 30);
  PICTURES[picture](g, second);
  g.fillStyle = letters;
  g.textAlign = 'left';
  fit(g, big, 190, 120, 62, 300, 800);
  fit(g, small, 190, 176, 40, 300);
  g.strokeStyle = 'rgba(20,20,20,.55)';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 506, 250);
}
const FRONTS = [
  ['#8c2f22', '#ffe7a8', 'चहा  वडा पाव  समोसा', ['#d9962e', '#b5602a', '#e3c078', '#8a5a34']],
  ['#1f4d78', '#ffffff', 'BOOKS  पुस्तके  NEWS', ['#c43d2b', '#2f8f5a', '#e2b51c', '#4a6fb0']],
  ['#2c6a3f', '#fff3c4', 'JUICE  लस्सी  कोल्ड्रिंक्स', ['#ef8a1d', '#d63a3a', '#8fc03a', '#f2d24a']],
  ['#5c3a78', '#ffe08a', 'JAN AAHAR  जन आहार', ['#e8d5b0', '#c98a3a', '#a34a2a', '#d8c070']],
];
/** the open front of a stall: name, shelves full of goods, someone behind the counter */
function stall(g, i) {
  const R = seeded(40 + i);
  const [ground, letters, name, goods] = FRONTS[i];
  fill(g, '#fff0cc', 0, 0, 512, 256);
  fill(g, '#5d4a38', 0, 62, 512, 194);
  for (const y of [70, 118, 166]) {
    fill(g, '#e9cf9c', 8, y, 496, 42);
    for (let x = 14; x < 490;) {
      const w = 10 + R() * 18;
      const h = 18 + R() * 20;
      fill(g, goods[Math.floor(R() * 4)], x, y + 42 - h, w - 2, h);
      x += w;
    }
    fill(g, '#8a6a48', 0, y + 42, 512, 6);
  }
  for (const [x, shirt] of [
    [170 + i * 30, '#d8d4c8'],
    [350 - i * 20, '#7fa0b8'],
  ]) {
    disc(g, '#5f3d28', x, 128, 17);
    disc(g, '#1d1512', x, 121, 16);
    fill(g, '#5f3d28', x - 12, 124, 24, 16);
    fill(g, shirt, x - 28, 146, 56, 70);
  }
  fill(g, '#c9b48c', 0, 212, 512, 44);
  for (let x = 20; x < 480; x += 46) fill(g, goods[Math.floor(R() * 4)], x, 188 + R() * 8, 34, 26);
  fill(g, ground, 0, 0, 512, 62);
  g.fillStyle = letters;
  g.textAlign = 'center';
  fit(g, name, 256, 45, 42, 480, 800);
}
const WORDS = {
  gap: [YELLOW, INK, 'गाडी आणि फलाटामधील', 'MIND THE GAP'],
  ladies: ['#1d5f9e', '#ffffff', 'महिला', 'LADIES'],
  exit: ['#1f6b3f', '#ffffff', 'बाहेर  बाहर', 'EXIT'],
  cross: ['#c8261c', '#ffffff', 'रूळ ओलांडू नका', 'DO NOT CROSS TRACKS'],
  water: ['#1d5f9e', '#ffffff', 'पिण्याचे पाणी', 'DRINKING WATER'],
  toilet: ['#1d5f9e', '#ffffff', 'शौचालय', 'TOILET'],
  tickets: ['#f3efe2', '#a3231a', 'तिकीट  टिकट', 'TICKETS'],
  first: ['#f3efe2', '#a3231a', 'प्रथम वर्ग', 'FIRST CLASS'],
  police: ['#1a3f78', '#ffffff', 'रेल्वे पोलीस', 'RAILWAY POLICE'],
  smoke: ['#ffffff', '#c8261c', 'धूम्रपान निषेध', 'NO SMOKING'],
  east: [YELLOW, INK, 'पूर्व', 'EAST  →'],
  west: [YELLOW, INK, 'पश्चिम', '←  WEST'],
  master: ['#f3efe2', '#1f3f6b', 'स्थानक प्रबंधक', 'STATION MANAGER'],
  waiting: ['#f3efe2', '#1f3f6b', 'प्रतीक्षालय', 'WAITING ROOM'],
  litter: ['#1f6b3f', '#ffffff', 'स्वच्छ भारत', 'KEEP CLEAN'],
};
function words(g, [ground, letters, top, low]) {
  fill(g, ground, 0, 0, 256, 128);
  g.strokeStyle = letters;
  g.lineWidth = 4;
  g.strokeRect(5, 5, 246, 118);
  g.fillStyle = letters;
  g.textAlign = 'center';
  fit(g, top, 128, 56, 44, 226);
  fit(g, low, 128, 104, 36, 226, 800);
}
/** openings in a wall: white where the wall's own colour is to show */
const HOLES = {
  window(g) {
    fill(g, '#8c867a', 62, 52, 132, 150);
    fill(g, '#2e3a42', 70, 60, 116, 134);
    fill(g, '#46565f', 70, 60, 116, 50);
    for (const x of [70, 108, 146, 182]) fill(g, '#d9d4c8', x, 60, 5, 134);
    fill(g, '#d9d4c8', 70, 106, 116, 5);
    fill(g, '#a49d8f', 52, 200, 152, 10);
    fill(g, 'rgba(60,54,44,.25)', 60, 210, 136, 26);
  },
  french(g) {
    fill(g, '#6b4a34', 78, 40, 100, 206);
    for (const x of [84, 131]) for (let y = 48; y < 238; y += 10) fill(g, '#8a6244', x, y, 41, 7);
    fill(g, '#b0a894', 60, 236, 136, 14);
    for (let x = 62; x < 196; x += 9) fill(g, '#5d554a', x, 178, 3, 60);
    fill(g, '#5d554a', 60, 174, 136, 5);
  },
  arch(g) {
    g.fillStyle = '#a08a66';
    g.beginPath();
    g.arc(128, 112, 66, Math.PI, 0);
    g.lineTo(194, 256);
    g.lineTo(62, 256);
    g.fill();
    g.fillStyle = '#2b241e';
    g.beginPath();
    g.arc(128, 114, 52, Math.PI, 0);
    g.lineTo(180, 256);
    g.lineTo(76, 256);
    g.fill();
    for (const x of [100, 126, 152]) fill(g, '#8a7658', x, 66, 5, 190);
    fill(g, '#8a7658', 78, 130, 100, 6);
    fill(g, '#c9b48c', 118, 40, 20, 24);
  },
  door(g) {
    fill(g, '#5d6b70', 40, 14, 176, 242);
    for (const x of [50, 132]) {
      fill(g, '#7d8b8f', x, 24, 74, 224);
      fill(g, '#2f3b40', x + 12, 40, 50, 84);
    }
    fill(g, '#d6cfae', 120, 140, 6, 26);
  },
  shutter(g) {
    fill(g, '#9ba1a0', 14, 30, 228, 226);
    for (let y = 34; y < 256; y += 9) fill(g, '#7d8382', 14, y, 228, 3);
    fill(g, '#7a3528', 8, 8, 240, 26);
  },
  grille(g) {
    fill(g, '#2a2f30', 20, 40, 216, 180);
    for (let x = 22; x < 236; x += 14) fill(g, '#b7b9b2', x, 40, 4, 180);
    for (const y of [40, 100, 160, 216]) fill(g, '#b7b9b2', 20, y, 216, 5);
  },
  jaali(g) {
    fill(g, '#5d574c', 30, 30, 196, 196);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) disc(g, '#e9e3d4', 48 + i * 32, 48 + j * 32, 10);
  },
  glass(g) {
    const r = g.createLinearGradient(0, 0, 256, 256);
    r.addColorStop(0, '#8fb0bd');
    r.addColorStop(0.45, '#4d6f7e');
    r.addColorStop(1, '#6f909c');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    for (const x of [0, 124, 250]) fill(g, '#cfd6d8', x, 0, 6, 256);
    for (const y of [0, 250]) fill(g, '#cfd6d8', 0, y, 256, 6);
  },
};
function badge(g, ground, ink, draw) {
  fill(g, ground, 0, 0, 128, 128);
  g.strokeStyle = ink;
  g.lineWidth = 6;
  g.strokeRect(5, 5, 118, 118);
  g.fillStyle = ink;
  g.textAlign = 'center';
  draw(g);
}
const BADGES = {
  clock: (g) => {
    fill(g, '#2a2a28', 0, 0, 128, 128);
    disc(g, '#f6f4ea', 64, 64, 58);
    for (let i = 0; i < 12; i++) disc(g, INK, 64 + Math.sin(i * 0.5236) * 48, 64 - Math.cos(i * 0.5236) * 48, i % 3 ? 3 : 5);
    g.strokeStyle = INK;
    g.lineCap = 'round';
    for (const [a, l, w] of [
      [5.1, 28, 7],
      [1.05, 42, 5],
    ]) {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(64, 64);
      g.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l);
      g.stroke();
    }
  },
  wheel: (g) =>
    badge(g, '#1d5f9e', '#ffffff', () => {
      disc(g, '#ffffff', 58, 28, 10);
      fill(g, '#ffffff', 52, 40, 12, 36);
      fill(g, '#ffffff', 52, 66, 36, 9);
      g.lineWidth = 8;
      g.beginPath();
      g.arc(58, 84, 24, 0.2, 4.2);
      g.stroke();
    }),
  notice: (g) => {
    fill(g, '#e9e4d4', 0, 0, 128, 128);
    for (let y = 14; y < 116; y += 11) fill(g, '#4a4a48', 12, y, 60 + ((y * 7) % 44), 4);
  },
  map: (g) => {
    fill(g, '#f4f1e6', 0, 0, 128, 128);
    for (const [hex, x0, x1] of [
      ['#c8261c', 40, 92],
      ['#1d5f9e', 36, 20],
      ['#1f8f4a', 46, 60],
    ]) {
      g.strokeStyle = hex;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x0, 120);
      g.lineTo(x0, 70);
      g.lineTo(x1, 14);
      g.stroke();
    }
    fill(g, '#1d5f9e', 0, 0, 128, 12);
  },
  plain: (g) => fill(g, '#ffffff', 0, 0, 128, 128),
  tile: (g) => {
    fill(g, '#ffffff', 0, 0, 128, 128);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) fill(g, (i + j) % 2 ? '#eef0ee' : '#dfe3e2', i * 32 + 1, j * 32 + 1, 30, 30);
  },
};
/** wall paintings: the city's trains, dabbawalas and skyline in flat colours */
function mural(g, i) {
  const R = seeded(90 + i * 7);
  fill(g, ['#f6b23c', '#58b8c4', '#f07f6a', '#8ac46a'][i], 0, 0, 512, 256);
  disc(g, '#fff0b8', 400 - i * 80, 70, 40);
  for (let j = 0; j < 16; j++) fill(g, ['#7a3f78', '#2f6f8f', '#c4502f', '#3f7a4a'][(i + j) % 4], j * 34, 110 + R() * 60, 30, 150);
  if (i % 2) {
    for (let x = 30; x < 500; x += 74) {
      disc(g, '#5f3d28', x, 150, 15);
      fill(g, '#ffffff', x - 16, 164, 32, 60);
      fill(g, '#ffffff', x - 13, 130, 26, 8);
      fill(g, '#8d9496', x - 22, 112, 44, 18);
    }
  } else {
    fill(g, '#e9e4d8', 20, 150, 472, 80);
    fill(g, '#7a2f78', 20, 196, 472, 20);
    for (let x = 34; x < 480; x += 40) fill(g, '#2b3438', x, 162, 26, 26);
  }
  fill(g, '#2a2f38', 0, 232, 512, 24);
}
function paintShared(g) {
  const cell = (name, draw) => {
    const [x, y, w, h] = CELLS[name];
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    draw(g);
    g.restore();
  };
  const plaque = (name, text, low) =>
    cell(name, () =>
      badge(g, YELLOW, INK, () => {
        fit(g, text, 64, low ? 74 : 92, low ? 72 : 88, 100, 800);
        if (low) fit(g, low, 64, 110, 28, 104);
      }),
    );
  fill(g, '#ffffff', 0, 0, SHEET, SHEET);
  POSTERS.forEach((_, i) => cell(`ad${i}`, () => poster(g, i)));
  STALLS.forEach((name, i) => cell(name, () => stall(g, i)));
  for (const [name, w] of Object.entries(WORDS)) cell(name, () => words(g, w));
  cell('atvm', () => {
    fill(g, '#1f4d8a', 0, 0, 256, 128);
    fill(g, '#bfe0ee', 40, 22, 176, 62);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    fit(g, 'ATVM  तिकीट', 128, 116, 28, 230);
  });
  for (const name of OPENINGS) cell(name, () => HOLES[name](g));
  for (const n of NUMBERS) plaque(`n${n}`, n);
  for (const n of ['12', '15']) plaque(`car${n}`, n, 'CAR  डबे');
  for (let i = 1; i <= 16; i++) cell(`c${i}`, () => badge(g, '#1d3f78', '#ffffff', () => fit(g, `${i}`, 64, 92, 84, 100, 800)));
  for (const [name, draw] of Object.entries(BADGES)) cell(name, () => draw(g));
  MURALS.forEach((name, i) => cell(name, () => mural(g, i)));
}
/** the sheet of 2048 by 2048 shared by all stations */
export const sharedSheet = () => canvasTex(SHEET, SHEET, paintShared);

/** the boards of one station: the yellow one in three scripts, the round one, and long strips */
export const ownSheet = (s, sea) =>
  canvasTex(1024, 512, (g) => {
    g.textAlign = 'center';
    fill(g, YELLOW, 0, 0, 1024, 512);
    const name = s.n.toUpperCase();
    const [, , w, h] = OWN.board;
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = INK;
    fit(g, s.mr, w / 2, 100, 82, w - 60);
    fit(g, s.hi, w / 2, 178, 68, w - 60);
    fit(g, name, w / 2, 262, 78, w - 60, 800);
    if (sea) fit(g, `समुद्रसपाटीपासून उंची / MSL ${sea} M`, w / 2, 298, 24, w - 80);
    const [x, y, d] = OWN.diamond;
    fill(g, '#efe9d8', x, y, d, d);
    disc(g, '#b3261c', x + d / 2, y + d / 2, d / 2 - 14);
    disc(g, '#efe9d8', x + d / 2, y + d / 2, d / 2 - 54);
    fill(g, YELLOW, x + 6, y + d / 2 - 62, d - 12, 124);
    g.strokeRect(x + 6, y + d / 2 - 62, d - 12, 124);
    g.fillStyle = INK;
    fit(g, s.mr, x + d / 2, y + d / 2 - 14, 46, d - 40);
    fit(g, name, x + d / 2, y + d / 2 + 42, 46, d - 40, 800);
    const [sx, sy, sw, sh] = OWN.strip;
    g.lineWidth = 5;
    g.strokeRect(sx + 6, sy + 6, sw - 12, sh - 12);
    fit(g, s.mr, sx + sw * 0.18, sy + 66, 54, sw * 0.32);
    fit(g, s.hi, sx + sw * 0.5, sy + 66, 54, sw * 0.28);
    fit(g, name, sx + sw * 0.82, sy + 66, 54, sw * 0.32, 800);
    const [tx, ty, tw, th] = OWN.title;
    fill(g, '#8c2a20', tx, ty, tw, th);
    g.fillStyle = '#ffffff';
    fit(g, `${s.mr}  ${name}`, tx + tw / 2, ty + 66, 56, tw - 30, 800);
  });

/** one line of an indicator sheet: where the next train goes, when, how far away it is */
export function drawPanel(g, y, n) {
  fill(g, '#0b0b0b', 0, y, 512, LINE);
  g.textBaseline = 'middle';
  const put = (text, x, dy, align, hex, px = 62, max = 360) => {
    g.fillStyle = hex;
    g.textAlign = align;
    g.font = `700 ${px}px "Barlow Condensed"`;
    g.fillText(text, x, y + dy, max);
  };
  if (!n) return put('MIND THE GAP', 256, 74, 'center', '#ff9d1e', 48);
  put(n.text.toUpperCase().slice(0, 15), 14, 42, 'left', '#ff9d1e');
  put(n.time, 500, 42, 'right', '#ff9d1e');
  put(n.fast ? 'F' : 'S', 14, 106, 'left', n.fast ? '#ff3b26' : '#38e07a');
  put(`${n.cars} CAR`, 70, 106, 'left', '#ff9d1e');
  put(n.min < 1 ? 'ARRIVING' : `${n.min} MIN`, 500, 106, 'right', '#ff9d1e');
}
