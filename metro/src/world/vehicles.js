// Shapes of the vehicles seen on Mumbai's roads. x forward from the front bumper at 0 to -length, y to the left, z up from the road; one mesh each.
import * as THREE from 'three';
import { Lofter } from '../kit/loft.js';

const GLASS = '#1b242b';
const TYRE = '#17181a';
const TRIM = '#2a2c2e';
const HEAD = 1;
const TAIL = 2;

/** a body from its outline seen from the side, narrower towards the roof */
class Body extends Lofter {
  lamps = [];
  /** @param {number[][]} outline [x, z] points round the side view, @param {(z: number) => number} half half the width at a height, @param {string|string[]} hexes colour of the body, or of each strip */
  hull(outline, half, hexes, flank = null) {
    const n = outline.length;
    const round = outline.reduce((sum, p, i) => sum + p[0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * p[1], 0) > 0;
    const side = round ? outline.toReversed() : outline;
    const hex = (i) => (Array.isArray(hexes) ? hexes[round ? (2 * n - 2 - i) % n : i] : hexes);
    const P = (i, s) => [side[i % n][0], s * half(side[i % n][1]), side[i % n][1]];
    for (let i = 0; i < n; i++) this.quad(P(i, -1), P(i + 1, -1), P(i + 1, 1), P(i, 1), hex(i));
    this.plate(side, half, flank || hex(0));
  }
  /** a flat shape on both sides of the body, `out` metres clear of it */
  plate(side, half, hex, out = 0) {
    const tris = THREE.ShapeUtils.triangulateShape(side.map((p) => new THREE.Vector2(...p)), []); // prettier-ignore
    for (const s of [1, -1])
      for (const t of tris) {
        const [a, b, c] = t.map((k) => [side[k][0], s * (half(side[k][1]) + out), side[k][1]]);
        const ccw = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) > 0;
        if (ccw === s < 0) this.quad(a, b, c, c, hex);
        else this.quad(a, c, b, b, hex);
      }
  }
  wheels(xs, half, r, t = 0.2) {
    for (const x of xs)
      for (const s of half ? [1, -1] : [0]) {
        const y = s * (half - t / 2);
        const n = 10;
        const at = (i, d, q = r) => [x + Math.cos((i / n) * 2 * Math.PI) * q, y + d, r + Math.sin((i / n) * 2 * Math.PI) * q];
        for (let i = 0; i < n; i++) {
          this.quad(at(i, t / 2), at(i + 1, t / 2), at(i + 1, -t / 2), at(i, -t / 2), TYRE);
          for (const e of [1, -1]) {
            const f = [at(i, (e * t) / 2), at(i, (e * t) / 2, r * 0.55), at(i + 1, (e * t) / 2, r * 0.55), at(i + 1, (e * t) / 2)];
            this.quad(...(e > 0 ? f : f.reverse()), TYRE);
            const h = [[x, y + (e * t) / 2, r], at(i, (e * t) / 2, r * 0.55), at(i + 1, (e * t) / 2, r * 0.55), at(i + 1, (e * t) / 2, r * 0.55)];
            this.quad(...(e > 0 ? [h[0], h[2], h[1], h[1]] : [h[0], h[1], h[2], h[2]]), '#8f9396');
          }
        }
      }
  }
  lamp(kind, x, y, z, w, h, hex) {
    this.mark(0);
    this.box(x, y, z - h / 2, 0.06, w, h, 0, hex);
    this.mark(kind);
  }
  /** what has been drawn since the last call is a lamp of this kind, 0 for none */
  mark(kind) {
    while (this.lamps.length < this.p.length / 3) this.lamps.push(kind);
  }
  done() {
    this.mark(0);
    const g = this.geometry();
    g.setAttribute('lamp', new THREE.Float32BufferAttribute(this.lamps, 1));
    return g;
  }
}
/** car: bonnet, windscreen, roof, back. All in metres from the front bumper */
function car({ L, W, H, bonnet, screen, roof, back, boot, low = 0.28, belt = 0.86, r = 0.3, colours, strip }) {
  const m = new Body(0, 0);
  const half = (z) => W / 2 - (z > belt ? (z - belt) * 0.24 : 0) - (z < 0.45 ? 0.04 : 0);
  const [body, top] = colours;
  const side = [[-0.08, low], [0, 0.5], [-0.06, bonnet[1] - 0.06], [-bonnet[0], belt + 0.06], [-screen, H - 0.05], [-screen - 0.25, H], [-roof, H - 0.02], [-back, belt + 0.1], [-L + 0.08, boot], [-L, 0.55], [-L + 0.08, low]].reverse(); // prettier-ignore
  const tint = side.map((_, i) => ({ 3: GLASS, 4: top, 5: top, 6: GLASS, 9: TRIM, 10: TRIM })[i] || body); // strips start at the rear bumper
  m.hull(side, half, tint, body);
  if (top !== body) m.plate([[-screen + 0.02, H - 0.06], [-screen - 0.25, H], [-roof, H - 0.02], [-roof - 0.05, H - 0.13], [-screen - 0.05, H - 0.13]], half, top, 0.012); // prettier-ignore
  const pane = [[-bonnet[0] - 0.2, belt + 0.05], [-screen - 0.08, H - 0.12], [-roof + 0.02, H - 0.12], [-back + 0.28, belt + 0.1]]; // prettier-ignore
  m.plate(pane, half, GLASS, 0.015);
  const mid = (-screen - roof) / 2;
  m.plate([[mid - 0.05, belt], [mid + 0.05, belt], [mid + 0.05, H - 0.1], [mid - 0.05, H - 0.1]], half, body, 0.022); // prettier-ignore
  if (strip) m.plate([[-0.3, 0.66], [-0.3, 0.72], [-L + 0.3, 0.72], [-L + 0.3, 0.66]], half, strip, 0.012); // prettier-ignore
  m.wheels([-0.78, -L + 0.75], W / 2 + 0.01, r);
  for (const s of [1, -1]) {
    m.box(-bonnet[0] - 0.35, s * (W / 2 + 0.08), belt + 0.06, 0.12, 0.16, 0.12, 0, body);
    m.lamp(HEAD, -0.03, s * (W / 2 - 0.24), 0.66, 0.3, 0.13, '#e8ecee');
    m.lamp(TAIL, -L + 0.04, s * (W / 2 - 0.18), 0.78, 0.22, 0.2, '#8e1512');
  }
  m.box(-0.0, 0, 0.4, 0.05, 0.5, 0.11, 0, '#d8d8d2');
  m.box(-L, 0, 0.55, 0.05, 0.5, 0.11, 0, '#d8d8d2');
  return m.done();
}
function auto() {
  const m = new Body(0, 0);
  const half = (z) => (z < 0.5 ? 0.54 : 0.65) - (z > 1.2 ? (z - 1.2) * 0.12 : 0);
  const [black, yellow] = ['#1d1e1e', '#dca817'];
  m.hull([[-2.55, 0.28], [-0.95, 0.24], [-0.92, 0.5], [-1.6, 0.52], [-1.72, 0.92], [-2.66, 0.92], [-2.68, 0.5]], half, black); // prettier-ignore
  m.hull([[-2.66, 0.92], [-1.74, 0.92], [-1.78, 1.6], [-2.56, 1.6]], half, yellow); // prettier-ignore
  m.hull([[-2.6, 1.58], [-0.66, 1.56], [-0.7, 1.68], [-1.2, 1.78], [-2.3, 1.78], [-2.56, 1.7]], half, yellow); // prettier-ignore
  m.box(-2.63, 0, 1.12, 0.04, 0.7, 0.36, 0, GLASS);
  for (const s of [1, -1]) m.bar([-0.92, s * 0.6, 0.5], [-0.78, s * 0.58, 1.58], 0.05, black);
  m.hull([[-0.95, 0.26], [-0.3, 0.4], [-0.14, 0.62], [-0.2, 0.92], [-0.48, 1.02], [-0.6, 1.02], [-0.7, 0.4]], (z) => 0.3 + z * 0.24, black); // prettier-ignore
  m.hull([[-0.56, 1.0], [-0.46, 1.0], [-0.68, 1.58], [-0.76, 1.58]], () => 0.55, GLASS); // prettier-ignore
  m.box(-2.0, 0, 0.62, 0.5, 1.1, 0.34, 0, '#46352a');
  m.box(-1.35, 0, 0.6, 0.35, 0.7, 0.22, 0, '#46352a');
  m.box(-1.3, 0, 0.8, 0.26, 0.42, 0.56, 0, '#b0aa94');
  m.box(-1.28, 0, 1.36, 0.2, 0.2, 0.22, 0, '#4b3326');
  m.wheels([-0.32], 0, 0.22, 0.12);
  m.wheels([-2.2], 0.62, 0.22, 0.12);
  m.lamp(HEAD, -0.12, 0, 0.74, 0.2, 0.18, '#eceeea');
  for (const s of [1, -1]) m.lamp(TAIL, -2.66, s * 0.5, 0.74, 0.14, 0.12, '#8e1512');
  return m.done();
}
function bike() {
  const m = new Body(0, 0);
  m.wheels([-0.32, -1.6], 0, 0.3, 0.1);
  m.box(-0.95, 0, 0.42, 0.7, 0.2, 0.3, 0, '#3a3c3e');
  m.box(-0.8, 0, 0.72, 0.46, 0.26, 0.18, 0, '#ffffff');
  m.box(-1.3, 0, 0.74, 0.66, 0.24, 0.1, 0, '#1c1c1c');
  m.box(-0.45, 0, 0.98, 0.06, 0.68, 0.05, 0, '#2a2a2a');
  m.bar([-0.32, 0, 0.3], [-0.5, 0, 1.0], 0.07, '#8b8f92');
  // the rider
  m.hull([[-1.34, 0.8], [-1.0, 0.82], [-0.92, 1.38], [-1.2, 1.4]], () => 0.2, '#ffffff'); // prettier-ignore
  for (const s of [1, -1]) {
    m.bar([-1.1, s * 0.13, 0.86], [-0.76, s * 0.2, 0.74], 0.15, '#2c3440');
    m.bar([-0.76, s * 0.2, 0.76], [-0.92, s * 0.2, 0.34], 0.12, '#2c3440');
    m.bar([-1.04, s * 0.22, 1.32], [-0.5, s * 0.3, 1.04], 0.09, '#a98a70');
  }
  m.box(-1.02, 0, 1.42, 0.27, 0.23, 0.28, 0, '#25282c');
  m.lamp(HEAD, -0.36, 0, 0.88, 0.17, 0.15, '#eceeea');
  m.lamp(TAIL, -1.78, 0, 0.8, 0.14, 0.08, '#8e1512');
  return m.done();
}
function bus() {
  const m = new Body(0, 0);
  const [L, W, H] = [11.6, 2.5, 3.1];
  const half = (z) => W / 2 - (z > 2.7 ? (z - 2.7) * 0.4 : 0);
  const red = '#b3201c';
  m.hull([[-L, 0.35], [-0.08, 0.35], [0, 1.1], [-0.12, 2.72], [-0.3, H], [-L + 0.15, H], [-L, 2.7]], half, ['#8f1916', red, GLASS, red, '#d8d4cb', red, red], red); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const x = -1.5 - i * 1.65;
    m.plate([[x, 1.35], [x, 2.35], [x - 1.5, 2.35], [x - 1.5, 1.35]], half, GLASS, 0.015); // prettier-ignore
  }
  m.plate([[-0.3, 1.1], [-0.3, 1.22], [-L + 0.2, 1.22], [-L + 0.2, 1.1]], half, '#e8c14a', 0.012); // prettier-ignore
  m.box(-0.04, 0, 2.45, 0.1, 1.9, 0.3, 0, '#1a1712');
  m.mark(0);
  m.box(0.02, 0, 2.5, 0.02, 1.7, 0.2, 0, '#ffb23a');
  m.mark(HEAD);
  m.box(-L, 0, 1.7, 0.05, 1.7, 0.8, 0, GLASS);
  m.wheels([-2.5, -8.4], W / 2 + 0.01, 0.48, 0.3);
  for (const s of [1, -1]) {
    m.lamp(HEAD, 0.0, s * 0.95, 0.78, 0.36, 0.2, '#eceeea');
    m.lamp(TAIL, -L - 0.02, s * 1.05, 0.95, 0.2, 0.34, '#8e1512');
  }
  return m.done();
}
/** lorry or small van: cab in front, load behind */
function lorry({ L, W, cab, cabH, bed, bodyH, r, wheels, load }) {
  const m = new Body(0, 0);
  const half = () => W / 2;
  m.hull([[-cab, 0.45], [-0.05, 0.42], [0, 1.0], [-0.18, cabH - 0.1], [-0.4, cabH], [-cab, cabH]], half, ['#3a3a3a', '#ffffff', GLASS, '#ffffff', '#ffffff', '#ffffff'], '#ffffff'); // prettier-ignore
  m.plate([[-0.3, 1.15], [-0.42, cabH - 0.2], [-cab + 0.25, cabH - 0.2], [-cab + 0.25, 1.15]], half, GLASS, 0.015); // prettier-ignore
  m.box((-cab - L) / 2, 0, bed - 0.2, L - cab, W * 0.5, 0.2, 0, '#2b2b2b');
  m.box((-cab - 0.12 - L) / 2, 0, bed, L - cab - 0.12, W + 0.06, bodyH, 0, load);
  m.box((-cab - 0.12 - L) / 2, 0, bed + bodyH, L - cab - 0.3, W - 0.2, 0.22, 0, '#7d7a6e');
  m.wheels(wheels, W / 2, r, 0.26);
  for (const s of [1, -1]) {
    m.lamp(HEAD, 0.0, s * (W / 2 - 0.3), 0.75, 0.26, 0.18, '#eceeea');
    m.lamp(TAIL, -L - 0.02, s * (W / 2 - 0.2), bed + 0.1, 0.2, 0.14, '#8e1512');
  }
  return m.done();
}
const SHAPES = {
  auto,
  bike,
  bus,
  taxi: () => car({ L: 3.9, W: 1.58, H: 1.56, bonnet: [0.95, 0.92], screen: 1.55, roof: 3.1, back: 3.6, boot: 0.98, colours: ['#18191a', '#e0ab12'], strip: '#e0ab12' }),
  hatch: () => car({ L: 3.8, W: 1.65, H: 1.52, bonnet: [0.95, 0.9], screen: 1.6, roof: 3.05, back: 3.62, boot: 0.95, colours: ['#ffffff', '#ffffff'] }),
  sedan: () => car({ L: 4.4, W: 1.72, H: 1.47, bonnet: [1.15, 0.86], screen: 1.9, roof: 3.05, back: 3.75, boot: 0.96, colours: ['#ffffff', '#ffffff'] }),
  suv: () =>
    car({
      L: 4.4,
      W: 1.82,
      H: 1.74,
      bonnet: [1.1, 1.06],
      screen: 1.7,
      roof: 3.9,
      back: 4.25,
      boot: 1.05,
      belt: 1.02,
      low: 0.34,
      r: 0.35,
      colours: ['#ffffff', '#ffffff'],
    }),
  tempo: () => lorry({ L: 4.6, W: 1.65, cab: 1.45, cabH: 1.85, bed: 0.7, bodyH: 0.95, r: 0.3, wheels: [-0.75, -3.6], load: '#f0eee6' }),
  truck: () => lorry({ L: 7.6, W: 2.3, cab: 1.9, cabH: 2.6, bed: 1.1, bodyH: 1.6, r: 0.46, wheels: [-1.1, -5.4, -6.5], load: '#e9dfcd' }),
};
/** paint of private cars: mostly white, silver and grey */
const PAINT = ['#e9eaea', '#e9eaea', '#e4e6e6', '#b9bdc0', '#9da2a6', '#5d6266', '#23262a', '#7c1d1f', '#223a63', '#5a4a3c', '#a3252a'];
const LORRY = ['#d4822a', '#e6d9b8', '#2f5d8f', '#e9eaea', '#c9a227'];
const FIXED = { auto: '#ffffff', taxi: '#ffffff', bus: '#ffffff' };
export const paintOf = (kind, r) =>
  FIXED[kind] || (kind === 'truck' || kind === 'tempo' ? LORRY : PAINT)[Math.floor(r * (kind === 'truck' || kind === 'tempo' ? LORRY : PAINT).length)];
export const shapeOf = (kind) => SHAPES[kind]();
