// Rivers, creeks and tanks of one tile: the bed and banks they cut into the ground, and their surface.
// A row of the tile data is [width, x, y, z, x, y, z, ...] in tenths of a metre; width 0 means the points are the outline of the water.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { U } from './uniforms.js';

const RIM = 14; // metres beyond the edge of the water within which the bank is shaped
const BANK = 0.55; // rise of the bank for each metre away from the water
const DEEP = 2.4;
const TIDE = 0.4; // water lower than this belongs to the sea, which has a surface of its own
const DRY = 99;

const read = (row) => {
  const P = [];
  for (let i = 1; i < row.length; i += 3) P.push([row[i] / 10, row[i + 1] / 10, row[i + 2] / 10]);
  return P;
};
/**
 * Distance to the edge of the water (negative in it) and height of its surface, on a grid over the tile.
 * @param {number[][]} rows @param {number} n points along each side @param {number} step metres between them
 * @returns {{s: Float32Array, l: Float32Array, n: number, step: number} | null}
 */
export function waterField(rows, n, step) {
  if (!rows.length) return null;
  const f = { s: new Float32Array(n * n).fill(DRY), l: new Float32Array(n * n), n, step };
  for (const row of rows) {
    const P = read(row);
    if (row[0]) for (let i = 1; i < P.length; i++) edge(f, P[i - 1], P[i], row[0] / 20, false);
    else pool(f, P);
  }
  return f;
}
/** marks the grid round one piece of river, or (rim) round one piece of shore */
function edge({ s, l, n, step }, a, b, half, rim) {
  const r = half + RIM;
  const at = (v) => Math.max(0, Math.min(n - 1, v));
  const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
  const uu = ux * ux + uy * uy || 1;
  for (let j = at(Math.ceil((Math.min(a[1], b[1]) - r) / step)); j <= at(Math.floor((Math.max(a[1], b[1]) + r) / step)); j++)
    for (let i = at(Math.ceil((Math.min(a[0], b[0]) - r) / step)); i <= at(Math.floor((Math.max(a[0], b[0]) + r) / step)); i++) {
      const t = Math.max(0, Math.min(1, ((i * step - a[0]) * ux + (j * step - a[1]) * uy) / uu));
      const d = Math.hypot(a[0] + ux * t - i * step, a[1] + uy * t - j * step) - half;
      const k = j * n + i;
      if (d > RIM || (rim ? d >= Math.abs(s[k]) : d >= s[k])) continue;
      s[k] = rim && s[k] < 0 ? -d : d;
      l[k] = a[2] + (b[2] - a[2]) * t;
    }
}
function pool(f, P) {
  const { s, l, n, step } = f;
  for (let j = 0; j < n; j++) {
    const y = j * step + 1e-3;
    const X = [];
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length];
      if (a[1] > y === b[1] > y) return;
      const t = (y - a[1]) / (b[1] - a[1]);
      X.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]);
    });
    X.sort((p, q) => p[0] - q[0]);
    for (let k = 0; k + 1 < X.length; k += 2)
      for (let i = Math.max(0, Math.ceil(X[k][0] / step)); i <= Math.min(n - 1, Math.floor(X[k + 1][0] / step)); i++) {
        const t = (i * step - X[k][0]) / (X[k + 1][0] - X[k][0] || 1);
        s[j * n + i] = Math.min(s[j * n + i], -RIM);
        l[j * n + i] = X[k][1] + (X[k + 1][1] - X[k][1]) * t;
      }
  }
  P.forEach((a, i) => edge(f, a, P[(i + 1) % P.length], 0, true));
}
/** the ground `s` metres from the edge of water that stands at height `l` */
export function bank(natural, s, l) {
  if (s >= RIM) return natural;
  if (s < 0) return Math.min(natural, l - Math.min(DEEP, 0.35 - s * 0.35));
  const rise = l + 0.08 + s * BANK;
  const levee = l < TIDE ? natural : Math.max(natural, l + 0.35 - Math.max(0, s - 6) * 0.4); // the height map is coarse: banks are never below their river
  return Math.min(levee, rise);
}
/** the ground at (u, v) metres into the tile */
export function bankAt(f, natural, u, v) {
  if (!f) return natural;
  const i = Math.max(0, Math.min(f.n - 2, (u / f.step) | 0));
  const j = Math.max(0, Math.min(f.n - 2, (v / f.step) | 0));
  const [p, q] = [u / f.step - i, v / f.step - j];
  const at = (a, b) => (j + b) * f.n + i + a;
  const s = (f.s[at(0, 0)] * (1 - p) + f.s[at(1, 0)] * p) * (1 - q) + (f.s[at(0, 1)] * (1 - p) + f.s[at(1, 1)] * p) * q;
  const best = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)].reduce((m, k) => (f.s[k] < f.s[m] ? k : m));
  return bank(natural, s, f.l[best]);
}
/** does water shape the ground in the square between two grid points */
export function wetBetween(f, i0, j0, i1, j1) {
  if (!f) return false;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (f.s[j * f.n + i] < RIM) return true;
  return false;
}
/** murky and calm, the sky in it at a low angle; ripples fade with distance so that they never glitter */
export function waterMaterial(sky) {
  const m = new THREE.MeshPhongMaterial({ color: '#4d5642', shininess: 90, specular: '#6f7268' });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uSkyC: sky });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vW;uniform float uTime,uWet;uniform vec3 uSkyC;
        vec2 wave(vec2 p,float t){return vec2(sin(p.x*.9+p.y*.35+t*1.1)+.6*sin(p.x*2.3-p.y*1.1+t*1.5),cos(p.y*1.1-p.x*.4+t*.9)+.6*cos(p.y*2.1+p.x*1.3-t*1.3));}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 wp=mod(vW,1256.637);float calm=1.-smoothstep(30.,420.,vFogDepth);
        vec2 wv=wave(wp,uTime)*.028*calm*(1.+uWet);normal=normalize(normal+(viewMatrix*vec4(wv.x,0.,wv.y,0.)).xyz);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float gl=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.2);
        float mud=.5+.5*sin(vW.x*.021+sin(vW.y*.017)*2.);
        outgoingLight=mix(outgoingLight*mix(vec3(1.),vec3(1.16,1.05,.86),mud*(.5+.5*uWet)),uSkyC*vec3(.86,.9,.92),.1+.74*gl);
        #include <opaque_fragment>`,
      );
  };
  return m;
}
/** @returns {Mesher} the surface of all water in the tile that is not simply the sea */
export function surface(rows, X, Y) {
  const m = new Mesher(X, Y);
  for (const row of rows) {
    const P = read(row).map(([x, y, z]) => [x + X, y + Y, z]);
    if (P.every((p) => p[2] < TIDE)) continue;
    if (row[0]) ribbon(m, P, row[0] / 20);
    else sheet(m, P);
  }
  return m;
}
function ribbon(m, P, half) {
  const S = P.map((p, i) => {
    const [a, b] = [P[Math.max(0, i - 1)], P[Math.min(P.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: p[0], y: p[1], z: p[2], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l };
  });
  m.sweep(
    S,
    [
      [-half - 1.2, 0],
      [half + 1.2, 0],
    ],
    '#ffffff',
  );
}
function sheet(m, P) {
  const at = P.map((p) => m.vert(p[0], p[1], p[2], 0, 0, 1, [1, 1, 1]));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(
    P.map((p) => new THREE.Vector2(p[0], p[1])),
    [],
  )) {
    const up = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) > (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
    m.i.push(at[a], at[up ? b : c], at[up ? c : b]);
  }
}
