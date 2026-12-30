// Paints the front of a rake: one half of it, unrolled, on two canvases. `paint` is what one sees by day (its alpha leaves the body colour and
// the bands of the side alone), `data` says what shines: red channel white lamps, green tail lamps, blue how glossy the spot is.
import * as THREE from 'three';
import { FRONT } from './glsl.js';
import { colourOf } from './looks.js';

const SIZE = 2048;
const ink = (r, g, b) => `rgb(${r},${g},${b})`;

/** both canvases with the same metre scale: x across from the middle, y height above the rail */
class Pair {
  constructor() {
    this.g = [0, 1].map((k) => {
      const c = document.createElement('canvas');
      c.width = c.height = SIZE / (k + 1);
      const g = c.getContext('2d');
      const [sx, sy] = [c.width / FRONT.across, c.height / (FRONT.high - FRONT.low)];
      g.setTransform(sx, 0, 0, -sy, 0, FRONT.high * sy);
      g.lineCap = g.lineJoin = 'round';
      return g;
    });
    this.g[1].fillStyle = ink(0, 0, 60);
    this.g[1].fillRect(-1, 0, 9, 9);
  }
  /** the same path on both: `draw(g)`; colours for paint and data, null leaves one out */
  fill(draw, paint, data) {
    this.each(draw, paint, data, (g) => g.fill());
  }
  line(draw, wide, paint, data) {
    this.each(draw, paint, data, (g) => {
      g.lineWidth = wide;
      g.stroke();
    });
  }
  each(draw, paint, data, end) {
    [paint, data].forEach((colour, i) => {
      if (!colour) return;
      const g = this.g[i];
      g.fillStyle = g.strokeStyle = colour;
      g.beginPath();
      draw(g);
      end(g);
    });
  }
}

/** a curve through the middles of the sides of a polygon, rounding its corners; the first and last points lie on the middle line */
const bent = (pts) => (g) => {
  g.moveTo(-0.1, pts[0][1]);
  g.lineTo(...pts[0]);
  for (let i = 1; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    if (i + 2 === pts.length) g.quadraticCurveTo(...a, ...b);
    else g.quadraticCurveTo(...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.lineTo(-0.1, pts.at(-1)[1]);
  g.closePath();
};
const straight = (pts) => (g) => {
  pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
  g.closePath();
};
const ring = (x, y, r) => (g) => g.ellipse(x, y, r, r, 0, 0, Math.PI * 2);

/** a lens with its reflector */
function lens(p, x, y, r, data = ink(255, 0, 255)) {
  p.fill(ring(x, y, r * 1.22), '#1c2126', ink(0, 0, 255));
  p.fill(ring(x, y, r), '#7d878e', ink(0, 0, 255));
  p.line(ring(x, y, r * 0.98), r * 0.12, '#5b646b', null);
  p.fill(ring(x, y, r * 0.66), '#dfe7ec', data);
  p.line(ring(x, y, r * 0.66), r * 0.08, '#7c878f', null);
  p.fill(ring(x - r * 0.2, y + r * 0.24, r * 0.16), '#ffffff', null);
}
/** a bar of small LEDs between two points, perhaps bowed; it leaves a dark gap round itself so it reads as a light set into the skin */
function strip(p, [ax, ay], [bx, by], wide, bow, paint, data) {
  const [mx, my] = [(ax + bx) / 2, (ay + by) / 2 + bow];
  const path = (g) => {
    g.moveTo(ax, ay);
    g.quadraticCurveTo(mx, my, bx, by);
  };
  p.line(path, wide * 2.3, '#0a0c0e', ink(0, 0, 255));
  p.line(path, wide, paint, data);
  const n = Math.round(Math.hypot(bx - ax, by - ay) / 0.03);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = ax * (1 - t) ** 2 + 2 * mx * t * (1 - t) + bx * t * t;
    const y = ay * (1 - t) ** 2 + 2 * my * t * (1 - t) + by * t * t;
    p.fill(ring(x, y, wide * 0.26), 'rgba(235,242,246,.5)', null);
  }
}

/** the points of a panel in the picture; `side` ones are given as [metres ahead of the straight part of the car, height] */
function placed({ pts, side }, nose) {
  if (!side) return pts;
  const n = 8; // the skin curves, so long edges are followed in steps
  const fine = pts.flatMap(([d, y], i) => {
    const next = pts[i + 1];
    return next ? Array.from({ length: n }, (_, k) => [d + ((next[0] - d) * k) / n, y + ((next[1] - y) * k) / n]) : [[d, y]];
  });
  return fine.map(([d, y]) => [nose.sideways(d, y), y]);
}
/** closed outline with rounded corners */
const smooth = (pts) => (g) => {
  const mid = (i) => [(pts[i][0] + pts[(i + 1) % pts.length][0]) / 2, (pts[i][1] + pts[(i + 1) % pts.length][1]) / 2];
  g.moveTo(...mid(pts.length - 1));
  pts.forEach((p, i) => g.quadraticCurveTo(...p, ...mid(i)));
  g.closePath();
};
const trail = (pts) => (g) => {
  g.moveTo(...pts[0]);
  for (let i = 1; i + 1 < pts.length; i++) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  g.lineTo(...pts.at(-1));
};
/** fish scales, dense at the rear edge and thinning out towards the front */
function scales(p, q, colour, nose) {
  const r = 0.034;
  let row = 0;
  for (let y = q.y[0] + r; y < q.y[1]; y += r * 0.92, row++)
    for (let d = q.d[0] + (row % 2 ? r : 0); d < q.d[1]; d += r * 2) {
      const k = 1 - (d - q.d[0]) / (q.d[1] - q.d[0]);
      const s = nose.sideways(d, y);
      p.fill((g) => g.arc(s, y, r * (0.35 + 0.6 * k), 0, Math.PI), colour, null);
    }
}
function panel(p, rake, q, nose) {
  const colour = colourOf(rake, q.c ?? q.scales);
  const data = ink(0, 0, q.glass ? 255 : 90);
  if (q.scales) return scales(p, q, colour, nose);
  const pts = placed(q, nose);
  if (q.line) return p.line(trail(pts), q.line, colour, data);
  return p.fill((q.sharp ? straight : q.soft ? smooth : bent)(q.soft && q.side ? placedCorners(q, nose) : pts), colour, data);
}
/** rounded shapes need only their corners */
const placedCorners = (q, nose) => {
  const all = [...q.pts, q.pts[0]];
  const mids = all.slice(0, -1).flatMap((a, i) => {
    const b = all[i + 1];
    const long = Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.3;
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return long ? [a, at(0.12), at(0.5), at(0.88)] : [a];
  });
  return mids.map(([d, y]) => [nose.sideways(d, y), y]);
};

const WHITE = ink(255, 0, 255);
const HALF = ink(150, 0, 255);
const RED = ink(0, 255, 255);
const LAMPS = {
  /** a long bar right across, with a projector at its end and the tail lamp beyond it */
  line(p, l) {
    const w = l.thin ?? 0.036;
    const [y, end] = [l.at[1], l.long];
    const rise = l.bend ?? 0.05;
    strip(p, [-0.05, y], [end, y + rise], w, -rise * 0.42, '#8d979e', WHITE);
    lens(p, end - 0.3, y - 0.115 + rise * 0.55, 0.05);
    lens(p, end - 0.16, y - 0.1 + rise * 0.72, 0.05);
    strip(p, [end + 0.07, y + rise], [end + 0.34, y + rise * 1.6 + 0.02], w * 1.2, 0, '#7d1512', RED);
  },
  /** a slanting slit with two projectors behind the same glass */
  slit(p, l) {
    const w = l.thin ?? 0.044;
    const [c, s] = [Math.cos(l.tilt) * l.long * 0.5, Math.sin(l.tilt) * l.long * 0.5];
    const [x, y] = l.at;
    const n = [-Math.sin(l.tilt), Math.cos(l.tilt)];
    const shift = (d, k) => [x + c * k + n[0] * d, y + s * k + n[1] * d];
    p.line((g) => (g.moveTo(...shift(-0.05, -0.86)), g.lineTo(...shift(-0.05, 0.86))), 0.2, '#090b0d', ink(0, 0, 255));
    strip(p, shift(0, -1), shift(0, 1), w, 0.012, '#8d979e', WHITE);
    lens(p, ...shift(-0.09, 0.1), 0.044);
    lens(p, ...shift(-0.09, 0.48), 0.044);
    strip(p, shift(-0.09, -0.8), shift(-0.09, -0.24), w * 0.9, 0, '#7d1512', RED);
  },
  /** two round lamps in one housing */
  eyes(p, l) {
    const [x, y] = l.at;
    const r = l.long;
    p.line((g) => (g.moveTo(x - r * 1.1, y - r * 0.1), g.lineTo(x + r * 1.9, y + r * 0.35)), r * 3.4, '#0b0d10', ink(0, 0, 255));
    lens(p, x - r * 0.9, y - r * 0.08, r);
    lens(p, x + r * 1.25, y + r * 0.22, r * 0.82);
    strip(p, [x + r * 2.35, y + r * 0.95], [x + r * 2.6, y - r * 0.5], r * 0.34, 0, '#7d1512', RED);
    strip(p, [x - r * 1.9, y - r * 1.36], [x + r * 2.0, y - r * 0.96], r * 0.2, -0.01, '#8d979e', HALF);
  },
  /** a slanting block of LED clusters behind clear glass: white low down, the tail lamp above */
  dots(p, l) {
    const [x, y] = l.at;
    const [c, s] = [Math.cos(l.tilt), Math.sin(l.tilt)];
    const put = (a, b) => [x + c * a - s * b, y + s * a + c * b];
    for (let i = 0; i < 4; i++)
      for (const b of [-0.045, 0.045]) {
        const [u, v] = put(-l.long * 0.46 + i * 0.085, b);
        p.fill(ring(u, v, 0.037), '#3b4248', ink(0, 0, 255));
        p.fill(ring(u, v, 0.026), '#dfe7ec', WHITE);
      }
    const bar = [put(l.long * 0.12, 0.05), put(l.long * 0.56, 0.05), put(l.long * 0.56, -0.02), put(l.long * 0.12, -0.05)];
    p.fill(straight(bar), '#d9566a', RED);
  },
  /** one round lamp sunk into its housing, white ahead and red behind */
  round(p, l) {
    const [x, y] = l.at;
    p.fill(ring(x, y, l.long * 1.5), 'rgba(6,8,9,.55)', ink(0, 0, 200));
    lens(p, x, y, l.long, ink(255, 0, 255));
    p.line(ring(x, y, l.long * 0.84), l.long * 0.2, '#a3363c', RED);
  },
  /** a ring of light round a projector */
  ring(p, l) {
    const [x, y] = l.at;
    const r = l.long;
    p.fill(ring(x, y, r * 1.34), '#0a0c0e', ink(0, 0, 255));
    p.line(ring(x, y, r), r * 0.17, '#8d979e', WHITE);
    lens(p, x, y, r * 0.5);
    p.line((g) => g.arc(x, y, r * 1.62, -0.6, 0.75), r * 0.2, '#7d1512', RED);
  },
};
function lamps(p, kind, l) {
  LAMPS[kind](p, l);
  if (!l.bar) return;
  strip(p, [-0.05, l.at[1] - 0.24], [0.42, l.at[1] - 0.2], 0.03, 0, '#8d979e', HALF);
}

/** oval lamps above the windscreen: a pair, or one in the middle */
function brow(p, { x, y, r: [a, b], lit }) {
  const oval = (k) => (g) => g.ellipse(x, y, a * k, b * k, 0, 0, Math.PI * 2);
  p.fill(oval(1.2), '#16191d', ink(0, 0, 255));
  p.fill(oval(1), lit ? '#dfe7ec' : '#7d868d', lit ? HALF : ink(0, 0, 255));
  if (!lit) for (const k of [-0.5, 0, 0.5]) p.fill(ring(x + k * a, y, b * 0.5), '#c9d2d8', null); // prettier-ignore
}

/** joints of the moulded panels, the hatch over the coupler, grab rail and the soft dirt at the foot */
function joints(p, look) {
  const dark = 'rgba(8,9,10,.62)';
  p.line((g) => (g.moveTo(-0.1, 1.06), g.lineTo(0.62, 1.06), g.lineTo(0.7, 0.4)), 0.007, dark, null);
  p.line((g) => (g.moveTo(0.62, 1.06), g.quadraticCurveTo(1.5, 1.08, 2.3, 1.11), g.lineTo(3.7, 1.11)), 0.007, dark, null);
  const g = p.g[0];
  const dirt = g.createLinearGradient(0, 0.4, 0, 1.15);
  dirt.addColorStop(0, 'rgba(60,52,42,.24)');
  dirt.addColorStop(1, 'rgba(70,58,44,0)');
  g.fillStyle = dirt;
  g.globalCompositeOperation = 'source-atop';
  g.fillRect(-0.1, 0.4, 4, 0.8);
  g.globalCompositeOperation = 'source-over';
  if (look.coupler === 'open') p.fill((g) => g.roundRect(-0.2, 0.36, 0.6, 0.62, 0.06), '#050607', ink(0, 0, 20));
  else p.line((g) => g.roundRect(-0.2, 0.52, 0.66, 0.42, 0.05), 0.006, dark, null);
}

/** the black mask, a paler line where its edge catches the light, and the printed border of the windscreen */
function mask(p, rake, look, nose) {
  const { front } = rake.paint;
  const edge = nose.screenEdge();
  const shape = (look.front.square ? straight : bent)(look.front.mask);
  p.fill(shape, front, ink(0, 0, 255));
  p.line(shape, 0.01, 'rgba(0,0,0,.8)', null);
  const screen = straight([...edge, [-0.1, edge.at(-1)[1]], [-0.1, edge[0][1]]]);
  p.fill(screen, '#050607', ink(0, 0, 255));
  p.line(screen, 0.13, '#050607', ink(0, 0, 255));
}

const textureOf = (g, srgb) => {
  const t = new THREE.CanvasTexture(g.canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.premultiplyAlpha = srgb;
  t.anisotropy = 8;
  return t;
};

/** @returns {{paint: THREE.Texture, data: THREE.Texture}} */
export function frontPictures(rake, look, nose) {
  const p = new Pair();
  for (const q of look.front.panels) panel(p, rake, q, nose);
  mask(p, rake, look, nose);
  for (const q of look.front.over ?? []) panel(p, rake, q, nose);
  if (look.front.brow) brow(p, look.front.brow);
  joints(p, look);
  lamps(p, rake.nose.lamps, look.front.lamp);
  return { paint: textureOf(p.g[0], true), data: textureOf(p.g[1], false) };
}

/** places of the lamps on the painted front, for the glow round them: `{s, y, red}` */
export function lampSpots(rake, look) {
  const l = look.front.lamp;
  const [x, y] = l.at;
  if (rake.nose.lamps === 'line')
    return [
      { s: l.long - 0.23, y: y - 0.05 },
      { s: l.long + 0.2, y: y + 0.08, red: true },
    ];
  if (rake.nose.lamps === 'dots')
    return [
      { s: x - 0.12, y: y - 0.16 },
      { s: x + 0.12, y: y + 0.2, red: true },
    ];
  const off = { round: [0, 0], slit: [-0.3 * l.long, -0.3 * l.long * Math.tan(l.tilt)], eyes: [2.4 * l.long, 0], ring: [1.5 * l.long, 0] }[rake.nose.lamps];
  return [
    { s: x, y },
    { s: x + off[0], y: y + off[1], red: true },
  ];
}
