// Buildings whose outlines are on the map: walls from the outline, a flat roof, ledges, parapets and roof clutter.
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { WALLS } from './city.js';
import { facade } from './facade.js';

const HUT = ['#5b7f9c', '#8a8f8e', '#a06a4d', '#6f8f86', '#9b8a72', '#c4b8a0', '#4f6f8f'];
const TOWER = ['#d9dbd8', '#c9cfd4', '#e2ddd2', '#b9c4cc', '#cfc4b8'];
const ROOF = ['#8d8880', '#7d7a74', '#99938a', '#6f6d69'];
const TARP = ['#2f6ea5', '#7c8387', '#8b5a41', '#9aa0a2', '#3f7fb0', '#686d70'];

/** one mesh for all mapped buildings of a tile */
export function buildings(B, X, Y) {
  const m = new Mesher(X, Y),
    wall = [];
  const pal = (a, r) => a[r % a.length],
    c = new THREE.Color();
  for (const b of B) {
    const h = b[0] / 10,
      z = b[1] / 10,
      k = b[2],
      r = b[3],
      P = [];
    for (let i = 4; i < b.length; i += 2) P.push([X + b[i] / 10, Y + b[i + 1] / 10]);
    c.set(pal(k === 1 ? HUT : k === 3 ? TOWER : WALLS, r));
    const col = c.toArray(),
      n = P.length;
    let run = 0;
    for (let i = 0; i < n; i++) {
      const p = P[i],
        q = P[(i + 1) % n],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        nx = (q[1] - p[1]) / L,
        ny = -(q[0] - p[0]) / L,
        o = m.p.length / 3;
      for (const [s, e] of [
        [p, 0],
        [q, 0],
        [q, 1],
        [p, 1],
      ]) {
        m.vert(s[0], s[1], z + e * h, nx, ny, 0, col);
        wall.push(run + (s === q ? L : 0), e * h, r / 255, k);
      }
      m.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
      run += L;
    }
    const rc = c.set(pal(k === 1 ? TARP : ROOF, r >> 1)).toArray(),
      o = m.p.length / 3;
    for (const p of P) {
      m.vert(p[0], p[1], z + h, 0, 0, 1, rc);
      wall.push(p[0] - X, p[1] - Y, 0, -1);
    }
    for (const t of THREE.ShapeUtils.triangulateShape(
      P.map((p) => new THREE.Vector2(p[0], p[1])),
      [],
    ))
      m.i.push(o + t[0], o + t[1], o + t[2]);
    trim(m, wall, P, z, h, k, r, col);
    if (h > 9 && k !== 2) {
      const [x, y] = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3],
        at = m.p.length / 3;
      m.box(x, y, z + h, 2.6, 2.1, 2.2, r, r & 1 ? '#2c2f31' : '#b9b3a6');
      for (let i = at; i < m.p.length / 3; i++) wall.push(0, 0, 0, -1);
    }
  }
  const mesh = m.mesh(facade, { cast: true });
  mesh.geometry.setAttribute('wall', new THREE.Float32BufferAttribute(wall, 4));
  return mesh;
}

/** ledges, parapets and roof clutter as real geometry */
function trim(m, wall, P, z, h, k, r, col) {
  if (k === 1 || k === 2) {
    return;
  }
  const at = m.p.length / 3,
    n = P.length,
    c = new THREE.Color(col[0], col[1], col[2]),
    light = '#' + c.clone().multiplyScalar(1.12).getHexString(),
    dark = '#' + c.clone().multiplyScalar(0.8).getHexString(),
    fl = Math.floor(h / 3.1),
    every = fl > 14 ? 3 : fl > 7 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const p = P[i],
      q = P[(i + 1) % n],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 3) continue;
    const tx = (q[0] - p[0]) / L,
      ty = (q[1] - p[1]) / L,
      nx = ty,
      ny = -tx,
      slab = (a, b, z0, d, t, hx) => {
        const A = [p[0] + tx * a, p[1] + ty * a],
          B = [p[0] + tx * b, p[1] + ty * b],
          o = (v, e, w) => [v[0] + nx * e, v[1] + ny * e, w];
        m.quad(o(A, d, z0), o(B, d, z0), o(B, d, z0 + t), o(A, d, z0 + t), hx);
        m.quad(o(A, d, z0 + t), o(B, d, z0 + t), o(B, 0, z0 + t), o(A, 0, z0 + t), hx);
        m.quad(o(A, 0, z0), o(B, 0, z0), o(B, d, z0), o(A, d, z0), dark);
      };
    slab(0, L, z + h, 0.12, 0.85, light);
    {
      const A = p,
        B = q;
      m.quad([B[0], B[1], z + h], [A[0], A[1], z + h], [A[0], A[1], z + h + 0.85], [B[0], B[1], z + h + 0.85], dark);
    }
    for (let f = 1; f < fl; f += every) {
      slab(0, L, z + f * 3.1 - 0.08, 0.32, 0.12, light);
      if (fl < 9 && L > 9 && (r + i + f) % 3 === 0) {
        const a = L * (0.2 + ((r >> 2) % 5) * 0.08);
        slab(a, Math.min(L - 0.5, a + 3.2), z + f * 3.1 - 0.1, 1.15, 1.05, light);
      }
    }
  }
  const X = P.reduce((a, p) => a + p[0], 0) / n,
    Y = P.reduce((a, p) => a + p[1], 0) / n,
    w = Math.hypot(P[0][0] - X, P[0][1] - Y);
  if (w > 4)
    for (let i = 0; i < 2 + (r % 3); i++) {
      const a = r + i * 2.1,
        x = X + Math.cos(a) * w * 0.35,
        y = Y + Math.sin(a) * w * 0.35;
      if (i % 2) m.box(x, y, z + h, 1.3, 1.3, 1.5, a, i & 2 ? '#1d1f21' : '#2a2c2f');
      else m.box(x, y, z + h, 3.2, 2.6, 2.4, a, light);
    }
  for (let i = at; i < m.p.length / 3; i++) wall.push(m.p[i * 3], m.p[i * 3 + 2], 0, -1);
}
