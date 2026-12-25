// The tunnels of the Parsik and Mumbra hills: a stone-lined bore wide enough for every track in it, with portals built out from the hillside.
import * as THREE from 'three';
import { Mesher, solid2, dispose, canvasTex } from './mesher.js';
import { bores, daylight, depthIn, insideBore, nearestRow } from './bores.js';
import { inTunnel, setMouths, tunnelU } from './tunnelLight.js';
import { liningTex } from './textures.js';

const VIEW = 1700;
const SPRING = 3.7; // height at which the wall turns into the arch
const RISE = 3.2;
const FLOOR = -0.8;
const OUT = 3; // how far the portal stands out from the end of the bore
const LID = 15; // length of the stone box behind a portal, until the hill is thick enough to carry itself
const ARCH = 14; // facets of the arch
const TILE = 4.2; // metres covered by one repeat of the stonework
const UNDER_ROOF = 5.6; // height of a camera that rides along inside
const WINGS = 9;
const TOP = 9.4;
const GLARE = 0.9; // how far a mouth is blown out for eyes used to the dark
const GLIM = new THREE.Color('#fff0cc').multiplyScalar(0.34); // what the walls throw back of a headlight
const NAMES = { C_D5: 'PARSIK TUNNEL' };

/** the inside of the bore, from the foot of the right wall over the arch to the left */
function section({ a, b }) {
  const c = (a + b) / 2;
  const w = (b - a) / 2;
  const P = [[b, FLOOR]];
  for (let i = 0; i <= ARCH; i++) {
    const t = (i / ARCH) * Math.PI;
    P.push([c + w * Math.cos(t), SPRING + Math.sin(t) * RISE]);
  }
  P.push([a, FLOOR]);
  return P;
}
const at = (r, o, h) => [r.x + r.ty * o, r.y - r.tx * o, r.z + h];
const shift = (r, d) => ({ ...r, x: r.x + r.tx * d, y: r.y + r.ty * d, d: r.d + d });
/** soot gathers in the crown, damp at the foot; no two metres alike */
function shade(h, d, k) {
  const damp = 0.5 + 0.5 * Math.sin(d * 0.071 + k * 1.7) * Math.sin(d * 0.0237 + 2);
  const soot = Math.max(0, (h - SPRING) / RISE);
  const v = 0.86 - 0.42 * soot - 0.16 * damp * (1 - soot);
  return [v, v * 0.975, v * 0.93];
}
const stoneMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const glareMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false });
let insideMats = null;
/** made when the first tunnel comes near: the stonework is painted then */
function mats() {
  stoneMat.map ||= liningTex();
  insideMats ||= { lining: inTunnel(stoneMat), trim: inTunnel(solid2) };
  return insideMats;
}

export class Tunnels {
  constructor(scene, lines) {
    this.scene = scene;
    this.list = bores(lines);
    this.live = new Map();
    this.mouths = this.list.flatMap((b) => [
      { ...b.rows[0], out: -1 },
      { ...b.rows.at(-1), out: 1 },
    ]);
  }
  inside(line, s, more) {
    return insideBore(this.list, line, s, more);
  }
  /** height of the rails in the bore below a place, or null where there is none */
  floorAt(x, y) {
    for (const b of this.list) {
      const { r, o } = nearestRow(b, x, y);
      if (Math.hypot(r.x - x, r.y - y) < 14 && o > r.a && o < r.b) return r.z;
    }
    return null;
  }
  /** a camera that follows a train into a tunnel stays under the roof with it, over the middle of the bore. P is its place in the scene, f the frame of the coach it follows */
  keepIn(P, f) {
    if (!depthIn(this.list, f.x, f.y, f.z + 1)) return;
    const low = this.floorAt(P.x, -P.z);
    if (low === null) return;
    const b = this.list.find((q) => depthIn([q], P.x, -P.z, low + 1) > 0);
    if (!b) return;
    const { r, u } = nearestRow(b, P.x, -P.z);
    const [x, y] = at({ ...r, x: r.x + r.tx * u, y: r.y + r.ty * u }, (r.a + r.b) / 2, 0);
    P.set(x, Math.min(P.y, low + UNDER_ROOF), -y);
  }
  /** how much of the daylight is missing at a place: 0 in the open, near 1 deep in a tunnel */
  darkAt(x, y, z) {
    return 1 - daylight(depthIn(this.list, x, y, z));
  }
  /** @param {{sky: THREE.Color, glow: THREE.Color, night: number}} open light of the open sky, what its horizon looks like, how dark the night is @param {number} under how used to the dark the eyes are, 0 to 1 @param {number} lamp the headlight, 0 to 1 */
  light({ sky, glow, night }, under, lamp) {
    tunnelU.uDaylight.value.copy(sky);
    tunnelU.uGlim.value.copy(GLIM).multiplyScalar(0.25 + 0.75 * lamp);
    glareMat.color.copy(glow).multiplyScalar(1.25);
    glareMat.opacity = under * GLARE * (1 - night); // after dark there is nothing out there to dazzle
  }
  /** is a patch of ground (corner points [x, y, z]) in the way of a tunnel mouth */
  opens(corners) {
    const zs = corners.map((c) => c[2]);
    const [lo, hi] = [Math.min(...zs), Math.max(...zs)];
    return this.mouths.some((m) => {
      if (Math.abs(corners[0][0] - m.x) > 40 || Math.abs(corners[0][1] - m.y) > 40 || hi < m.z - 0.5 || lo > m.z + 7.6) return false;
      return corners.some(([x, y]) => {
        const u = ((x - m.x) * m.tx + (y - m.y) * m.ty) * m.out;
        const o = (x - m.x) * m.ty - (y - m.y) * m.tx;
        return u > -LID && u < OUT && o > m.a - 0.7 && o < m.b + 0.7;
      });
    });
  }
  update(x, y) {
    const away = (m) => Math.hypot(m.x - x, m.y - y);
    if (!this.at || Math.hypot(this.at[0] - x, this.at[1] - y) > 50) {
      this.at = [x, y];
      setMouths([...this.mouths].sort((p, q) => away(p) - away(q)));
    }
    for (const b of this.list) {
      const near = b.rows.some((r) => Math.hypot(r.x - x, r.y - y) < VIEW);
      const g = this.live.get(b.id);
      if (near && !g) {
        const made = this.build(b);
        this.scene.add(made);
        this.live.set(b.id, made);
      } else if (!near && g) {
        this.scene.remove(g);
        dispose(g);
        this.live.delete(b.id);
      }
    }
  }
  build(b) {
    const { lining, trim: fittings } = mats();
    const o = b.rows[b.rows.length >> 1];
    const [bore, inner, stone, trim] = Array.from({ length: 4 }, () => new Mesher(o.x, o.y));
    const g = new THREE.Group();
    const rows = [shift(b.rows[0], -OUT), ...b.rows, shift(b.rows.at(-1), OUT)];
    this.lining(bore, rows);
    this.fittings(inner, rows);
    for (const [r, out] of [
      [rows[0], -1],
      [rows.at(-1), 1],
    ]) {
      this.portal(stone, trim, r, out);
      g.add(glare(r, out));
      const name = NAMES[b.line.id];
      if (name) g.add(plate(name, r, out));
    }
    g.add(bore.mesh(lining, { cast: true }), inner.mesh(fittings), stone.mesh(stoneMat, { cast: true }), trim.mesh(solid2));
    return g;
  }
  lining(m, rows) {
    const n = ARCH + 3;
    const base = m.p.length / 3;
    for (const r of rows) {
      const P = section(r);
      const c = [(r.a + r.b) / 2, SPRING - 1];
      let run = 0;
      P.forEach(([o, h], k) => {
        if (k) run += Math.hypot(o - P[k - 1][0], h - P[k - 1][1]);
        const [no, nh] = [c[0] - o, h > SPRING ? c[1] - h : 0];
        const l = Math.hypot(no, nh) || 1;
        m.vert(...at(r, o, h), (r.ty * no) / l, (-r.tx * no) / l, nh / l, shade(h, r.d, k), r.d / TILE, run / TILE);
      });
    }
    for (let i = 0; i + 1 < rows.length; i++)
      for (let k = 0; k + 1 < n; k++) {
        const q = base + i * n + k;
        m.i.push(q, q + n, q + 1, q + 1, q + n, q + n + 1);
      }
  }
  /** floor, walkway, cables on brackets, and the refuges where gangmen stand while a train goes by */
  fittings(m, rows) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const [p, q] = [rows[i], rows[i + 1]];
      m.quad(at(p, p.a, FLOOR), at(p, p.b, FLOOR), at(q, q.b, FLOOR), at(q, q.a, FLOOR), '#3b3731');
      for (const [e, s] of [
        ['a', 1],
        ['b', -1],
      ]) {
        m.quad(at(p, p[e] + s * 0.42, -0.3), at(p, p[e], -0.3), at(q, q[e], -0.3), at(q, q[e] + s * 0.42, -0.3), '#77726a');
        m.quad(at(p, p[e] + s * 0.42, FLOOR), at(p, p[e] + s * 0.42, -0.3), at(q, q[e] + s * 0.42, -0.3), at(q, q[e] + s * 0.42, FLOOR), '#5f5a53');
        for (const [h, c] of [
          [1.95, '#1d1d1f'],
          [2.12, '#232325'],
          [2.3, '#3a2f2a'],
        ])
          m.bar(at(p, p[e] + s * 0.09, h), at(q, q[e] + s * 0.09, h), 0.055, c);
        if (i % 2) m.bar(at(p, p[e] + s * 0.05, 1.85), at(p, p[e] + s * 0.05, 2.42), 0.07, '#6c6f70');
        if (i % 6 === (e === 'a' ? 2 : 5)) refuge(m, p, p[e], s);
      }
    }
  }
  portal(stone, trim, r, out) {
    const P = section(r);
    const [L, R] = [r.a - WINGS, r.b + WINGS];
    const grey = [0.8, 0.77, 0.71];
    const vert = (o, h) => stone.vert(...at(r, o, h), r.tx * out, r.ty * out, 0, grey, o / TILE, h / TILE);
    const rim = (i) => {
      const f = i / (P.length - 1);
      if (f < 0.28) return [R, FLOOR + (TOP - FLOOR) * (f / 0.28)];
      if (f > 0.72) return [L, FLOOR + ((TOP - FLOOR) * (1 - f)) / 0.28];
      return [R + ((L - R) * (f - 0.28)) / 0.44, TOP];
    };
    const inner = P.map((p) => vert(...p));
    const outer = P.map((_, i) => vert(...rim(i)));
    for (let i = 0; i + 1 < P.length; i++) stone.i.push(inner[i], outer[i], inner[i + 1], inner[i + 1], outer[i], outer[i + 1]);
    // ring of dressed stones round the arch, string course and coping
    const face = shift(r, out * 0.12);
    for (let i = 1; i + 2 < P.length; i++) {
      const c = (r.a + r.b) / 2;
      const grow = ([o, h]) => [c + (o - c) * 1.045, h + 0.24];
      trim.bar(at(face, ...grow(P[i])), at(face, ...grow(P[i + 1])), 0.5, i % 2 ? '#a89f8c' : '#988f7d');
    }
    trim.bar(at(face, L, TOP - 0.9), at(face, R, TOP - 0.9), 0.3, '#a39a87');
    trim.bar(at(r, L - 0.2, TOP + 0.2), at(r, R + 0.2, TOP + 0.2), 0.75, '#b0a793');
    this.lid(stone, r, out);
  }
  /** the box that carries the ground behind the portal */
  lid(stone, r, out) {
    const back = shift(r, -out * LID);
    const [a, b] = [r.a - 0.75, r.b + 0.75];
    const roof = TOP - 1.4;
    const q = (A, B, C, D) =>
      stone.quad(A, B, C, D, '#b9b2a4', [
        [0, 0],
        [LID / TILE, 0],
        [LID / TILE, 2],
        [0, 2],
      ]);
    q(at(r, a - 5, roof), at(back, a - 5, roof), at(back, b + 5, roof), at(r, b + 5, roof));
    for (const o of [a, b]) q(at(r, o, FLOOR - 0.6), at(back, o, FLOOR - 0.6), at(back, o, roof), at(r, o, roof));
  }
}
function refuge(m, r, wall, s) {
  const back = shift(r, 0);
  const [f, d] = [wall + s * 0.03, 0.55];
  const q = (u, h) => at({ ...back, x: back.x + r.tx * u, y: back.y + r.ty * u }, f, h);
  m.quad(q(-d, -0.3), q(d, -0.3), q(d, 1.7), q(-d, 1.7), '#0f0e0d');
  for (const u of [-d, d]) m.bar(q(u, -0.3), q(u, 1.75), 0.16, '#d8d2c2');
  m.bar(q(-d, 1.75), q(d, 1.75), 0.16, '#d8d2c2');
}
/** the open end as seen from the dark: a bright arch, there only for those inside */
function glare(r, out) {
  const P = section(r);
  const m = new THREE.Mesh(new THREE.BufferGeometry(), glareMat);
  const c = at(r, (r.a + r.b) / 2, SPRING / 2);
  const p = P.flatMap((q, i) => {
    const n = P[(i + 1) % P.length];
    return (out > 0 ? [c, at(r, ...q), at(r, ...n)] : [c, at(r, ...n), at(r, ...q)]).flatMap(([x, y, z]) => [x - r.x, z - r.z, r.y - y]);
  });
  m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  m.position.set(r.x, r.z, -r.y);
  m.renderOrder = 5;
  return m;
}
function plate(text, r, out) {
  const map = canvasTex(512, 64, (c, w, h) => {
    c.fillStyle = '#d9d1bd';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2b2620';
    c.textAlign = 'center';
    c.font = '600 44px "Barlow Condensed"';
    c.fillText(text, w / 2, 47);
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.6), new THREE.MeshLambertMaterial({ map }));
  p.userData.ownMat = true;
  const [x, y, z] = at(shift(r, out * 0.2), (r.a + r.b) / 2, TOP - 0.4);
  p.position.set(x, z, -y);
  p.rotation.y = Math.atan2(r.ty * out, r.tx * out) + Math.PI / 2;
  return p;
}
