// The trees of this city: neem and mango, rain trees over the avenues, ashoka in columns, copperpod in flower, coconut palms, mangroves; bushes and grass.
// Far ones have a lumpy crown whose edge is eaten away leaf by leaf in the shader; near ones carry sprays of leaves round a dark core.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { leafTex, tuftTex, frondTex } from './textures.js';
import { rng } from './random.js';
import { U } from './uniforms.js';

/** the numbers of the kinds, as tools/city/trees.mjs writes them */
export const TREE = { ROUND: 0, PALM: 1, MANGROVE: 2, RAIN: 3, ASHOKA: 4, FLOWER: 5 };
export const NEAR_TREE = 130; // metres within which leaves are drawn one by one
const camU = { value: new THREE.Vector2(1e9, 1e9) };
const BARK = [0.13, 0.1, 0.075];
const WHITE = [0.012, 0.012];
const WIND = `vec3 ip=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;float hh=max(0.,position.y),ph=uTime*(1.3+uWet)+ip.x*.13+ip.z*.17;
  transformed.x+=(sin(ph)+.5*sin(ph*2.7+position.z*9.))*hh*hh*.012*(1.+2.*uWet);transformed.z+=cos(ph*.8+position.x*7.)*hh*hh*.009*(1.+2.*uWet);`;

/** leaves on cards: the alpha is sharpened to the size of a pixel, so that far sprays neither thin out nor sparkle */
function leaves(map, { soft = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime,uWet;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWet;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace(
        '#include <map_fragment>',
        `vec2 tx=vMapUv*256.;float lod=max(0.,.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx)))));
        vec4 lf=texture2D(map,vMapUv,-.6);bool wood=vMapUv.x<.03&&vMapUv.y<.03;
        diffuseColor.a*=wood?1.:clamp(lf.a*(1.+lod*.34),0.,1.);
        vec3 lc=wood?vec3(1.):lf.rgb;float lu=dot(lc,vec3(.3,.6,.1));
        if(!wood)lc=mix(vec3(lu),lc,.78+.1*uWet)*${soft ? 'vec3(.6,.76,.46)' : 'vec3(.78,.86,.6)'};diffuseColor.rgb*=lc;`,
      );
  };
  m.customProgramCacheKey = () => `leaves${soft}`;
  return m;
}
/** solid crowns: light and dark clumps, a ragged edge */
function crowns(hide) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uNearCam: camU });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime,uWet;uniform vec2 uNearCam;varying vec3 vLeaf;varying float vCrown;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${WIND}
        vLeaf=position*length(instanceMatrix[1].xyz)+vec3(ip.x*.37,0.,ip.z*.53);vCrown=uv.x;
        ${hide ? `if(distance(ip.xz,uNearCam)<${NEAR_TREE.toFixed(1)})transformed*=0.;` : ''}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vLeaf;varying float vCrown;uniform float uWet;
        float th(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
        float tn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(th(i),th(i+vec3(1,0,0)),f.x),mix(th(i+vec3(0,1,0)),th(i+vec3(1,1,0)),f.x),f.y),mix(mix(th(i+vec3(0,0,1)),th(i+vec3(1,0,1)),f.x),mix(th(i+vec3(0,1,1)),th(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if(vCrown>.5){float px=length(fwidth(vLeaf)),k1=1.-smoothstep(.5,1.6,px),k2=1.-smoothstep(.16,.5,px);
          float clump=mix(.5,tn(vLeaf*1.15),k1),leaf_=mix(.5,tn(vLeaf*4.6),k2);
          float rim=abs(dot(normalize(vNormal),normalize(vViewPosition)));if(k1>.05&&rim<.46*k1*(clump*.6+leaf_*.6)-.02)discard;
          diffuseColor.rgb*=(.5+.72*clump)*(.68+.62*leaf_)*(1.+.12*uWet);}`,
      );
  };
  m.customProgramCacheKey = () => `crowns${hide}`;
  return m;
}
function limb(m, a, b, r0, r1, n = 5, col = BARK) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const s = new THREE.Vector3(Math.abs(d.x) > 0.9 ? 0 : 1, Math.abs(d.x) > 0.9 ? 1 : 0, 0).cross(d).normalize();
  const t = d.clone().cross(s);
  const o = m.p.length / 3;
  for (const [c, r] of [
    [a, r0],
    [b, r1],
  ])
    // prettier-ignore
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * 2 * Math.PI;
      const k = ['x', 'y', 'z'].map((q) => s[q] * Math.cos(x) + t[q] * Math.sin(x));
      m.vert(c[0] + k[0] * r, c[1] + k[1] * r, c[2] + k[2] * r, ...k, col, ...WHITE);
    }
  for (let i = 0; i < n; i++) m.i.push(o + i, o + i + n + 2, o + i + 1, o + i, o + i + n + 1, o + i + n + 2);
}
/** one lump of a crown. @param {number[]} l middle and radii: x, y, z, across, up */
function lump(m, [x, y, z, r, up], detail, seed, base, tone) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const o = m.p.length / 3;
  for (let i = 0; i < p.count; i++) {
    const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.17 * Math.sin(a * 5 + seed) * Math.sin(b * 6 + seed * 2) + 0.1 * Math.sin(c * 9 + seed * 3 + a * 4);
    const q = [x + a * r * k, y + b * r * k, z + (c < -0.35 ? -0.35 + (c + 0.35) * 0.4 : c) * up * k];
    const light = (0.34 + 0.66 * Math.min(1, Math.max(0, (q[2] - base) / (1 - base)))) * tone;
    m.vert(...q, a, b, c * 1.2, [light * 0.105, light * 0.158, light * 0.05], 1, 0);
  }
  for (let i = 0; i < p.count; i++) m.i.push(o + i);
  g.dispose();
}
/** lumps of a crown of height 1 for each kind, and how high the trunk goes bare */
const SHAPES = {
  [TREE.ROUND]: { bare: 0.3, thick: 0.03, L: [[0.02, 0, 0.66, 0.29, 0.31], [0.17, 0.1, 0.55, 0.2, 0.19], [-0.16, 0.08, 0.6, 0.2, 0.2], [-0.02, -0.19, 0.52, 0.19, 0.18]] }, // prettier-ignore
  [TREE.RAIN]: { bare: 0.42, thick: 0.036, L: [[0, 0, 0.8, 0.36, 0.17], [0.36, 0.12, 0.7, 0.27, 0.14], [-0.33, 0.2, 0.73, 0.27, 0.14], [-0.08, -0.37, 0.69, 0.28, 0.14], [0.2, 0.4, 0.71, 0.21, 0.12]] }, // prettier-ignore
  [TREE.ASHOKA]: { bare: 0.08, thick: 0.02, L: [[0, 0, 0.32, 0.13, 0.27], [0, 0, 0.6, 0.105, 0.26], [0, 0, 0.83, 0.065, 0.18]] }, // prettier-ignore
  [TREE.FLOWER]: { bare: 0.36, thick: 0.026, L: [[0, 0, 0.72, 0.31, 0.2], [0.24, -0.08, 0.63, 0.21, 0.15], [-0.2, 0.17, 0.66, 0.22, 0.15]] }, // prettier-ignore
  [TREE.MANGROVE]: { bare: 0.2, thick: 0.02, L: [[0, 0, 0.5, 0.42, 0.42], [0.35, 0.2, 0.4, 0.3, 0.32], [-0.3, 0.25, 0.42, 0.32, 0.32]] }, // prettier-ignore
};
function wood(m, { bare, thick, L }) {
  limb(m, [0, 0, -0.06], [0.012, 0.015, bare + 0.05], thick, thick * 0.72, 6);
  for (const l of L.slice(L.length > 3 || L[0][3] > 0.2 ? 0 : 9)) limb(m, [0.012, 0.015, bare], [l[0] * 0.8, l[1] * 0.8, l[2]], thick * 0.5, thick * 0.2, 4);
}
function farGeo(kind) {
  const m = new Mesher();
  const S = SHAPES[kind];
  limb(m, [0, 0, -0.06], [0.01, 0.01, S.bare + 0.12], S.thick, S.thick * 0.7, 4);
  S.L.forEach((l, i) => lump(m, l, i ? 0 : 1, kind * 3 + i, S.bare * 0.8, 1));
  return m.geometry();
}
function card(m, p, c, r, R, col) {
  const [a, b] = [R() * 6.28, (R() - 0.5) * 2.2];
  const u = [Math.cos(a), Math.sin(a), 0];
  const v = [-Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), Math.cos(b)];
  const n = [p[0] - c[0], p[1] - c[1], (p[2] - c[2]) * 1.1 + r * 0.25];
  const l = Math.hypot(...n) || 1;
  const q = [[-1, -1, 0, 0.04], [1, -1, 1, 0.04], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([i, j, s, t]) => m.vert(...[0, 1, 2].map((k) => p[k] + (u[k] * i + v[k] * j) * r), n[0] / l, n[1] / l, n[2] / l, col, s, t)); // prettier-ignore
  m.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
}
/** sprays of leaves over the lumps; the dark cores are a mesh of their own */
function nearGeo(kind, cards) {
  const [m, core] = [new Mesher(), new Mesher()];
  const S = SHAPES[kind];
  const R = rng(7 + kind * 13);
  wood(core, S);
  S.L.forEach((l, i) => lump(core, [l[0], l[1], l[2], l[3] * 0.8, l[4] * 0.8], 1, kind * 3 + i, S.bare * 0.8, 0.5));
  const share = S.L.map((l) => l[3] * (l[3] + l[4]));
  const sum = share.reduce((a, b) => a + b);
  S.L.forEach((l, j) => {
    for (let i = 0; i < (cards * share[j]) / sum; i++) {
      const [a, z] = [R() * 6.28, R() * 1.7 - 0.7];
      const q = Math.sqrt(1 - z * z);
      const k = 0.84 + R() * 0.2;
      const p = [l[0] + Math.cos(a) * q * l[3] * k, l[1] + Math.sin(a) * q * l[3] * k, l[2] + z * l[4] * k];
      const s = Math.max(0.36, Math.min(1.05, 0.42 + (p[2] - S.bare) * 0.95)) * (0.8 + R() * 0.4);
      const bloom = kind === TREE.FLOWER && z > 0.2 && R() < 0.42;
      card(m, p, [0, 0, S.bare], kind === TREE.ASHOKA ? 0.06 : 0.085, R, bloom ? [s * 3.2, s * 1.9, s * 0.35] : [s * (0.8 + R() * 0.3), s, s * 0.75]);
    }
  });
  return [m.geometry(), core.geometry()];
}
/** a leaning trunk with rings, some twenty fronds that arch over, and the nuts */
function palmGeo(fine) {
  const m = new Mesher();
  const G = [0.3, 0.26, 0.2];
  limb(m, [0, 0, -0.04], [0.05, 0.02, 0.5], 0.02, 0.014, fine ? 7 : 4, G);
  limb(m, [0.05, 0.02, 0.5], [0.07, 0.03, 0.93], 0.014, 0.011, fine ? 7 : 4, G);
  const n = fine ? 18 : 12;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const up = 0.24 - (i / n) * 0.42;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const P = [[0, 0.93], [0.12, 0.97 + up * 0.6], [0.25, 0.94 + up * 0.95], [0.35, 0.85 + up], [0.42, 0.71 + up * 0.9]]; // prettier-ignore
    const tone = fine ? 0.75 + (i % 5) * 0.08 : 0.8;
    const q = (j, e) =>
      m.vert(
        0.07 + P[j][0] * c - s * 0.058 * e,
        0.03 + P[j][0] * s + c * 0.058 * e,
        P[j][1] - Math.abs(e) * 0.045,
        c * 0.3,
        s * 0.3,
        0.9,
        [tone * 0.9, tone, tone * 0.8],
        0.05 + j * 0.23,
        0.5 + e * 0.48,
      );
    for (let k = 0; k < 4; k++)
      for (const e of [-1, 0]) {
        const [A, B, C, D] = [q(k, e), q(k + 1, e), q(k + 1, e + 1), q(k, e + 1)];
        m.i.push(A, B, C, A, C, D);
      }
  }
  if (fine)
    for (let i = 0; i < 6; i++)
      limb(
        m,
        [0.07 + Math.cos(i) * 0.02, 0.03 + Math.sin(i) * 0.02, 0.93],
        [0.07 + Math.cos(i) * 0.03, 0.03 + Math.sin(i) * 0.03, 0.895],
        0.008,
        0.012,
        5,
        [0.2, 0.17, 0.06],
      );
  return m.geometry();
}
function bushGeo() {
  const m = new Mesher();
  const R = rng(91);
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.28;
    const r = Math.sqrt(R()) * 0.62;
    const z = 0.12 + R() * 0.62 * (1 - r * 0.5);
    const s = 0.42 + z * 0.7;
    card(m, [Math.cos(a) * r, Math.sin(a) * r, z], [0, 0, 0.1], 0.27, R, [s, s, s * 0.8]);
  }
  return m.geometry();
}
function tuftGeo() {
  const m = new Mesher();
  for (let i = 0; i < 3; i++) {
    const [c, s] = [Math.cos(i * 1.05) * 0.5, Math.sin(i * 1.05) * 0.5];
    const q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([e, h]) => m.vert(c * e, s * e, h * 0.9, 0, 0.25 * h, 1, h ? [1, 1, 1] : [0.5, 0.5, 0.45], (e + 1) / 2, h * 0.97)); // prettier-ignore
    m.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  return m.geometry();
}
const KINDS = Object.keys(SHAPES).map(Number);
let far = null;
const near = new Map(); // by the number of leaves
/** what every tile of the city plants */
export function farTrees() {
  return (far ||= { mat: crowns(true), palmMat: leaves(frondTex()), geo: { ...Object.fromEntries(KINDS.map((k) => [k, farGeo(k)])), [TREE.PALM]: palmGeo(false) } });
}
/** what stands within NEAR_TREE metres: lists of [geometry, material] for each kind */
export function nearTrees(cards) {
  if (near.has(cards)) return near.get(cards);
  const [leaf, core, frond] = [leaves(leafTex()), crowns(false), leaves(frondTex())];
  const all = { [TREE.PALM]: [[palmGeo(true), frond]], bush: [[bushGeo(), leaf]], tuft: [[tuftGeo(), leaves(tuftTex(), { soft: true })]] };
  for (const k of KINDS) {
    const [a, b] = nearGeo(k, k === TREE.RAIN ? cards * 1.4 : cards);
    all[k] = [[b, core], [a, leaf]]; // prettier-ignore
  }
  near.set(cards, all);
  return all;
}
/** moves the circle within which the far trees step aside */
export const lookFrom = (x, y) => camU.value.set(x, -y);

/** the kind of tree i of a tile's list; unnamed ones are mixed by place */
export function kindOf(t, i) {
  if (t[i + 4]) return t[i + 4];
  const k = (t[i] * 7 + t[i + 1] * 3) % 20;
  return k < 13 ? TREE.ROUND : k < 17 ? TREE.RAIN : k < 19 ? TREE.FLOWER : TREE.ASHOKA;
}
const [Q, UP, P3, S3] = [new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
/** @returns {THREE.Matrix4} place and size in the space of its tile */
export function place(t, i, M) {
  const k = kindOf(t, i);
  const h = (t[i + 3] / 10) * (k === TREE.PALM ? 1.3 : k === TREE.RAIN ? 1.25 : 1.12);
  const s = h * (k === TREE.PALM ? 0.92 : 0.86 + (t[i] % 7) / 22);
  Q.setFromAxisAngle(UP, t[i] * 0.37);
  return M.compose(P3.set(t[i] / 10, t[i + 2] / 10, -t[i + 1] / 10), Q, S3.set(s, h, s));
}
/** neem and tamarind are paler and yellower than mango and rain tree */
export function tint(t, i, c) {
  const v = 0.8 + (t[i + 1] % 11) / 26;
  const dry = (t[i] % 7) / 7;
  return c.setRGB(v * (0.86 + 0.42 * dry), v, v * (0.95 - 0.28 * dry));
}
