// Paints the sheet of one station: its names in Marathi, Hindi and English, ways out, line maps, wall pictures, advertisements and marks.
import * as THREE from 'three';
import { disc, fill, fit, inkOn, line, marathi, poly, ring, within } from './brush.js';
import { ADVERTS, CELLS, ICONS, SHEET } from './cells.js';
import { icon } from './icons.js';
import { mural, shade } from './murals.js';

const DARK = '#1d2529';
const WHITE = '#f7f8f6';
const bare = (name) => name.replace(/\s*Line.*$/, '');
const MR_COLOUR = {
  Blue: 'निळी',
  Yellow: 'पिवळी',
  Aqua: 'अ‍ॅक्वा',
  Green: 'हिरवी',
  Orange: 'नारंगी',
  Pink: 'गुलाबी',
  Red: 'लाल',
  Gold: 'सोनेरी',
  Purple: 'जांभळी',
  Magenta: 'किरमिजी',
};

/** the mark of the metro: a white M made of two tracks in a rounded square */
export function mark(g, x, y, s, hex) {
  g.fillStyle = hex;
  g.beginPath();
  g.roundRect(x, y, s, s, s * 0.2);
  g.fill();
  const p = (u, v) => [x + u * s, y + v * s];
  line(g, '#ffffff', s * 0.13, [p(0.2, 0.78), p(0.2, 0.26), p(0.5, 0.62), p(0.8, 0.26), p(0.8, 0.78)]);
}
/** disc with the label of a line */
function badge(g, x, y, r, stop, hex) {
  disc(g, hex, x, y, r);
  g.fillStyle = inkOn(hex);
  fit(g, stop.l, x, y + r * 0.08, r * 1.35, r * 1.5, 700, 'center');
}
function nameBoard(g, w, h, { stop, colour }) {
  fill(g, WHITE, 0, 0, w, h);
  fill(g, colour, 0, 0, 150, h);
  mark(g, 27, 30, 96, shade(colour, -0.3));
  g.fillStyle = inkOn(colour);
  fit(g, `Line ${stop.l}`, 75, 160, 34, 130, 700, 'center');
  fit(g, `मार्गिका ${marathi(stop.l)}`, 75, 202, 28, 134, 700, 'center');
  g.fillStyle = '#12181b';
  fit(g, stop.mr, 182, 82, 108, w - 214, 800);
  fill(g, colour, 182, 142, w - 214, 5);
  g.fillStyle = '#2b3337';
  fit(g, stop.hi, 182, 172, 46, w - 214, 600);
  fit(g, stop.en, 182, 222, 54, w - 214, 700);
}
function facadeBoard(g, w, h, { stop, colour }) {
  fill(g, DARK, 0, 0, w, h);
  fill(g, colour, 0, h - 10, w, 10);
  mark(g, 22, 24, 104, colour);
  g.fillStyle = '#ffffff';
  fit(g, stop.mr, 152, 54, 78, w - 176, 800);
  fit(g, stop.en, 152, 118, 50, w - 176, 600);
}
function stripBoard(g, w, h, { stop, colour }) {
  fill(g, colour, 0, 0, w, h);
  g.fillStyle = inkOn(colour);
  const x = 28 + fit(g, stop.mr, 28, 52, 62, w * 0.5, 800);
  fit(g, stop.en, x + 36, 50, 56, w - x - 60, 600);
}
/** the stops still to come, this one first, with a line through them */
function lineMap(g, w, h, { stop, line: l, colour, links }, dir) {
  fill(g, WHITE, 0, 0, w, h);
  const all = dir > 0 ? l.stops.slice(stop.i) : l.stops.slice(0, stop.i + 1).reverse();
  const end = all.at(-1);
  const shown = all.length > 9 ? [...all.slice(0, 8), end] : all;
  const step = (w - 130) / Math.max(1, 8);
  const x = (i) => 66 + i * step;
  if (shown.length > 1) line(g, colour, 13, [[x(0), 62], [x(shown.length - 1), 62]]); // prettier-ignore
  if (all.length > 9) for (let i = 0; i < 3; i++) disc(g, WHITE, x(7) + step * (0.35 + i * 0.15), 62, 4);
  shown.forEach((s, i) => {
    const here = !i;
    disc(g, here ? '#d6322f' : '#1b2326', x(i), 62, here ? 17 : 12);
    disc(g, WHITE, x(i), 62, here ? 8 : 7);
    g.fillStyle = here ? '#b3201d' : '#1b2326';
    const up = i % 2 === 0;
    fit(g, s.mr, x(i), up ? 14 : 92, 24, step * 1.75, 700, 'center');
    fit(g, s.en, x(i), up ? 36 : 114, 20, step * 1.75, 600, 'center');
  });
  if (links.length) links.slice(0, 2).forEach((q, i) => disc(g, q.line.colour, x(0) - 34, 50 + i * 22, 9));
}
function doorBoard(g, w, h, { colour, ends }, dir) {
  const end = ends[dir > 0 ? 1 : 0];
  fill(g, DARK, 0, 0, w, h);
  disc(g, colour, 58, h / 2, 40);
  g.fillStyle = inkOn(colour);
  fit(g, marathi(dir > 0 ? 1 : 2), 58, h / 2 + 4, 58, 60, 800, 'center');
  g.fillStyle = '#ffffff';
  fit(g, end ? end.mr : 'गाडी येथे संपते', 118, 42, 50, w - 134, 700);
  fit(g, end ? end.en : 'Train terminates here', 118, 94, 38, w - 134, 600);
}
/** board with pictograms at one end and two lines of words */
function wayBoard(g, w, h, { ground, ink, icons, big, small, stripe }) {
  fill(g, ground, 0, 0, w, h);
  if (stripe) fill(g, stripe, 0, h - 9, w, 9);
  icons.forEach((n, i) => {
    g.save();
    g.translate(16 + i * 98, 12);
    g.scale(88 / 128, 88 / 128);
    icon(g, n, ink, ground);
    g.restore();
  });
  const x = 26 + icons.length * 98;
  g.fillStyle = ink;
  const used = fit(g, big, x, h / 2, 62, (w - x) * 0.5, 800);
  fit(g, small, x + used + 34, h / 2, 54, w - x - used - 50, 600);
}
const platformBoard = (g, w, h, p, dir) => {
  const end = p.ends[dir > 0 ? 1 : 0];
  const n = dir > 0 ? 1 : 2;
  wayBoard(g, w, h, {
    ground: DARK,
    ink: '#ffffff',
    icons: ['way'],
    stripe: p.colour,
    big: end ? `फलाट ${marathi(n)}  ${end.mr}` : `फलाट ${marathi(n)}`,
    small: `Platform ${n}  ${end ? end.en : 'Terminates'}`,
  });
};
/** "Interchange: Line 3 Aqua" in the colours of the other lines */
function changeBoard(g, w, h, { links, line: l, stop, colour }) {
  if (!links.length) {
    fill(g, colour, 0, 0, w, h);
    mark(g, 14, 14, 90, shade(colour, -0.35));
    g.fillStyle = inkOn(colour);
    fit(g, `मुंबई मेट्रो   Mumbai Metro   Line ${stop.l} ${bare(l.name)}`, 130, h / 2, 58, w - 150, 700);
    return;
  }
  const each = (w - 330) / links.slice(0, 2).length;
  fill(g, DARK, 0, 0, w, h);
  g.fillStyle = '#ffffff';
  fit(g, 'येथे बदला', 24, 38, 50, 290, 800);
  fit(g, 'Interchange', 24, 88, 42, 290, 600);
  links.slice(0, 2).forEach((q, i) => {
    const x = 330 + i * each;
    fill(g, q.line.colour, x, 0, each, h);
    badge(g, x + 58, h / 2, 42, q.stop, inkOn(q.line.colour) === '#ffffff' ? shade(q.line.colour, -0.45) : '#ffffff');
    g.fillStyle = inkOn(q.line.colour);
    const name = bare(q.line.name);
    fit(g, `मार्गिका ${marathi(q.stop.l)}  ${MR_COLOUR[name] || ''}`, x + 116, 36, 44, each - 130, 700);
    fit(g, `Line ${q.stop.l} ${name}`, x + 116, 84, 44, each - 130, 700);
  });
}
function totem(g, w, h, { stop, colour, links }) {
  fill(g, colour, 0, 0, w, h);
  mark(g, 48, 34, 160, shade(colour, -0.35));
  g.fillStyle = inkOn(colour);
  fit(g, 'मेट्रो', w / 2, 236, 64, w - 30, 800, 'center');
  fit(g, 'METRO', w / 2, 290, 54, w - 40, 700, 'center');
  fill(g, WHITE, 0, 330, w, h);
  g.fillStyle = '#12181b';
  fit(g, stop.mr, w / 2, 372, 46, w - 24, 800, 'center');
  fit(g, stop.en, w / 2, 418, 36, w - 24, 600, 'center');
  [{ stop, line: { colour } }, ...links].slice(0, 4).forEach((q, i, a) => badge(g, w / 2 + (i - (a.length - 1) / 2) * 58, 468, 24, q.stop, q.line.colour));
}
function titleBoard(g, w, h, { stop, colour }) {
  fill(g, colour, 0, 0, w, h);
  mark(g, 14, 16, 96, shade(colour, -0.35));
  g.fillStyle = inkOn(colour);
  fit(g, stop.mr, 128, 44, 54, w - 144, 800);
  fit(g, stop.en, 128, 96, 40, w - 144, 600);
}
/** the course of the line as it lies on the ground, in a frame */
function planBoard(g, w, h, { stop, line: l, colour, links }) {
  fill(g, '#eef1ee', 0, 0, w, h);
  fill(g, colour, 0, 0, w, 52);
  g.fillStyle = inkOn(colour);
  fit(g, 'मेट्रो नकाशा   Metro map', 18, 28, 36, w - 36, 700);
  const lines = [...links.map((q) => q.line), l];
  const [x0, x1, y0, y1] = [Math.min(...l.x), Math.max(...l.x), Math.min(...l.y), Math.max(...l.y)];
  const k = Math.min((w - 190) / (x1 - x0 || 1), (h - 110) / (y1 - y0 || 1));
  const at = (x, y) => [w / 2 + (x - (x0 + x1) / 2) * k, 56 + (h - 56) / 2 - (y - (y0 + y1) / 2) * k];
  poly(g, '#cfe3ea', [[0, 52], [w * 0.16, 52], [w * 0.1, h * 0.5], [w * 0.2, h], [0, h]]); // prettier-ignore
  for (const q of lines) {
    const pts = [];
    for (let i = 0; i < q.n; i += 12) pts.push(at(q.x[i], q.y[i]));
    line(g, q.colour, q === l ? 9 : 5, pts);
  }
  for (const s of l.stops) {
    const p = l.at(s.s, 1, 0);
    disc(g, WHITE, ...at(p.x, p.y), s.i === stop.i ? 9 : 4);
    if (s.i === stop.i) ring(g, '#d6322f', 5, ...at(p.x, p.y), 12);
  }
  g.fillStyle = '#1b2326';
  for (const s of [l.stops[0], l.stops.at(-1)]) {
    const p = l.at(s.s, 1, 0);
    const [x, y] = at(p.x, p.y);
    fit(g, s.en, Math.max(80, Math.min(w - 80, x)), y + (y > h / 2 ? 18 : -18), 22, 200, 700, 'center');
  }
  g.strokeStyle = '#3b4449';
  g.lineWidth = 8;
  g.strokeRect(4, 4, w - 8, h - 8);
}
// Made-up brands: ground, second colour, lettering, big line, small line, shape
const POSTERS = [
  ['#103f52', '#f2b632', '#ffffff', 'KONKAN BANK', 'घर कर्ज आता सोपे', 'sun'],
  ['#f4e7d3', '#b9442c', '#4a1d12', 'SAGAR CHAI', 'सकाळची पहिली घोट', 'cup'],
  ['#e84f33', '#ffd9a0', '#ffffff', 'VADA PAV JUNCTION', 'गरमागरम फक्त ₹२५', 'bun'],
  ['#e9eef1', '#2a7fa8', '#143647', 'AARAM MATTRESS', 'शांत झोप, नवी सकाळ', 'bed'],
  ['#1f1b2e', '#ff7ab0', '#ffffff', 'PAITHANI HOUSE', 'दादर  ठाणे  पुणे', 'cloth'],
  ['#0f6b4d', '#d6f0b8', '#ffffff', 'HARIT SOLAR', 'छतावर सूर्य, बिल शून्य', 'sun'],
  ['#f6cf3f', '#26211a', '#26211a', 'TEJ MOBILES', 'EMI ₹९९९ पासून', 'phone'],
  ['#5a2338', '#f0c6a0', '#ffffff', 'MARATHI MANCH', 'नवे नाटक  या शनिवारी', 'mask'],
];
const SHAPES = {
  sun: (g, c, h) => (disc(g, c, 96, h, 92), Array.from({ length: 9 }, (_, i) => line(g, c, 9, [[96 + Math.cos(i * 0.39 + 3.2) * 108, h + Math.sin(i * 0.39 + 3.2) * 108], [96 + Math.cos(i * 0.39 + 3.2) * 138, h + Math.sin(i * 0.39 + 3.2) * 138]]))), // prettier-ignore
  cup: (g, c) => (poly(g, c, [[40, 96], [144, 96], [128, 206], [56, 206]]), ring(g, c, 12, 146, 140, 24), [64, 92, 120].forEach((x) => line(g, c, 6, [[x, 76], [x + 8, 58], [x, 40]]))), // prettier-ignore
  bun: (g, c) => (disc(g, c, 98, 140, 72), fill(g, '#7c3a18', 24, 138, 148, 24), fill(g, '#5a9b3c', 28, 130, 140, 10)),
  bed: (g, c) => (fill(g, c, 24, 142, 156, 42), fill(g, '#ffffff', 36, 116, 52, 28), fill(g, c, 24, 86, 10, 124), fill(g, c, 172, 128, 10, 82)),
  cloth: (g, c) => Array.from({ length: 7 }, (_, i) => fill(g, i % 2 ? c : '#e2ab2f', 30 + i * 21, 34, 21, 190)),
  phone: (g, c) => (fill(g, c, 56, 34, 92, 186), fill(g, '#dfeaf0', 64, 50, 76, 146), disc(g, '#dfeaf0', 102, 208, 6)),
  mask: (g, c) => (disc(g, c, 98, 124, 72), disc(g, '#5a2338', 74, 108, 10), disc(g, '#5a2338', 124, 108, 10), ring(g, '#5a2338', 8, 98, 124, 34, 0.35, 2.8)),
};
function poster(g, w, h, i) {
  const [ground, second, ink, big, small, shape] = POSTERS[i % POSTERS.length];
  fill(g, ground, 0, 0, w, h);
  SHAPES[shape](g, second, h);
  g.fillStyle = ink;
  fit(g, big, 208, 104, 66, w - 226, 700);
  fit(g, small, 208, 166, 40, w - 226, 600);
  fill(g, second, 208, 206, 90, 7);
}
function notice(g, w, h, { colour, stop }) {
  fill(g, WHITE, 0, 0, w, h);
  fill(g, colour, 0, 0, w, 54);
  g.fillStyle = inkOn(colour);
  fit(g, 'प्रवासी सूचना   Passenger information', 18, 29, 34, w - 36, 700);
  g.fillStyle = '#2a3236';
  fit(g, `पहिली गाडी ०५:५०   शेवटची गाडी २३:१०`, 20, 86, 30, w - 40, 600);
  fit(g, `First train 05:50   Last train 23:10   ${stop.en}`, 20, 122, 28, w - 40, 500);
  for (let i = 0; i < 6; i++) fill(g, i % 2 ? '#dfe4e4' : '#ccd4d5', 20, 146 + i * 17, w - 40, 14);
}
/**
 * Paints the sheet in small steps.
 * @param {object} p plan of the station, @param {number} scale 1, or 0.5 for slow machines
 * @returns {Generator<void, THREE.CanvasTexture>}
 */
export function* paintSheet(p, scale = 1) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = SHEET.map((v) => v * scale);
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  const { stop, line: l } = p;
  const ends = [stop.i ? l.stops[0] : null, stop.i < l.stops.length - 1 ? l.stops.at(-1) : null];
  const info = { stop, line: l, colour: p.colour, links: p.links, ends };
  const jobs = {
    name: nameBoard,
    facade: facadeBoard,
    strip: stripBoard,
    mapUp: (...a) => lineMap(...a, 1),
    mapDown: (...a) => lineMap(...a, -1),
    doorUp: (...a) => doorBoard(...a, 1),
    doorDown: (...a) => doorBoard(...a, -1),
    exit: (c, w, h) => wayBoard(c, w, h, { ground: '#f3c21b', ink: '#14181b', icons: ['stairs', 'escalator', 'lift'], big: 'बाहेर  बाहर', small: 'Way out' }),
    towards: (c, w, h) => wayBoard(c, w, h, { ground: DARK, ink: '#ffffff', icons: ['way'], stripe: p.colour, big: 'गाड्यांकडे', small: 'To trains' }),
    change: changeBoard,
    platUp: (...a) => platformBoard(...a, 1),
    platDown: (...a) => platformBoard(...a, -1),
    totem,
    title: titleBoard,
    plan: planBoard,
    notice,
    bands: (c, w, h) => fill(c, p.colour, 0, 0, w, h),
    gate: gateFront,
  };
  for (const [cell, f] of Object.entries(jobs)) {
    within(g, CELLS[cell], (c, w, h) => f(c, w, h, info));
    yield;
  }
  if (p.theme)
    for (const n of [0, 1]) {
      within(g, CELLS[`mural${n}`], (c, w, h) => mural(c, w, h, p.theme, n));
      yield;
    }
  for (let i = 0; i < ADVERTS; i++) {
    within(g, CELLS[`ad${i}`], (c, w, h) => poster(c, w, h, i));
    if (i % 2) yield;
  }
  for (const n of ICONS) within(g, CELLS[`icon-${n}`], (c) => icon(c, n));
  yield;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
/** the lit front of a ticket gate */
function gateFront(g, w, h) {
  fill(g, '#20272b', 0, 0, w, h);
  for (let i = 0; i < 5; i++) {
    fill(g, i % 4 ? '#19c46b' : '#e23b32', i * 128 + 24, 24, 80, 80);
    if (i % 4) line(g, '#ffffff', 11, [[i * 128 + 64, 88], [i * 128 + 64, 42], [i * 128 + 44, 62], [i * 128 + 64, 42], [i * 128 + 84, 62]]); // prettier-ignore
    else line(g, '#ffffff', 11, [[i * 128 + 44, 44], [i * 128 + 84, 84], [i * 128 + 64, 64], [i * 128 + 84, 44], [i * 128 + 44, 84]]); // prettier-ignore
  }
}
