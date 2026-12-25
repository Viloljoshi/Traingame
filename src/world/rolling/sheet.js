// One sheet with everything that is lettered or stencilled on the trains, drawn once: numbers, railway names, coach signs, posters,
// and the wire mesh of the windows. White lettering takes its colour from the vertices.
import * as THREE from 'three';

const W = 2048;
const H = 2048;
const LATIN = '"Barlow Condensed","Helvetica Neue",Arial,sans-serif';
const PLAIN = '"Helvetica Neue",Arial,sans-serif';
const SLAB = 'Rockwell,"Roboto Slab",Georgia,serif';
const DEV = '"Mukta","Kohinoor Devanagari",sans-serif';
const ROUND = 'Futura,"Century Gothic","Avenir Next","Barlow Condensed",Arial,sans-serif'; // the sign painters' figures on the fronts
const GAP = 8; // clear pixels round every sign, so that small mipmaps do not mix neighbours

/** the bent-line emblem painted between the windscreens */
function emblem(g, w, h) {
  g.fillStyle = '#fff';
  g.fillRect(w * 0.1, 0, w * 0.86, h * 0.17);
  g.fillRect(w * 0.02, h * 0.83, w * 0.86, h * 0.17);
  g.fillRect(w * 0.14, h * 0.46, w * 0.72, h * 0.08);
  g.beginPath();
  g.moveTo(w * 0.26, h * 0.22);
  g.lineTo(w * 0.36, h * 0.22);
  g.lineTo(w * 0.74, h * 0.78);
  g.lineTo(w * 0.62, h * 0.78);
  g.fill();
}
const disc = (g, x, y, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
function plate(g, w, h) {
  g.fillStyle = '#eceae4';
  g.fillRect(0, 0, w, h);
  for (const [x, y] of [
    [0.05, 0.05],
    [0.95, 0.05],
    [0.05, 0.95],
    [0.95, 0.95],
  ])
    disc(g, x * w, y * h, 2.5, '#6b6862');
}
function dotsPlate(g, w, h) {
  plate(g, w, h);
  for (const x of [0.25, 0.75]) for (const y of [0.24, 0.76]) disc(g, x * w, y * h, w * 0.13, '#c8201d');
}
function crossPlate(g, w, h) {
  plate(g, w, h);
  g.strokeStyle = '#c4231f';
  g.lineWidth = w * 0.13;
  g.beginPath();
  g.moveTo(w * 0.12, h * 0.1);
  g.lineTo(w * 0.9, h * 0.9);
  g.moveTo(w * 0.88, h * 0.12);
  g.lineTo(w * 0.1, h * 0.9);
  g.stroke();
}
/** the wheelchair sign */
function chair(g, x, y, s, c) {
  g.strokeStyle = c;
  g.lineWidth = s * 0.09;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x + s * 0.42, y + s * 0.66, s * 0.26, -1.2, 3.6);
  g.moveTo(x + s * 0.36, y + s * 0.24);
  g.lineTo(x + s * 0.4, y + s * 0.56);
  g.lineTo(x + s * 0.68, y + s * 0.56);
  g.lineTo(x + s * 0.82, y + s * 0.86);
  g.moveTo(x + s * 0.38, y + s * 0.4);
  g.lineTo(x + s * 0.62, y + s * 0.4);
  g.stroke();
  disc(g, x + s * 0.34, y + s * 0.12, s * 0.085, c);
}
function woman(g, x, y, s, c) {
  disc(g, x + s * 0.5, y + s * 0.14, s * 0.12, c);
  g.beginPath();
  g.moveTo(x + s * 0.4, y + s * 0.3);
  g.lineTo(x + s * 0.6, y + s * 0.3);
  g.lineTo(x + s * 0.8, y + s * 0.72);
  g.lineTo(x + s * 0.2, y + s * 0.72);
  g.fill();
  g.fillRect(x + s * 0.4, y + s * 0.72, s * 0.07, s * 0.26);
  g.fillRect(x + s * 0.53, y + s * 0.72, s * 0.07, s * 0.26);
}
const write = (g, t, x, y, px, c, f = LATIN, wt = 700, al = 'center', room = 1e4) => {
  g.fillStyle = c;
  g.font = `${wt} ${px}px ${f}`;
  g.textAlign = al;
  g.fillText(t, x, y, room);
};
const board = (bg, draw, edge) => (g, w, h) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = 5;
    g.strokeRect(5, 5, w - 10, h - 10);
  }
  draw(g, w, h);
};
/** diamond wire mesh in a flat iron frame with a middle rail, as over the windows of the open-door rakes */
function mesh(g, w, h) {
  g.strokeStyle = 'rgba(176,174,166,.95)';
  g.lineWidth = 2.1;
  g.beginPath();
  for (let k = -h; k < w + h; k += 15.5) {
    g.moveTo(k, 0);
    g.lineTo(k + h * 0.62, h);
    g.moveTo(k + h * 0.62, 0);
    g.lineTo(k, h);
  }
  g.stroke();
}
/** pressed louvres of a drop shutter */
function louvre(g, w, h) {
  const n = 22;
  for (let i = 0; i < n; i++) {
    const y = (i * h) / n;
    const q = g.createLinearGradient(0, y, 0, y + h / n);
    q.addColorStop(0, '#5c5c5c');
    q.addColorStop(0.35, '#f4f4f4');
    q.addColorStop(0.8, '#b9b9b9');
    q.addColorStop(1, '#3c3c3c');
    g.fillStyle = q;
    g.fillRect(0, y, w, h / n);
  }
}
/** dirty water run down from an edge: [across, down] both 0 to 1, darkest at the top */
function drips(g, w, h) {
  let n = 0;
  const roll = () => {
    const s = Math.sin(++n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const film = g.createLinearGradient(0, 0, 0, h);
  film.addColorStop(0, 'rgba(255,255,255,.5)');
  film.addColorStop(0.25, 'rgba(255,255,255,.12)');
  film.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = film;
  g.fillRect(w * 0.02, 0, w * 0.96, h);
  for (let i = 0; i < 46; i++) {
    const bunch = [0.08, 0.31, 0.5, 0.62, 0.9][i % 5] + (roll() - 0.5) * (i % 3 ? 0.13 : 0.7);
    const [x, long, wide] = [w * Math.min(0.97, Math.max(0.03, bunch)), h * (0.12 + 0.88 * roll() ** 2.4), 1 + 6 * roll() ** 3];
    const q = g.createLinearGradient(0, 0, 0, long);
    q.addColorStop(0, `rgba(255,255,255,${0.16 + 0.5 * roll()})`);
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(x - wide, 0);
    g.lineTo(x + wide, 0);
    g.lineTo(x + wide * 0.3 + 2 * roll(), long);
    g.lineTo(x - wide * 0.3, long);
    g.fill();
  }
}
/** the grime that gathers round a rubber window frame, clear in the middle */
function soot(g, w, h) {
  g.strokeStyle = 'rgba(255,255,255,.1)';
  for (let k = 0; k < 16; k++) {
    g.lineWidth = 4 + k * 2;
    const o = 18;
    g.beginPath();
    g.roundRect(o, o, w - 2 * o, h - 2 * o, 16);
    g.stroke();
  }
}
const stripes = (a, b) => (g, w, h) => {
  g.fillStyle = a;
  g.fillRect(0, 0, w, h);
  g.fillStyle = b;
  for (let k = -2; k < 14; k += 2) {
    const y = (k * w) / 1.2;
    g.beginPath();
    g.moveTo(0, y + w);
    g.lineTo(w, y);
    g.lineTo(w, y + w / 1.2);
    g.lineTo(0, y + w + w / 1.2);
    g.fill();
  }
};
const poster = (bg, head, body, foot, ink, band) => (g, w, h) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = band;
  g.fillRect(0, 0, w, h * 0.13);
  g.fillRect(0, h * 0.84, w, h * 0.16);
  write(g, head, w / 2, h * 0.38, h * 0.21, ink, DEV, 700, 'center', w * 0.9);
  write(g, body, w / 2, h * 0.6, h * 0.17, ink, LATIN, 700, 'center', w * 0.9);
  write(g, foot, w / 2, h * 0.775, h * 0.12, ink, LATIN, 600, 'center', w * 0.9);
};

/** signs with a size of their own: [name, width, height, draw] */
const SIGNS = [
  [
    'digits',
    960,
    132,
    (g) =>
      '0123456789'.split('').forEach((d, i) => {
        g.save();
        g.translate(i * 96 + 48, 118);
        g.scale(1.28, 1);
        write(g, d, 0, 0, 158, '#fff', LATIN, 600);
        g.restore();
      }),
  ],
  [
    'figures',
    960,
    132,
    (g) => {
      g.strokeStyle = '#fff';
      g.lineWidth = 9;
      g.lineJoin = 'round';
      '0123456789'.split('').forEach((d, i) => {
        write(g, d, i * 96 + 48, 122, 146, '#fff', ROUND, 500, 'center', 84);
        g.strokeText(d, i * 96 + 48, 122, 84);
      });
    },
  ],
  ['emblem', 220, 170, emblem],
  ['drips', 560, 150, drips],
  ['soot', 252, 204, soot],
  ['dots', 220, 220, dotsPlate],
  ['cross', 220, 220, crossPlate],
  ['mesh', 300, 520, mesh],
  ['louvre', 128, 256, louvre],
  [
    'two',
    96,
    150,
    board(
      '#f1efe8',
      (g, w, h) =>
        [0.36, 0.64].forEach((x) => {
          g.fillStyle = '#26262a';
          g.fillRect(w * x - 7, h * 0.2, 14, h * 0.6);
        }),
      '#26262a',
    ),
  ],
  ['firstStripes', 72, 512, stripes('#c3221d', '#ecc52c')],
  ['ladiesStripes', 72, 512, stripes('#1a7a43', '#ecebe2')],
  ['chair', 170, 170, board('#1c4f9c', (g, w) => chair(g, w * 0.14, w * 0.1, w * 0.76, '#f2f2ee'))],
  [
    'ladies',
    460,
    170,
    board(
      '#f2f0e8',
      (g, w, h) => {
        woman(g, 12, 14, 142, '#0f6b3c');
        write(g, 'महिला', 160, h * 0.52, 74, '#0f6b3c', DEV, 700, 'left');
        write(g, 'LADIES', 160, h * 0.9, 58, '#0f6b3c', LATIN, 700, 'left');
      },
      '#0f6b3c',
    ),
  ],
  [
    'first',
    460,
    130,
    board(
      '#c3221d',
      (g, w, h) => {
        write(g, 'प्रथम श्रेणी', w / 2, h * 0.5, 58, '#f6d43a', DEV);
        write(g, 'FIRST CLASS', w / 2, h * 0.9, 48, '#f6d43a');
      },
      '#f6d43a',
    ),
  ],
  [
    'disabled',
    460,
    130,
    board('#1c4f9c', (g, w, h) => {
      chair(g, 10, 12, 106, '#f2f2ee');
      write(g, 'दिव्यांगजन', 128, h * 0.5, 54, '#f2f2ee', DEV, 700, 'left');
      write(g, 'DISABLED / CANCER', 128, h * 0.88, 42, '#f2f2ee', LATIN, 600, 'left', 320);
    }),
  ],
  [
    'luggage',
    460,
    130,
    board(
      '#eeeae0',
      (g, w, h) => {
        write(g, 'सामान', w * 0.27, h * 0.68, 64, '#2a2a2c', DEV);
        write(g, 'LUGGAGE', w * 0.7, h * 0.66, 56, '#2a2a2c');
      },
      '#2a2a2c',
    ),
  ],
  [
    'motorman',
    200,
    150,
    board(
      '#eceae2',
      (g, w, h) => {
        write(g, 'मोटरमन', w / 2, h * 0.46, 48, '#2b2b2e', DEV);
        write(g, 'MOTORMAN', w / 2, h * 0.82, 40, '#2b2b2e', LATIN, 600);
      },
      '#2b2b2e',
    ),
  ],
  [
    'danger',
    150,
    170,
    board(
      '#e9c41f',
      (g, w, h) => {
        g.fillStyle = '#b81d18';
        g.beginPath();
        g.moveTo(w * 0.62, h * 0.08);
        g.lineTo(w * 0.3, h * 0.42);
        g.lineTo(w * 0.52, h * 0.42);
        g.lineTo(w * 0.36, h * 0.7);
        g.lineTo(w * 0.72, h * 0.34);
        g.lineTo(w * 0.5, h * 0.34);
        g.fill();
        write(g, '25000 V', w / 2, h * 0.92, 34, '#b81d18');
      },
      '#b81d18',
    ),
  ],
  [
    'reserved',
    430,
    150,
    (g, w, h) => {
      g.strokeStyle = '#fff';
      g.lineWidth = 5;
      g.strokeRect(4, 4, w - 8, h - 8);
      chair(g, 10, 14, 118, '#fff');
      g.fillStyle = '#fff';
      g.fillRect(136, 8, 4, h - 16);
      write(g, 'विकलांग डिब्बा', 150, h * 0.46, 50, '#fff', DEV, 700, 'left', 265);
      write(g, '4-7 TH COACH', 150, h * 0.86, 50, '#fff', LATIN, 700, 'left', 265);
    },
  ],
  [
    'twelve',
    430,
    150,
    (g, w, h) => {
      write(g, '12', 72, h * 0.82, 142, '#fff');
      write(g, 'डब्यांची गाडी', 150, h * 0.4, 48, '#fff', DEV, 700, 'left', 265);
      write(g, 'CAR TRAIN', 150, h * 0.86, 58, '#fff', LATIN, 700, 'left', 265);
    },
  ],
  [
    'plateData',
    300,
    150,
    (g) => ['TARE  38.6 t', 'POH  MTN  03-26', 'RETURN  09-27', 'CODE  EMU/B'].forEach((t, i) => write(g, t, 4, 32 + i * 36, 32, '#fff', LATIN, 600, 'left')),
  ],
  ['posterA', 400, 236, poster('#f0e7d2', 'गणेश क्लासेस', 'MATHS  SCIENCE  XI  XII', 'DADAR  THANE  KALYAN', '#1d2f63', '#c8342a')],
  ['posterB', 400, 236, poster('#f3c61d', 'साई मसाले', 'SAI MASALE', 'घरची चव', '#8f1d16', '#8f1d16')],
  ['posterC', 400, 236, poster('#dfeaf2', 'सह्याद्री टूर्स', 'KASHMIR  KERALA  KONKAN', 'BOOK NOW', '#0d5a4b', '#0d5a4b')],
];
/** plain lettering, white: [name, text, pixels high, font, weight] */
const WORDS = [
  ['CR', 'CR', 190, SLAB, 700],
  ['WR', 'WR', 190, LATIN, 600],
  ['nameCR', 'मध्य रेल  CENTRAL RAILWAY', 72, DEV, 700],
  ['nameWR', 'पश्चिम रेलवे  WESTERN RAILWAY', 72, DEV, 700],
  ['nameIR', 'भारतीय रेल  INDIAN RAILWAYS', 72, DEV, 700],
  ['shedKurla', 'कुर्ला कारशेड', 84, DEV, 700],
  ['shedKalwa', 'कळवा कारशेड', 84, DEV, 700],
  ['shedSanpadaA', 'सानपाडा', 84, DEV, 700],
  ['shedSanpadaB', 'कारशेड', 84, DEV, 700],
  ['shedBct', 'मुंबई सेंट्रल कारशेड', 84, DEV, 700],
  ['shedVirar', 'विरार कारशेड', 84, DEV, 700],
  ['ICF', 'ICF', 190, PLAIN, 700],
  ['MEDHA', 'MEDHA', 130, PLAIN, 700],
  ['letterA', 'A', 118, LATIN, 600],
  ['letterB', 'B', 118, LATIN, 600],
  ['letterC', 'C', 118, LATIN, 600],
  ['letterD', 'D', 118, LATIN, 600],
  ['letterE', 'E', 118, LATIN, 600],
  ['wap', 'WAP-7', 120, LATIN, 700],
  ['vande', 'वंदे भारत  VANDE BHARAT', 84, DEV, 700],
  ['LHB', 'शयनयान  SLEEPER', 72, DEV, 700],
  ['AC3', 'वातानुकूलित  3 TIER AC', 72, DEV, 700],
];

/** places signs in rows, tallest first */
function shelves(items) {
  const [out, row] = [new Map(), { x: GAP, y: GAP, h: 0 }];
  for (const it of [...items].sort((a, b) => b.h - a.h)) {
    if (row.x + it.w + GAP > W) Object.assign(row, { x: GAP, y: row.y + row.h + GAP * 2, h: 0 });
    out.set(it.name, { ...it, x: row.x, y: row.y });
    row.x += it.w + GAP * 2;
    row.h = Math.max(row.h, it.h);
  }
  if (row.y + row.h > H) throw new Error(`the sheet of markings is too small: ${row.y + row.h}`);
  return out;
}
let made = null;
/** @returns {{texture: THREE.Texture, digit: number, uv: (name: string) => {u0: number, u1: number, v0: number, v1: number, aspect: number}}} */
export function signSheet() {
  if (made) return made;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const words = WORDS.map(([name, text, px, font, weight]) => {
    g.font = `${weight} ${px}px ${font}`;
    const w = Math.ceil(g.measureText(text).width) + 6;
    const deva = font === DEV;
    const h = Math.ceil(px * (deva ? 1.45 : 0.82));
    return { name, w, h, draw: (c) => write(c, text, 3, h - px * (deva ? 0.42 : 0.05), px, '#fff', font, weight, 'left') };
  });
  const placed = shelves([...SIGNS.map(([name, w, h, draw]) => ({ name, w, h, draw })), ...words]);
  for (const s of placed.values()) {
    g.save();
    g.translate(s.x, s.y);
    g.beginPath();
    g.rect(0, 0, s.w, s.h);
    g.clip();
    s.draw(g, s.w, s.h);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const uv = (name) => {
    const s = placed.get(name);
    return { u0: s.x / W, u1: (s.x + s.w) / W, v0: 1 - (s.y + s.h) / H, v1: 1 - s.y / H, aspect: s.w / s.h };
  };
  made = { texture, digit: 96 / W, uv, canvas };
  return made;
}
