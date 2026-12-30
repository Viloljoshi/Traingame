// Collects many small solid-coloured shapes into one draw call.
// Input is in map space (x east, y north, z up); output is three.js space (X east, Y up, Z south), relative to an origin.
import * as THREE from 'three';

const tmpColor = new THREE.Color();
const cache = new Map();
const rgb = (hex) => {
  let c = cache.get(hex);
  if (!c) cache.set(hex, (c = tmpColor.set(hex).toArray()));
  return c;
};

export class Mesher {
  constructor(ox = 0, oy = 0, oz = 0) {
    Object.assign(this, { ox, oy, oz, p: [], n: [], c: [], u: [], i: [] });
  }
  get empty() {
    return !this.i.length;
  }
  vert(x, y, z, nx, ny, nz, col, u = 0, v = 0) {
    this.p.push(x - this.ox, z - this.oz, -(y - this.oy));
    this.n.push(nx, nz, -ny);
    this.c.push(col[0], col[1], col[2]);
    this.u.push(u, v);
    return this.p.length / 3 - 1;
  }
  /** quad with corners in order; normal from the first three */
  quad(a, b, c, d, hex, uv) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const m = Math.hypot(nx, ny, nz) || 1;
    nx /= m;
    ny /= m;
    nz /= m;
    const col = rgb(hex),
      t = uv || [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
    const k = [a, b, c, d].map((q, i) => this.vert(q[0], q[1], q[2], nx, ny, nz, col, t[i][0], t[i][1]));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  /** box centred on (x,y), standing on z; l along yaw, w across */
  box(x, y, z, l, w, h, yaw, hex) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      q = (a, b, e) => [x + (a * l * c - b * w * s) / 2, y + (a * l * s + b * w * c) / 2, z + e];
    const A = q(-1, -1, 0),
      B = q(1, -1, 0),
      C = q(1, 1, 0),
      D = q(-1, 1, 0),
      E = q(-1, -1, h),
      F = q(1, -1, h),
      G = q(1, 1, h),
      H = q(-1, 1, h);
    this.quad(A, B, F, E, hex);
    this.quad(B, C, G, F, hex);
    this.quad(C, D, H, G, hex);
    this.quad(D, A, E, H, hex);
    this.quad(E, F, G, H, hex);
    this.quad(D, C, B, A, hex);
  }
  /** square bar between two points */
  bar(a, b, t, hex) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      m = Math.hypot(dx, dy, dz) || 1,
      k = [dx / m, dy / m, dz / m];
    const up = Math.abs(k[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    let s = [k[1] * up[2] - k[2] * up[1], k[2] * up[0] - k[0] * up[2], k[0] * up[1] - k[1] * up[0]];
    const sm = Math.hypot(...s);
    s = s.map((v) => ((v / sm) * t) / 2);
    const r = [s[1] * k[2] - s[2] * k[1], s[2] * k[0] - s[0] * k[2], s[0] * k[1] - s[1] * k[0]];
    const at = (o, i, j) => [o[0] + s[0] * i + r[0] * j, o[1] + s[1] * i + r[1] * j, o[2] + s[2] * i + r[2] * j];
    const C = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [C[i], C[(i + 1) % 4]];
      this.quad(at(a, ...q), at(a, ...p), at(b, ...p), at(b, ...q), hex);
    }
  }
  /** sweep an open profile [[offset right, height], ...] along samples {x,y,z,tx,ty,d} */
  sweep(S, prof, hex, uLen = 1) {
    const hexes = Array.isArray(hex) ? hex : null;
    for (let k = 0; k + 1 < prof.length; k++) {
      const [o0, h0] = prof[k],
        [o1, h1] = prof[k + 1],
        dl = Math.hypot(o1 - o0, h1 - h0) || 1,
        no = -(h1 - h0) / dl,
        nh = (o1 - o0) / dl;
      const col = rgb(hexes ? hexes[k] : hex),
        base = this.p.length / 3;
      for (const s of S) {
        const rx = s.ty,
          ry = -s.tx,
          v = (s.d ?? 0) / uLen,
          e = s.roll || 0,
          a0 = o0 - h0 * e,
          a1 = o1 - h1 * e;
        this.vert(s.x + rx * a0, s.y + ry * a0, s.z + h0 + o0 * e, rx * no, ry * no, nh, col, k / (prof.length - 1), v);
        this.vert(s.x + rx * a1, s.y + ry * a1, s.z + h1 + o1 * e, rx * no, ry * no, nh, col, (k + 1) / (prof.length - 1), v);
      }
      for (let j = 0; j + 1 < S.length; j++) {
        const a = base + j * 2;
        this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    return g;
  }
  mesh(mat, o = {}) {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.position.set(this.ox, this.oz, -this.oy);
    m.castShadow = !!o.cast;
    m.receiveShadow = o.receive !== false;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }
}
import { weathered } from './textures.js';
import { U } from './uniforms.js';
export const solid = weathered(new THREE.MeshLambertMaterial({ vertexColors: true }), U);
export const solid2 = weathered(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), U);
export const plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const dispose = (o) =>
  o.traverse((m) => {
    if (!m.userData.shared) m.geometry?.dispose();
    if (m.userData.ownMat) {
      m.material.map?.dispose();
      m.material.dispose();
    }
    m.dispose?.();
  });
/** takes something of which there is one in a drive off the graphics card, with its materials and pictures */
export const free = (o) =>
  o?.traverse((m) => {
    m.geometry?.dispose();
    for (const mat of [m.material].flat().filter(Boolean)) {
      mat.map?.dispose();
      mat.dispose();
    }
    m.dispose?.();
  });
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
