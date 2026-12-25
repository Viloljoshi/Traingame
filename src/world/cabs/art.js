// Everything printed, engraved or hand-lettered in a cab, on one sheet: labels, dials, notices, dirt. Places are fixed first, drawing comes later in the browser.
import { canvasTex } from '../mesher.js';

/** plain grotesque of labels and dials */
export const SANS = '"Helvetica Neue",Arial,sans-serif';
/** narrow face the game uses for its boards */
export const BARLOW = '"Barlow Condensed","Helvetica Neue",Arial,sans-serif';
/** Devanagari lettering */
export const DEV = '"Mukta","Kohinoor Devanagari",sans-serif';
const DENSE = 2600; // pixels per metre for small print
const SIZE = 2048;
const GAP = 4;

/** a sheet that hands out places on shelves, each thing on a shelf about as high as itself */
export class Sheet {
  constructor() {
    this.jobs = new Map();
    this.shelves = [];
    this.y = GAP;
  }
  /** a place of w by h pixels, drawn by draw(g, w, h); the same key always gives the same place */
  place(key, w, h, draw) {
    const have = this.jobs.get(key);
    if (have) return have.r;
    const [pw, ph] = [Math.ceil(w), Math.ceil(h)];
    const { x, y } = this.room(pw, ph, key);
    const r = { u0: x / SIZE, u1: (x + pw) / SIZE, v0: 1 - (y + ph) / SIZE, v1: 1 - y / SIZE };
    this.jobs.set(key, { r, x, y, w: pw, h: ph, draw });
    return r;
  }
  room(w, h, key) {
    const free = this.shelves.filter((s) => s.x + w + GAP <= SIZE && s.h >= h).sort((a, b) => a.h - b.h)[0];
    const snug = free && free.h <= h * 1.3 + 12;
    const full = this.y + h + GAP > SIZE; // then the end of a taller shelf will do
    const s = free && (snug || full) ? free : this.shelf(h, key);
    const x = s.x;
    s.x += w + GAP;
    return { x, y: s.y };
  }
  shelf(h, key) {
    if (this.y + h + GAP > SIZE) throw new Error(`the cab's picture sheet is full at ${key}`);
    const s = { x: GAP, y: this.y, h };
    this.y += h + GAP;
    this.shelves.push(s);
    return s;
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
/** numbers that look random and are the same every time */
function dice(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** writes text no wider than room */
function fit(g, text, font, px, x, y, room, align = 'center', weight = 600) {
  let size = px;
  do g.font = `${weight} ${size}px ${font}`;
  while (g.measureText(text).width > room && --size > 6);
  g.textAlign = align;
  g.fillText(text, x, y);
}
/** a line or two of small print; `hand` gives the brush lettering of a car shed's painter */
export function lettering(sheet, text, high, ink, o = {}) {
  const lines = text.split('\n');
  const dense = high > 0.011 ? DENSE * 0.6 : DENSE;
  const px = high * dense;
  const long = Math.max(...lines.map((l) => l.length));
  const w = Math.min(900, long * px * (o.wide ?? 0.72) + 8);
  const h = lines.length * px * 1.28 + 4;
  const r = sheet.place(`t:${text}/${high}/${ink}/${o.hand || ''}/${o.back || ''}/${o.font || ''}`, w, h, (g, W, H) => {
    g.fillStyle = o.back || ink;
    g.globalAlpha = o.back ? 1 : 0.012; // a trace of the ink all over, so small sizes do not blend with black
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    g.fillStyle = ink;
    g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const y = ((i + 0.54) * H) / lines.length;
      if (o.hand) handwritten(g, l, px * 1.12, W, y, text.length + i);
      else fit(g, l, o.font || SANS, px, W / 2, y, W - 6, 'center', o.weight ?? 600);
    });
  });
  return { r, w: w / dense, h: h / dense };
}
function handwritten(g, text, px, W, y, seed) {
  const roll = dice(seed * 97 + 13);
  g.font = `600 ${px}px ${BARLOW}`;
  g.textAlign = 'left';
  const wide = g.measureText(text).width * 1.12;
  const k = Math.min(1, (W - 6) / wide);
  let x = (W - wide * k) / 2;
  for (const c of text) {
    g.save();
    g.translate(x, y + (roll() - 0.5) * px * 0.12);
    g.rotate((roll() - 0.5) * 0.1);
    g.scale(k, 1);
    g.fillText(c, 0, 0);
    g.restore();
    x += g.measureText(c).width * 1.12 * k;
  }
}

const RAD = Math.PI / 180;
/**
 * face of a round instrument
 * @param {number} px size of the picture
 * @param {object} o max, step, minor, unit, name, face, ink, red (from this value), from and to (degrees, clockwise from 3 o'clock), low (needle pivot under the middle)
 */
export function dial(sheet, key, o, px = 380) {
  const N = 380;
  const { from, to } = sweepOf(o);
  return sheet.place(`dial:${key}`, px, px, (g) => {
    g.scale(px / N, px / N);
    const c = N / 2;
    const cy = o.low ? N * 0.7 : c;
    const R = o.low ? N * 0.5 : N * 0.455;
    g.fillStyle = o.face;
    g.beginPath();
    g.arc(c, c, c, 0, 7);
    g.fill();
    const at = (v) => (from + ((to - from) * v) / o.max) * RAD;
    const ray = (a, r0, r1, w, col) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(c + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    };
    g.strokeStyle = o.ink;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(c, cy, R, at(0), at(o.max));
    g.stroke();
    if (o.red !== undefined) {
      g.strokeStyle = '#d8301f';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(c, cy, R - 5, at(o.red), at(o.max));
      g.stroke();
    }
    const n = Math.round(o.max / o.minor);
    g.fillStyle = o.ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i <= n; i++) {
      const v = i * o.minor;
      const big = Math.abs(v / o.step - Math.round(v / o.step)) < 1e-6;
      ray(at(v), R - (big ? 28 : 16), R, big ? 5.5 : 2.4, o.ink);
      if (!big) continue;
      g.font = `600 ${o.low ? 31 : 38}px ${SANS}`;
      const d = R - 54;
      g.fillText(String(Math.round(v * 10) / 10), c + Math.cos(at(v)) * d, cy + Math.sin(at(v)) * d + 2);
    }
    g.font = `600 25px ${SANS}`;
    g.fillText(o.unit, c, o.low ? c * 1.02 : c * 0.66);
    if (o.name) {
      fit(g, o.name, SANS, 27, c, o.low ? N * 0.86 : c * 1.36, N * 0.3, 'center', 700);
    }
    if (o.sub) {
      g.font = `600 17px ${SANS}`;
      g.fillText(o.sub, c, o.low ? N * 0.93 : c * 1.56);
    }
  });
}
/** needle angle (degrees clockwise from 3 o'clock) at the ends of a scale */
export const sweepOf = (o) => ({ from: o.from ?? (o.low ? -145 : -225), to: o.to ?? (o.low ? -35 : 45) });

/** a notice: coloured band, lines of [text, font, share of the height, colour] */
export function notice(sheet, key, w, h, o) {
  const [W, H] = [w * 1200, h * 1200];
  return sheet.place(`n:${key}`, W, H, (g) => {
    g.fillStyle = o.paper;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = o.edge || o.ink;
    g.lineWidth = 5;
    g.strokeRect(5, 5, W - 10, H - 10);
    if (o.sign) o.sign(g, W, H);
    let y = o.top ?? 0.06;
    for (const [text, font, share, ink] of o.lines) {
      g.fillStyle = ink || o.ink;
      g.textBaseline = 'middle';
      fit(g, text, font, share * H * 0.82, (o.left ?? 0.5) * W, (y + share / 2) * H, W * (o.room ?? 0.9), 'center', 700);
      y += share;
    }
    wear(g, W, H, key.length * 31 + 7, 0.6);
  });
}
/** a triangle with a flash, in two colours */
const flash = (back, line) => (g, W, H) => {
  const [x, y, s] = [W * 0.17, H * 0.5, H * 0.36];
  g.fillStyle = back;
  g.beginPath();
  g.moveTo(x, y - s);
  g.lineTo(x + s, y + s * 0.8);
  g.lineTo(x - s, y + s * 0.8);
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = s * 0.13;
  g.beginPath();
  g.moveTo(x + s * 0.14, y - s * 0.4);
  g.lineTo(x - s * 0.16, y + s * 0.18);
  g.lineTo(x + s * 0.16, y + s * 0.12);
  g.lineTo(x - s * 0.08, y + s * 0.66);
  g.stroke();
};
/** the sign for high tension on yellow enamel */
export const danger = flash('#c4231a', '#f6f0de');
/** the same on the red enamel of the direct-current days */
export const dangerWhite = flash('#f4efe0', '#b3201a');
/** struck-out cigarette */
export const noSmoking = (g, W, H) => {
  const [x, y, r] = [W * 0.17, H * 0.5, H * 0.34];
  g.fillStyle = '#2a2622';
  g.fillRect(x - r * 0.62, y - r * 0.12, r * 0.95, r * 0.24);
  g.fillStyle = '#e07a2a';
  g.fillRect(x + r * 0.33, y - r * 0.12, r * 0.28, r * 0.24);
  g.strokeStyle = '#c4231a';
  g.lineWidth = r * 0.2;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.moveTo(x - r * 0.7, y - r * 0.7);
  g.lineTo(x + r * 0.7, y + r * 0.7);
  g.stroke();
};
/** thumb marks, yellowing and scuffs over a printed thing */
export function wear(g, W, H, seed, k) {
  const roll = dice(seed);
  for (let i = 0; i < 40 * k; i++) {
    g.fillStyle = `rgba(${roll() < 0.5 ? '86,62,34' : '40,34,28'},${roll() * 0.13 * k})`;
    g.beginPath();
    g.ellipse(roll() * W, roll() * H, 3 + roll() * W * 0.12, 2 + roll() * H * 0.09, roll() * 3, 0, 7);
    g.fill();
  }
}
/** see-through dirt: kind 'rub' (hands on paint), 'run' (rust and water runs), 'scratch', 'grease' */
export function dirt(sheet, kind) {
  const [W, H] = kind === 'run' ? [300, 420] : [420, 300];
  return sheet.place(`dirt:${kind}`, W * 0.7, H * 0.7, (g) => {
    g.scale(0.7, 0.7);
    DIRT[kind](g, W, H, dice(kind.length * 911 + 3));
  });
}
const soft = (g, x, y, r, c, a) => {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, `rgba(${c},${a})`);
  q.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = q;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};
const DIRT = {
  rub: (g, W, H, roll) => {
    for (let i = 0; i < 46; i++) {
      const [a, b] = [roll() * 6.28, roll() ** 0.7];
      soft(g, W / 2 + Math.cos(a) * b * W * 0.3, H / 2 + Math.sin(a) * b * H * 0.28, 18 + roll() * 46, '52,42,30', 0.02 + roll() * 0.075);
    }
  },
  run: (g, W, H, roll) => {
    for (let i = 0; i < 26; i++) {
      const [x, h] = [W * (0.1 + roll() * 0.8), H * (0.25 + roll() * 0.7)];
      const q = g.createLinearGradient(0, 0, 0, h);
      const c = roll() < 0.45 ? '118,62,26' : '66,54,40';
      q.addColorStop(0, `rgba(${c},${0.12 + roll() * 0.3})`);
      q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q;
      g.fillRect(x, 0, 1.5 + roll() * 7, h);
    }
  },
  scratch: (g, W, H, roll) => {
    for (let i = 0; i < 60; i++) {
      const [x, y, a, l] = [W * (0.1 + roll() * 0.8), H * (0.1 + roll() * 0.8), roll() * 0.9 - 0.45, 10 + roll() ** 2 * 120];
      g.strokeStyle = roll() < 0.6 ? `rgba(236,230,214,${0.1 + roll() * 0.4})` : `rgba(30,26,22,${0.1 + roll() * 0.3})`;
      g.lineWidth = 0.8 + roll() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (Math.cos(a) * l) / 2, y + (Math.sin(a) * l) / 2 + roll() * 6 - 3, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
  },
  grease: (g, W, H, roll) => {
    for (let i = 0; i < 24; i++) soft(g, W * (0.25 + roll() * 0.5), H * (0.25 + roll() * 0.5), 14 + roll() * 60, '18,16,14', 0.04 + roll() * 0.12);
  },
};
