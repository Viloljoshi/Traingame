// Leaf-by-leaf trees near the camera, lighter ones further off, bushes and grass beside the line.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { leafTex, tuftTex, frondTex } from './textures.js';
import { U } from './env.js';

export const NEAR_TREE = 210;
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const camU = { value: new THREE.Vector2(1e9, 1e9) };
const WHITE = [0.012, 0.012];

function material(map, { hide = false, sway = 1, soft = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.uniforms.uWet = U.uWet;
    s.uniforms.uNearCam = camU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWet;uniform vec2 uNearCam;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec3 ip=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz; float hh=max(0.,position.y); float ph=uTime*(1.3+uWet)+ip.x*.13+ip.z*.17;
      transformed.x+=(sin(ph)+.5*sin(ph*2.7+position.z*9.))*hh*hh*${(0.012 * sway).toFixed(4)}*(1.+2.*uWet); transformed.z+=cos(ph*.8+position.x*7.)*hh*hh*${(0.009 * sway).toFixed(4)}*(1.+2.*uWet);
      ${hide ? `if(distance(ip.xz,uNearCam)<${NEAR_TREE.toFixed(1)}) transformed*=0.;` : ''}`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
    );
    // the leaf pictures are brighter than any real leaf: dull, dusty green in the dry months, deeper after rain
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;').replace(
      '#include <map_fragment>',
      `#include <map_fragment>
        float lu=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vec3(lu),diffuseColor.rgb,${soft ? '.62' : '.66'}+.1*uWet)*${soft ? 'vec3(.58,.76,.46)' : 'vec3(.74,.7,.6)'};`,
    );
  };
  m.customProgramCacheKey = () => `leaf${hide}${sway}${soft}`;
  return m;
}
/** one leafy card, lit as if part of the crown it belongs to */
function card(m, p, c, r, R, col, uv) {
  const a = R() * 6.28,
    b = (R() - 0.5) * 2.2,
    u = [Math.cos(a), Math.sin(a), 0],
    v = [-Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), Math.cos(b)],
    n = [p[0] - c[0], p[1] - c[1], (p[2] - c[2]) * 1.1 + r * 0.25],
    l = Math.hypot(...n) || 1,
    T = uv || [
      [0, 0.04],
      [1, 0.04],
      [1, 1],
      [0, 1],
    ];
  const q = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j], k) =>
    m.vert(p[0] + (u[0] * i + v[0] * j) * r, p[1] + (u[1] * i + v[1] * j) * r, p[2] + (u[2] * i + v[2] * j) * r, n[0] / l, n[1] / l, n[2] / l, col, ...T[k]),
  );
  m.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
}
function limb(m, a, b, r0, r1, col, n = 6) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
    s = new THREE.Vector3(1, 0, 0).cross(d);
  if (s.length() < 0.1) s.set(0, 1, 0).cross(d);
  s.normalize();
  const t = d.clone().cross(s),
    R = [];
  for (const [o, r] of [
    [a, r0],
    [b, r1],
  ])
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * 6.2832,
        k = [s.x * Math.cos(x) + t.x * Math.sin(x), s.y * Math.cos(x) + t.y * Math.sin(x), s.z * Math.cos(x) + t.z * Math.sin(x)];
      R.push(m.vert(o[0] + k[0] * r, o[1] + k[1] * r, o[2] + k[2] * r, ...k, col, ...WHITE));
    }
  for (let i = 0; i < n; i++) m.i.push(R[i], R[i + n + 2], R[i + 1], R[i], R[i + n + 1], R[i + n + 2]);
}
/** unit-height tree: shape 0 round (mango, neem), 1 spreading (rain tree), 2 tall and thin (ashoka) */
function treeGeo(shape, cards, seed) {
  const m = new Mesher(),
    R = rnd(seed),
    bark = shape === 1 ? [0.2, 0.15, 0.11] : [0.17, 0.125, 0.085],
    top = [0.3, 0.42, 0.34][shape];
  limb(m, [0, 0, -0.06], [0.015, 0.02, top], 0.034, 0.024, bark, 7);
  const L =
    shape === 2
      ? [
          [0, 0, 0.45, 0.1, 0.2],
          [0, 0, 0.72, 0.085, 0.24],
        ]
      : Array.from({ length: shape ? 8 : 7 }, (_, i) => {
          const a = i * 2.4 + R(),
            k = i === 0 ? 0 : (shape ? 0.3 : 0.2) * (0.75 + R() * 0.5);
          return [
            Math.cos(a) * k,
            Math.sin(a) * k,
            (shape ? 0.68 : 0.62) + (i === 0 ? 0.14 : (R() - 0.45) * (shape ? 0.16 : 0.3)),
            shape ? 0.19 : 0.185,
            shape ? 0.13 : 0.165,
          ];
        });
  for (const l of L) if (shape < 2) limb(m, [0.015, 0.02, top - 0.03], [l[0] * 0.8, l[1] * 0.8, l[2] - 0.02], 0.017, 0.006, bark, 5);
  const c = [0, 0, shape ? 0.6 : 0.56];
  for (let i = 0; i < cards; i++) {
    const l = L[i % L.length],
      a = R() * 6.28,
      z = R() * 2 - 1,
      q = Math.sqrt(1 - z * z),
      k = 0.55 + 0.45 * Math.sqrt(R()),
      p = [l[0] + Math.cos(a) * q * l[3] * k, l[1] + Math.sin(a) * q * l[3] * k, l[2] + z * l[4] * k],
      s = Math.max(0.42, Math.min(1, 0.5 + (p[2] - c[2]) * 1.4 + Math.hypot(p[0], p[1]) * 0.7)) * (0.85 + R() * 0.3);
    card(m, p, c, (cards > 90 ? 0.082 : 0.135) * (shape === 2 ? 0.75 : 1), R, [s * (0.85 + R() * 0.35), s, s * 0.8]);
  }
  return m.geometry();
}
/** low, dense crown on stilt roots, as it stands in the creeks */
function mangroveGeo(cards) {
  const m = new Mesher(),
    R = rnd(57);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.16 + (i % 3) * 0.09;
    limb(m, [Math.cos(a) * r, Math.sin(a) * r, -0.12], [Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, 0.36], 0.013, 0.017, [0.16, 0.13, 0.1], 4);
  }
  for (let i = 0; i < cards; i++) {
    const a = R() * 6.28,
      r = Math.sqrt(R()) * 0.62,
      z = 0.3 + (0.62 - r * 0.5) * Math.sqrt(R()),
      s = 0.45 + z * 0.55;
    card(m, [Math.cos(a) * r, Math.sin(a) * r, z], [0, 0, 0.25], cards > 60 ? 0.15 : 0.22, R, [s * 0.8, s * 0.95, s * 0.72]);
  }
  return m.geometry();
}
function palmGeo() {
  const m = new Mesher(),
    b = [0.36, 0.31, 0.24];
  limb(m, [0, 0, -0.04], [0.035, 0.01, 0.45], 0.019, 0.014, b, 7);
  limb(m, [0.035, 0.01, 0.45], [0.03, 0.03, 0.95], 0.014, 0.011, b, 7);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      el = i < 7 ? 0.08 : -0.02,
      c = Math.cos(a),
      s = Math.sin(a),
      P = [
        [0, 0.94],
        [0.1, 0.99 + el],
        [0.21, 0.97 + el],
        [0.31, 0.87 + el * 0.6],
        [0.36, 0.75 + el * 0.4],
      ],
      w = 0.07,
      q = (j, e) =>
        m.vert(
          0.03 + P[j][0] * c - s * w * e,
          0.03 + P[j][0] * s + c * w * e,
          P[j][1] - Math.abs(e) * 0.025,
          c * 0.3,
          s * 0.3,
          0.9,
          [0.9, 1, 0.85],
          j / 4,
          0.5 + e * 0.5,
        );
    for (let k = 0; k < 4; k++)
      for (const e of [-1, 0]) {
        const A = q(k, e),
          B = q(k + 1, e),
          C = q(k + 1, e + 1),
          D = q(k, e + 1);
        m.i.push(A, B, C, A, C, D);
      }
  }
  return m.geometry();
}
function bushGeo() {
  const m = new Mesher(),
    R = rnd(91);
  for (let i = 0; i < 54; i++) {
    const a = R() * 6.28,
      r = Math.sqrt(R()) * 0.75,
      z = 0.1 + R() * 0.75 * (1 - r * 0.6),
      s = 0.5 + z * 0.6;
    card(m, [Math.cos(a) * r, Math.sin(a) * r, z], [0, 0, 0.1], 0.3, R, [s, s, s * 0.8]);
  }
  return m.geometry();
}
function tuftGeo() {
  const m = new Mesher();
  for (let i = 0; i < 3; i++) {
    const a = i * 1.05,
      c = Math.cos(a) * 0.5,
      s = Math.sin(a) * 0.5,
      q = [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ].map(([e, h]) => m.vert(c * e, s * e, h * 0.9, 0, 0.25 * h, 1, h ? [1, 1, 1] : [0.5, 0.5, 0.45], (e + 1) / 2, h * 0.97));
    m.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  return m.geometry();
}

export class Foliage {
  constructor(scene, tiles, lines, quality) {
    Object.assign(this, { scene, tiles, lines, q: quality });
    const hi = quality !== 'low';
    this.cells = new Map();
    this.at = null;
    this.matN = material(leafTex());
    const mk = (g, mat, n, sh) => {
      const x = new THREE.InstancedMesh(g, mat, n);
      x.count = 0;
      x.frustumCulled = false;
      x.castShadow = sh;
      x.receiveShadow = true;
      x.setColorAt(0, new THREE.Color(1, 1, 1));
      scene.add(x);
      return x;
    };
    this.near = [0, 1, 2].map((s) => mk(treeGeo(s, hi ? 260 : 120, 7 + s * 13), this.matN, 420, true));
    this.mangrove = mk(mangroveGeo(hi ? 110 : 60), this.matN, 700, true);
    this.palm = mk(palmGeo(), material(frondTex()), 260, true);
    this.bush = mk(bushGeo(), this.matN, 1400, true);
    this.grass = mk(tuftGeo(), material(tuftTex(), { sway: 6, soft: true }), hi ? 26000 : 6000, false);
    this.GR = hi ? 78 : 40;
    this.BR = 190;
  }
  update(x, y) {
    if (this.at && Math.hypot(this.at[0] - x, this.at[1] - y) < 9 && this.at[2] === this.tiles.live.size) return;
    this.at = [x, y, this.tiles.live.size];
    camU.value.set(x, -y);
    this.trees(x, y);
    this.undergrowth(x, y);
  }
  trees(x, y) {
    const n = [0, 0, 0],
      M = new THREE.Matrix4(),
      c = new THREE.Color();
    let [np, nm] = [0, 0];
    for (const g of this.tiles.live.values()) {
      const t = g.userData.t,
        X = g.userData.X,
        Y = g.userData.Y;
      if (x < X - 220 || x > X + 1220 || y < Y - 220 || y > Y + 1220) continue;
      for (let i = 0; i < t.length; i += 5) {
        const px = X + t[i] / 10,
          py = Y + t[i + 1] / 10;
        if (Math.hypot(px - x, py - y) >= NEAR_TREE) continue;
        const p = place(t, i, M);
        p.elements[12] += X;
        p.elements[14] -= Y;
        const k = kindOf(t, i),
          m = k === PALM ? this.palm : k === MANGROVE ? this.mangrove : this.near[k],
          at = k === PALM ? np++ : k === MANGROVE ? nm++ : n[k]++;
        if (at >= m.instanceMatrix.count) continue;
        m.setMatrixAt(at, p);
        m.setColorAt(at, tint(t, i, c));
      }
    }
    for (const [m, k] of [...this.near.map((m, i) => [m, n[i]]), [this.palm, np], [this.mangrove, nm]]) this.commit(m, k);
  }
  commit(m, n) {
    m.count = Math.min(n, m.instanceMatrix.count);
    for (const a of [m.instanceMatrix, m.instanceColor]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, m.count * a.itemSize); // send only what is drawn
    }
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor.needsUpdate = true;
  }
  undergrowth(x, y) {
    const C = 14,
      r = Math.ceil(this.BR / C),
      ci = Math.floor(x / C),
      cj = Math.floor(y / C),
      want = new Set();
    let ng = 0,
      nb = 0;
    const M = new THREE.Matrix4(),
      c = new THREE.Color();
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const d = Math.hypot(i, j) * C;
        if (d > this.BR) continue;
        const k = ci + i + ',' + (cj + j);
        want.add(k);
        let e = this.cells.get(k);
        if (!e) {
          e = this.cell(ci + i, cj + j, C);
          if (!e) continue;
          this.cells.set(k, e);
        }
        for (const b of e.b)
          if (nb < 1400) {
            M.makeRotationY(b[3]);
            M.scale(new THREE.Vector3(b[4], b[4] * b[5], b[4]));
            M.setPosition(b[0], b[2], -b[1]);
            this.bush.setMatrixAt(nb, M);
            this.bush.setColorAt(nb++, c.setRGB(b[6], 1, 0.8));
          }
        if (d < this.GR)
          for (const b of e.g)
            if (ng < this.grass.instanceMatrix.count) {
              M.makeRotationY(b[3]);
              M.scale(new THREE.Vector3(b[4], b[4] * b[5], b[4]));
              M.setPosition(b[0], b[2], -b[1]);
              this.grass.setMatrixAt(ng, M);
              this.grass.setColorAt(ng++, c.setRGB(b[6], 0.95, 0.8));
            }
      }
    for (const k of this.cells.keys()) if (!want.has(k)) this.cells.delete(k);
    this.commit(this.bush, nb);
    this.commit(this.grass, ng);
  }
  /** plants for one square of ground, kept clear of tracks, platforms, roads and buildings */
  cell(i, j, C) {
    const x0 = i * C,
      y0 = j * C,
      T = this.tiles;
    if (!T.live.has(Math.floor(x0 / 1000) + '_' + Math.floor(y0 / 1000))) return null;
    const R = rnd((Math.abs(i * 7919 + j * 104729) % 2147483000) + 1),
      near = [];
    let dmin = 1e9;
    for (const l of this.lines) {
      const q = l.project(x0 + C / 2, y0 + C / 2);
      dmin = Math.min(dmin, q.d);
      if (q.d < 40) {
        const p = l.at(q.s, {});
        let pf = 0;
        for (const [, s] of l.stations) if (Math.abs(s - q.s) < 168) pf = 1;
        near.push([p.x, p.y, p.tx, p.ty, pf]);
      }
    }
    const clear = (x, y, m) => {
        for (const [px, py, tx, ty, pf] of near) if (Math.abs((x - px) * ty - (y - py) * tx) < (pf ? 12 : 3.1) + m) return false;
        return T.free(x, y);
      },
      g = [],
      b = [];
    const lush = U.uWet.value ? 1 : 0.6,
      patch = Math.sin(i * 0.9) * Math.cos(j * 0.7) + Math.sin(i * 0.31 + j * 0.47),
      dens = Math.max(0.12, 0.55 + patch * 0.35) * (dmin < 60 ? 1 : 0.7);
    for (let k = 0; k < 150 * dens * lush * 1.3; k++) {
      const x = x0 + R() * C,
        y = y0 + R() * C;
      if (clear(x, y, 0.1)) g.push([x, y, T.height(x, y) - 0.05, R() * 6.3, 0.45 + R() * 0.75, 0.55 + R() * 0.7, 0.85 + R() * 0.4]);
    }
    const nb = dmin < 34 ? 2.6 * dens : dmin < 120 ? 0.9 * dens : 0.35;
    for (let k = 0; k < Math.floor(nb + R()); k++) {
      const x = x0 + R() * C,
        y = y0 + R() * C;
      if (clear(x, y, 1.5)) b.push([x, y, T.height(x, y) - 0.12, R() * 6.3, 0.7 + R() * 1.3, 0.7 + R() * 0.6, 0.8 + R() * 0.45]);
    }
    return { g, b };
  }
  dispose() {
    for (const m of [...this.near, this.palm, this.mangrove, this.bush, this.grass]) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
  }
}
const Q = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  P3 = new THREE.Vector3(),
  S3 = new THREE.Vector3();
export const PALM = 3;
export const MANGROVE = 4;
export const kindOf = (t, i) => {
  if (t[i + 4]) return t[i + 4] === 1 ? PALM : MANGROVE;
  const k = (t[i] * 7 + t[i + 1] * 3) % 10;
  return k < 6 ? 0 : k < 9 ? 1 : 2;
};
export function place(t, i, M) {
  const palm = t[i + 4] === 1,
    h = (t[i + 3] / 10) * (palm ? 1.35 : 1.15),
    s = palm ? h * 0.95 : h * (t[i + 4] === 2 ? 1.35 : 0.9 + (t[i] % 7) / 16);
  Q.setFromAxisAngle(UP, t[i] * 0.37);
  return M.compose(P3.set(t[i] / 10, t[i + 2] / 10, -t[i + 1] / 10), Q, S3.set(s, h, s));
}
export function tint(t, i, c) {
  const v = 0.7 + (t[i + 1] % 11) / 26;
  const dry = (t[i] % 7) / 7; // neem and tamarind are paler and yellower than mango and rain tree
  return c.setRGB(v * (0.84 + 0.34 * dry), v, v * (0.92 - 0.24 * dry));
}
let far = null;
/** the light version used by every scenery tile */
export function farTrees() {
  return (far ||= {
    geo: [0, 1, 2].map((s) => treeGeo(s, 42, 7 + s * 13)),
    palm: palmGeo(),
    mangrove: mangroveGeo(26),
    mat: material(leafTex(), { hide: true }),
    palmMat: material(frondTex(), { hide: true }),
  });
}
