// Pictures on the walls below ground: each hall has a motif in its own colours, painted wide and flat like enamel panels.
import { disc, fill, line, poly, ring, seeded } from './brush.js';

const TAU = Math.PI * 2;
/** each motif paints a w by h panel in colours [a, b, c]; R gives chances, n is 0 or 1 for the two panels of a hall */
const MOTIFS = {
  waves(g, w, h, [a, b, c], R) {
    for (let j = 0; j < 7; j++)
      for (let y = 0; y < 3; y++) {
        const pts = [];
        for (let x = -20; x <= w + 20; x += 16) pts.push([x, h * (0.18 + j * 0.13) + Math.sin(x * 0.018 + j * 1.3) * 16 + y * 7]);
        line(g, [b, c, a][(j + y) % 3], y ? 2 : 7 - j * 0.6, pts);
      }
    disc(g, c, w * (0.2 + R() * 0.6), h * 0.2, 26);
  },
  facets(g, w, h, [a, b, c], R) {
    const s = 64;
    for (let x = -s; x < w + s; x += s)
      for (let y = 0; y < h; y += s) {
        const t = R();
        poly(g, t < 0.2 ? b : t < 0.28 ? c : shade(a, t * 0.5 - 0.2), [[x, y], [x + s, y], [x, y + s]]); // prettier-ignore
        const u = R();
        poly(g, u < 0.12 ? b : u < 0.17 ? c : shade(a, u * 0.5 - 0.3), [[x + s, y], [x + s, y + s], [x, y + s]]); // prettier-ignore
      }
  },
  deco(g, w, h, [, b, c]) {
    for (let x = 64; x < w + 64; x += 128) {
      for (let r = 118; r > 10; r -= 18) ring(g, r % 36 ? b : c, r % 36 ? 7 : 3, x, h + 6, r, Math.PI, TAU);
      for (let i = 1; i < 8; i++) line(g, c, 2, [[x, h], [x - Math.cos((i / 8) * Math.PI) * 118, h - Math.sin((i / 8) * Math.PI) * 118]]); // prettier-ignore
      fill(g, b, x - 66, 0, 4, h);
    }
    for (let i = 0; i < 4; i++) fill(g, i % 2 ? b : c, 0, 16 + i * 12, w, 4);
  },
  arches(g, w, h, [a, b, c]) {
    for (let x = 0; x < w; x += 128) {
      fill(g, b, x + 14, 92, 100, h);
      disc(g, b, x + 64, 92, 50);
      fill(g, shade(a, -0.35), x + 26, 96, 76, h);
      disc(g, shade(a, -0.35), x + 64, 96, 38);
      for (let i = 0; i < 9; i++) line(g, c, 3, [[x + 64 - Math.cos((i / 8) * Math.PI) * 39, 95 - Math.sin((i / 8) * Math.PI) * 39], [x + 64 - Math.cos((i / 8) * Math.PI) * 50, 92 - Math.sin((i / 8) * Math.PI) * 50]]); // prettier-ignore
      fill(g, c, x + 60, 58, 8, h);
      fill(g, b, x, 34, 128, 6);
      disc(g, c, x, 118, 7);
    }
  },
  gothic(g, w, h, [a, b, c]) {
    const pointed = (x, y, r, hex) => {
      g.fillStyle = hex;
      g.beginPath();
      g.moveTo(x - r, h);
      g.lineTo(x - r, y);
      g.quadraticCurveTo(x - r, y - r * 1.1, x, y - r * 1.75);
      g.quadraticCurveTo(x + r, y - r * 1.1, x + r, y);
      g.lineTo(x + r, h);
      g.fill();
    };
    for (let x = 64; x < w; x += 128) {
      pointed(x, 118, 54, b);
      pointed(x, 122, 43, shade(a, -0.4));
      for (const s of [-1, 1]) (pointed(x + s * 20, 160, 17, b), pointed(x + s * 20, 163, 11, c));
      disc(g, b, x, 98, 17);
      for (let i = 0; i < 6; i++) disc(g, i % 2 ? c : a, x + Math.cos((i / 6) * TAU) * 9, 98 + Math.sin((i / 6) * TAU) * 9, 5);
    }
    fill(g, b, 0, 14, w, 5);
  },
  gateway(g, w, h, [a, b, c]) {
    fill(g, c, 0, h * 0.78, w, h);
    for (const x of [w * 0.5]) {
      fill(g, b, x - 150, 70, 300, h);
      for (const s of [-1, 0, 1]) {
        fill(g, shade(a, -0.3), x + s * 92 - (s ? 24 : 38), 140, s ? 48 : 76, h);
        disc(g, shade(a, -0.3), x + s * 92, 140, s ? 24 : 38);
      }
      for (const s of [-1.5, -0.5, 0.5, 1.5]) (fill(g, b, x + s * 92 - 9, 34, 18, 50), disc(g, b, x + s * 92, 34, 14));
      disc(g, b, x, 70, 44);
    }
    for (let i = 0; i < 9; i++) line(g, b, 3, [[(i * 131) % w, h * 0.86 + (i % 3) * 9], [((i * 131) % w) + 60, h * 0.86 + (i % 3) * 9]]); // prettier-ignore
    for (const x of [140, 860]) (poly(g, b, [[x - 40, 196], [x + 40, 196], [x + 26, 210], [x - 26, 210]]), poly(g, c, [[x, 120], [x, 190], [x + 34, 190]])); // prettier-ignore
  },
  dome(g, w, h, [, b, c]) {
    for (let x = 0; x < w; x += 24) fill(g, x % 48 ? b : c, x, 150, 13, h);
    fill(g, b, 0, 138, w, 10);
    for (const [x, r] of [
      [w / 2, 86],
      [w / 2 - 260, 46],
      [w / 2 + 260, 46],
    ]) {
      // prettier-ignore
      g.fillStyle = b;
      g.beginPath();
      g.ellipse(x, 138, r, r * 1.05, 0, Math.PI, TAU);
      g.fill();
      for (let i = 1; i < 6; i++)
        (g.beginPath(), (g.strokeStyle = c), (g.lineWidth = 2), g.ellipse(x, 138, Math.abs(r * Math.cos((i / 6) * Math.PI)), r * 1.05, 0, Math.PI, TAU), g.stroke());
      fill(g, c, x - 3, 138 - r * 1.05 - 26, 6, 28);
    }
  },
  textile(g, w, h, [a, b, c]) {
    for (let y = 0; y < h; y += 32)
      for (let x = (y / 32) % 2 ? 16 : 0; x < w + 32; x += 32) {
        poly(g, (x + y) % 96 ? b : c, [[x, y + 2], [x + 14, y + 16], [x, y + 30], [x - 14, y + 16]]); // prettier-ignore
        poly(g, a, [[x, y + 9], [x + 7, y + 16], [x, y + 23], [x - 7, y + 16]]); // prettier-ignore
      }
    for (const y of [0, h - 26]) (fill(g, c, 0, y, w, 26), Array.from({ length: 64 }, (_, i) => poly(g, a, [[i * 16, y + 24], [i * 16 + 8, y + 4], [i * 16 + 16, y + 24]]))); // prettier-ignore
  },
  music(g, w, h, [, b, c], R) {
    for (let i = 0; i < 5; i++) {
      const pts = [];
      for (let x = -10; x <= w + 10; x += 20) pts.push([x, 70 + i * 20 + Math.sin(x * 0.008) * 34]);
      line(g, b, 3, pts);
    }
    for (let i = 0; i < 16; i++) {
      const x = 40 + i * 62;
      const y = 70 + Math.floor(R() * 5) * 20 + Math.sin(x * 0.008) * 34;
      disc(g, c, x, y, 11);
      line(g, c, 4, [[x + 10, y], [x + 10, y - 52], [x + 26, y - 40]]); // prettier-ignore
    }
    disc(g, b, w - 90, h - 60, 46);
    disc(g, c, w - 90, h - 60, 30);
    disc(g, b, w - 90, h - 60, 12);
  },
  rails(g, w, h, [a, b, c]) {
    for (let i = -6; i < 26; i++) line(g, shade(a, 0.2), 6, [[i * 60, h], [w / 2 + (i * 60 - w / 2) * 0.18, 76]]); // prettier-ignore
    for (const s of [-3, -1.6, 1.6, 3]) line(g, b, 7, [[w / 2 + s * 170, h], [w / 2 + s * 16, 70]]); // prettier-ignore
    disc(g, c, w / 2, 62, 34);
    for (let i = 0; i < 14; i++) fill(g, c, i * 80, 12 + (i % 3) * 8, 44, 4);
  },
  horses(g, w, h, [, b, c]) {
    for (let i = 0; i < 6; i++) {
      const [x, y] = [70 + i * 168, 130 + (i % 2) * 26];
      const hex = i % 2 ? c : b;
      g.fillStyle = hex;
      g.beginPath();
      g.ellipse(x, y, 48, 20, -0.08, 0, TAU);
      g.fill();
      line(g, hex, 15, [[x + 38, y - 6], [x + 62, y - 40]]); // prettier-ignore
      line(g, hex, 13, [[x + 60, y - 40], [x + 82, y - 28]]); // prettier-ignore
      for (const [p, q] of [[-36, -76], [-28, -52], [30, 74], [36, 58]]) line(g, hex, 6, [[x + p, y + 8], [x + (p + q) / 2, y + 26], [x + q, y + 46]]); // prettier-ignore
      line(g, hex, 6, [[x - 46, y - 6], [x - 84, y - 16]]); // prettier-ignore
      disc(g, i % 2 ? b : c, x + 6, y - 34, 9);
      line(g, i % 2 ? b : c, 11, [[x, y - 14], [x + 20, y - 28]]); // prettier-ignore
    }
    for (let i = 0; i < 5; i++) fill(g, b, 0, 214 + i * 9, w, 2);
  },
  orbits(g, w, h, [, b, c], R) {
    for (let i = 0; i < 90; i++) disc(g, i % 4 ? '#ffffff' : c, R() * w, R() * h, 1 + R() * 2.4);
    for (const [x, r] of [
      [250, 84],
      [760, 104],
    ]) {
      // prettier-ignore
      for (let i = 0; i < 3; i++) (g.beginPath(), (g.strokeStyle = i ? b : c), (g.lineWidth = 3), g.ellipse(x, 128, r * 1.5, r * 0.45, (i * Math.PI) / 3, 0, TAU), g.stroke());
      disc(g, c, x, 128, 22);
      for (let i = 0; i < 3; i++) disc(g, b, x + Math.cos((i * Math.PI) / 3) * r * 1.5, 128 + Math.sin((i * Math.PI) / 3) * r * 1.5, 9);
    }
  },
  mills(g, w, h, [a, b, c]) {
    for (let x = 0; x < w; x += 96) {
      poly(g, x % 192 ? b : shade(b, -0.15), [[x, 150], [x + 70, 112], [x + 70, 150], [x + 96, 150], [x + 96, h], [x, h]]); // prettier-ignore
      for (let i = 0; i < 3; i++) (fill(g, a, x + 12 + i * 28, 176, 17, 40), disc(g, a, x + 20.5 + i * 28, 176, 8.5));
    }
    for (const x of [130, 470, 830]) {
      poly(g, c, [[x - 13, 150], [x - 8, 28], [x + 8, 28], [x + 13, 150]]); // prettier-ignore
      fill(g, b, x - 11, 38, 22, 7);
      for (let i = 0; i < 4; i++) disc(g, shade(b, 0.12), x + 26 + i * 34, 24 - i * 3, 11 + i * 4);
    }
  },
  boats(g, w, h, [a, b, c]) {
    MOTIFS.waves(g, w, h, [a, shade(a, 0.18), shade(a, 0.3)], () => 2);
    for (const [x, k] of [
      [170, 1],
      [500, 1.3],
      [840, 0.9],
    ]) {
      // prettier-ignore
      const p = (u, v) => [x + u * k, 170 + v * k];
      poly(g, c, [p(-70, 0), p(74, -12), p(46, 30), p(-46, 30)]);
      poly(g, b, [p(-6, -112), p(-6, -10), p(66, -18)]);
      poly(g, c, [p(-14, -96), p(-14, -8), p(-58, -8)]);
      line(g, c, 5, [p(-10, -120), p(-10, 0)]);
    }
  },
  lotus(g, w, h, [, b, c]) {
    for (let x = 80; x < w; x += 172) {
      for (let j = 0; j < 2; j++)
        for (let i = -3 + j; i <= 3 - j; i++) {
          g.save();
          g.translate(x, 196);
          g.rotate(i * 0.42);
          g.fillStyle = j ? c : i % 2 ? b : shade(b, 0.14);
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(-28 + j * 8, -64, 0, -122 + j * 34);
          g.quadraticCurveTo(28 - j * 8, -64, 0, 0);
          g.fill();
          g.restore();
        }
      disc(g, b, x + 86, 60, 9);
      ring(g, c, 3, x + 86, 60, 17);
    }
    fill(g, b, 0, 206, w, 5);
  },
  leaves(g, w, h, [a, b, c], R) {
    for (let i = 0; i < 90; i++) {
      g.save();
      g.translate(R() * w, R() * h);
      g.rotate(R() * TAU);
      const s = 24 + R() * 40;
      g.fillStyle = [b, c, shade(a, 0.16), shade(a, -0.2)][i % 4];
      g.beginPath();
      g.moveTo(-s, 0);
      g.quadraticCurveTo(0, -s * 0.55, s, 0);
      g.quadraticCurveTo(0, s * 0.55, -s, 0);
      g.fill();
      line(g, a, 2, [[-s, 0], [s * 0.8, 0]]); // prettier-ignore
      g.restore();
    }
  },
  pots(g, w, h, [a, b, c]) {
    for (let x = 60, i = 0; x < w; x += 114, i++) {
      const [r, hex] = [40 + (i % 3) * 8, [b, c, shade(b, -0.18)][i % 3]];
      disc(g, hex, x, 214 - r, r);
      fill(g, hex, x - r * 0.42, 214 - r * 2.3, r * 0.84, r * 0.6);
      fill(g, hex, x - r * 0.62, 214 - r * 2.4, r * 1.24, 8);
      for (let k = 0; k < 3; k++) fill(g, a, x - r * 0.8, 214 - r * 1.25 + k * 10, r * 1.6, 3);
    }
    fill(g, c, 0, 214, w, 5);
  },
  planes(g, w, h, [a, b, c]) {
    for (let i = 0; i < 6; i++) ring(g, shade(a, 0.14), 5, w * 0.5, h * 1.9, 230 + i * 46);
    for (const [x, y, s] of [
      [180, 150, 1],
      [520, 84, 1.45],
      [850, 160, 0.9],
    ]) {
      // prettier-ignore
      const p = (u, v) => [x + u * s, y + v * s];
      line(g, c, 4, [p(-190, 34), p(-70, 12)]);
      line(g, b, 17 * s, [p(-56, 10), p(58, -10)]);
      poly(g, b, [p(12, -6), p(-34, -66), p(-14, -66), p(38, -9)]);
      poly(g, b, [p(6, 4), p(-26, 58), p(-8, 58), p(30, -2)]);
      poly(g, c, [p(-58, 6), p(-78, -30), p(-62, -30), p(-38, 5)]);
    }
  },
  peacock(g, w, h, [a, b, c]) {
    for (let y = 270; y > 0; y -= 46)
      for (let x = (y / 46) % 2 > 1 ? 0 : 42; x < w + 60; x += 84) {
        for (const [r, hex] of [[42, b], [37, a], [27, shade(a, 0.22)], [18, b], [11, c], [6, shade(a, -0.4)]]) disc(g, hex, x, y - r * 0.3, r); // prettier-ignore
      }
  },
  circuit(g, w, h, [a, b, c], R) {
    for (let i = 0; i < 34; i++) {
      let [x, y] = [Math.floor(R() * 32) * 32, Math.floor(R() * 8) * 32 + 16];
      const pts = [[x, y]];
      for (let k = 0; k < 4; k++) {
        const s = R() < 0.5 ? -1 : 1;
        if (k % 2) ((x += 32), (y += s * 32));
        else x += 64;
        pts.push([x, y]);
      }
      const hex = i % 5 ? (i % 2 ? b : shade(a, 0.2)) : c;
      line(g, hex, 4, pts);
      disc(g, hex, ...pts[0], 8);
      disc(g, hex, ...pts.at(-1), 8);
      disc(g, a, ...pts.at(-1), 4);
    }
  },
  birds(g, w, h, [, b, c], R) {
    for (let i = 0; i < 13; i++) {
      const [x, y, s] = [50 + i * 78, 140 + R() * 50, 0.7 + R() * 0.4];
      const p = (u, v) => [x + u * s, y + v * s];
      g.fillStyle = i % 3 ? b : shade(b, 0.12);
      g.beginPath();
      g.ellipse(...p(0, 0), 28 * s, 16 * s, -0.2, 0, TAU);
      g.fill();
      line(g, g.fillStyle, 7 * s, [p(22, -6), p(34, -34), p(22, -58), p(32, -74)]);
      line(g, '#1b2b30', 6 * s, [p(33, -74), p(44, -64)]);
      line(g, c, 3, [p(-2, 14), p(-4, 78)]);
      line(g, c, 3, [p(6, 14), p(16, 44), p(4, 78)]);
    }
    for (let i = 0; i < 6; i++) fill(g, c, 0, 222 + i * 6, w, 1.5);
  },
};
/** a colour made lighter (by > 0) or darker */
function shade(hex, by) {
  const v = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(Math.max(0, Math.min(255, by > 0 ? c + (255 - c) * by : c * (1 + by))));
  return `#${((1 << 24) | (f(v >> 16) << 16) | (f((v >> 8) & 255) << 8) | f(v & 255)).toString(16).slice(1)}`;
}
/** @param {CanvasRenderingContext2D} g, @param {number} w, @param {number} h, @param {{motif: string, colours: string[]}} theme, @param {number} n which of the panels */
export function mural(g, w, h, theme, n) {
  const [a, b, c] = theme.colours;
  const set = n ? [shade(a, 0.12), c, b] : [a, b, c];
  fill(g, set[0], 0, 0, w, h);
  (MOTIFS[theme.motif] || MOTIFS.facets)(g, w, h, set, seeded(97 + n * 31));
  // joints of the enamel plates
  for (let x = 0; x <= w; x += w / 8) fill(g, 'rgba(12,18,22,.28)', x - 1, 0, 2, h);
  fill(g, 'rgba(12,18,22,.22)', 0, h / 2 - 1, w, 2);
}
export { shade };
