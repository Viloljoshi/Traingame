// Permanent way and overhead equipment, built in 400 m chunks around the camera.
import * as THREE from 'three';
import { alongside } from './alongside.js';
import { drawArms } from './routeLights.js';
import { portal, postOffset } from './wayside.js';
import { inTunnel } from './tunnelLight.js';
import { Mesher, solid, solid2, dispose, canvasTex } from './mesher.js';
import { lineside, mastNumber } from './trackwork/lineside.js';
import { Plates } from './trackwork/plates.js';
import { bend, drawTurnout } from './trackwork/turnout.js';

const CH = 400,
  VIEW = 1500,
  NEAR = 260,
  FINE = 600, // metres to the middle of a stretch up to which its bolts and boards are drawn
  GAUGE = 0.838 + 0.036;
const RAIL = [
  [-0.075, -0.17],
  [-0.075, -0.15],
  [-0.02, -0.13],
  [-0.036, -0.03],
  [-0.034, 0],
  [0.034, 0],
  [0.036, -0.03],
  [0.02, -0.13],
  [0.075, -0.15],
  [0.075, -0.17],
];
const RCOL = ['#4a3226', '#553a2b', '#4a3226', '#6a5142', '#c9c6c2', '#6a5142', '#4a3226', '#553a2b', '#4a3226'];
const railMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.7, envMapIntensity: 1.1 });

function ballastTexture() {
  return canvasTex(
    512,
    1024,
    (g, w, h) => {
      g.fillStyle = '#6d645a';
      g.fillRect(0, 0, w, h);
      const R = Math.random;
      for (let i = 0; i < 15000; i++) {
        const v = 58 + R() * 92,
          s = 2 + R() * 5;
        g.fillStyle = `rgb(${v + 10},${v + 2},${v - 6})`;
        g.beginPath();
        g.ellipse(R() * w, R() * h, s, s * (0.5 + R() * 0.5), R() * 3, 0, 7);
        g.fill();
      }
      // oil and brake dust between the rails
      const o = g.createLinearGradient(0, 0, w, 0);
      o.addColorStop(0.3, 'rgba(48,34,24,0)');
      o.addColorStop(0.4, 'rgba(48,32,22,.5)');
      o.addColorStop(0.5, 'rgba(40,30,24,.62)');
      o.addColorStop(0.6, 'rgba(48,32,22,.5)');
      o.addColorStop(0.7, 'rgba(48,34,24,0)');
      g.fillStyle = o;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = ['#c8c4b8', '#3f6fa5', '#a33', '#d8b04a', '#e9e6df'][i % 5];
        g.globalAlpha = 0.6;
        g.fillRect(R() * w, R() * h, 3 + R() * 7, 2 + R() * 5);
      }
      g.globalAlpha = 1;
      const n = 8,
        pitch = h / n,
        L = (2.75 / 3.5) * (w / 3);
      for (let i = 0; i < n; i++) {
        const y = (i + 0.5) * pitch;
        g.fillStyle = 'rgba(0,0,0,.4)';
        g.fillRect(w / 2 - L / 2 - 2, y - pitch * 0.2, L + 4, pitch * 0.44);
        g.fillStyle = '#968e82';
        g.fillRect(w / 2 - L / 2, y - pitch * 0.18, L, pitch * 0.36);
        g.fillStyle = 'rgba(70,45,30,.6)';
        for (const s of [-1, 1]) g.fillRect(w / 2 + s * L * 0.305 - 9, y - pitch * 0.18, 18, pitch * 0.36);
      }
    },
    { repeat: true },
  );
}

export class Track {
  constructor(scene, net, lines, { tiles, tunnels, index }) {
    this.tunnels = tunnels;
    this.index = index;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.net = net;
    this.railways = new Set(lines.map((l) => l.sys));
    this.lines = lines.filter((l) => !(l.loop && l.dir < 0)); // the two ways of looking at a platform loop are one track
    this.tiles = tiles;
    this.live = new Map();
    this.jl = new Map();
    this.ballast = new THREE.MeshLambertMaterial({ map: ballastTexture() });
    this.wire = new THREE.LineBasicMaterial({ color: '#2a2a2c' });
    const sg = new Mesher();
    sg.box(0, 0, -0.32, 0.25, 2.75, 0.14, 0, '#a19a8e');
    sg.box(0, 0.874, -0.18, 0.2, 0.3, 0.035, 0, '#54392b');
    sg.box(0, -0.874, -0.18, 0.2, 0.3, 0.035, 0, '#54392b');
    this.sleeper = sg.geometry();
    this.sleepers = this.many(solid, 12000);
    this.within = { sleepers: this.many(inTunnel(solid), 4000), ballast: inTunnel(this.ballast), rail: inTunnel(railMat), small: inTunnel(solid2) }; // the same things in a tunnel
    this.kmTex = new Map();
  }
  many(mat, most) {
    const m = new THREE.InstancedMesh(this.sleeper, mat, most);
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    this.group.add(m);
    return m;
  }
  samples(line, a, b, step = 10) {
    const S = [];
    for (let s = a; ; s += step) {
      const q = Math.min(s, b),
        p = line.at(q, {});
      S.push({ x: p.x, y: p.y, z: p.z, tx: p.tx, ty: p.ty, d: q, roll: line.roll(q) });
      if (q >= b) break;
    }
    return S;
  }
  update(x, y) {
    if (this.at && Math.hypot(this.at[0] - x, this.at[1] - y) < 20) return;
    this.at = [x, y];
    const want = new Set();
    let made = 0;
    for (const l of this.lines)
      for (let k = 0; k * CH < l.len; k++) {
        const p = l.at(Math.min(l.len, (k + 0.5) * CH), {}),
          d = Math.hypot(p.x - x, p.y - y);
        if (d > VIEW + 200) continue;
        const id = l.id + k;
        want.add(id);
        if (this.live.has(id) || (made > 5 && d > 500)) {
          if (!this.live.has(id)) this.at = null;
          continue;
        }
        const g = this.chunk(l, k);
        this.live.set(id, g);
        this.group.add(g);
        made++;
      }
    for (const [id, g] of this.live)
      if (!want.has(id) && !id.startsWith('J')) {
        this.group.remove(g);
        dispose(g);
        this.live.delete(id);
      }
    for (const { userData: u } of this.live.values()) if (u.small) u.small.visible = Math.hypot(u.x - x, u.y - y) < FINE;
    this.junctions(x, y);
    this.nearSleepers(x, y);
  }
  nearSleepers(x, y) {
    const M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      one = new THREE.Vector3(1, 1, 1),
      P = new THREE.Vector3();
    const all = [this.sleepers, this.within.sleepers];
    for (const m of all) m.count = 0;
    const put = (m, p, roll) => {
      if (m.count >= m.instanceMatrix.count) return;
      e.set(roll, Math.atan2(p.ty, p.tx), 0, 'YXZ');
      q.setFromEuler(e);
      m.setMatrixAt(m.count++, M.compose(P.set(p.x, p.z, -p.y), q, one));
    };
    for (const l of this.lines) {
      if (l.yard) continue;
      const r = l.project(x, y);
      if (r.d > NEAR) continue;
      const h = Math.sqrt(NEAR ** 2 - r.d ** 2);
      for (let s = Math.ceil((r.s - h) / 0.65) * 0.65; s < r.s + h; s += 0.65)
        if (s > 0 && s < l.len && l.flag(s) !== 1) put(all[+this.tunnels.inside(l, s)], l.at(s, {}), -l.roll(s));
    }
    for (const m of all) m.instanceMatrix.needsUpdate = true;
  }
  rails(m, S) {
    for (const o of [-GAUGE, GAUGE])
      m.sweep(
        S,
        RAIL.map(([a, h]) => [a + o, h]),
        RCOL,
      );
  }
  chunk(l, k) {
    const a = k * CH,
      b = Math.min(l.len, a + CH),
      S = this.samples(l, a, b),
      o = S[S.length >> 1],
      g = new THREE.Group();
    if (l.yard) return this.starters(l, a, b, o);
    const r = new Mesher(o.x, o.y),
      t = new Mesher(o.x, o.y),
      m = new Mesher(o.x, o.y),
      w = [];
    const [ri, ti] = [new Mesher(o.x, o.y), new Mesher(o.x, o.y)];
    // split into plain line, bridge and tunnel runs
    let i = 0;
    while (i < S.length - 1) {
      const kind = (q) => (this.tunnels.inside(l, S[q].d + 5) ? 2 : l.flag(S[q].d + 5) === 1 ? 1 : 0);
      const f = kind(i);
      let j = i + 1;
      while (j < S.length - 1 && kind(j) === f) j++;
      const R = S.slice(i, j + 1);
      this.rails(f === 2 ? ri : r, R);
      if (f === 1) this.bridge(m, l, R);
      else
        (f === 2 ? ti : t).sweep(
          R,
          [
            [-2.7, -0.78],
            [-1.75, -0.24],
            [1.75, -0.24],
            [2.7, -0.78],
          ],
          '#ffffff',
          5.2,
        );
      i = j;
    }
    for (const [q, mat] of [[r, railMat], [ri, this.within.rail], [t, this.ballast], [ti, this.within.ballast]]) if (!q.empty) g.add(q.mesh(mat)); // prettier-ignore
    const near = { m: new Mesher(o.x, o.y), inside: new Mesher(o.x, o.y), plates: new Plates(o.x, o.y), index: this.index, tunnels: this.tunnels };
    this.ohe(m, w, l, a, b, near);
    lineside(near, l, k, a, b, S);
    const small = new THREE.Group();
    for (const [q, mat] of [[near.m, solid2], [near.inside, this.within.small]]) if (!q.empty) small.add(q.mesh(mat)); // prettier-ignore
    near.plates.into(small);
    g.add(small);
    g.userData = { small, x: o.x, y: o.y };
    this.signals(m, g, l, a, b);
    if (l.loop) this.signals(m, g, l.twin, l.len - b, l.len - a);
    this.posts(m, g, l, a, b);
    if (!m.empty) g.add(m.mesh(solid2, { cast: true }));
    if (w.length) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          w.map((v, n) => (n % 3 === 0 ? v - o.x : n % 3 === 2 ? v + o.y : v)),
          3,
        ),
      );
      const ln = new THREE.LineSegments(lg, this.wire);
      ln.position.set(o.x, 0, -o.y);
      g.add(ln);
    }
    return g;
  }
  bridge(m, l, R) {
    m.sweep(
      R,
      [
        [-2.5, 0.55],
        [-2.5, -0.95],
        [2.5, -0.95],
        [2.5, 0.55],
      ].reverse(),
      '#6f7470',
    );
    m.sweep(
      R,
      [
        [-2.35, -0.3],
        [2.35, -0.3],
      ],
      '#5d564e',
    );
    for (const o of [-2.42, 2.42])
      m.sweep(
        R,
        [
          [o - 0.09, 0.55],
          [o + 0.09, 0.55],
        ],
        '#858a85',
      );
    const L = R.at(-1).d - R[0].d;
    for (let s = R[0].d + (L > 60 ? 15 : L / 2); s < R.at(-1).d; s += 30) {
      const p = l.at(s, {}),
        gz = Math.min(p.z - 3, this.tiles.height(p.x, p.y)) - 1;
      if (L > 40 && this.index.clearance(p.x, p.y, p.z - 14, p.z - 3) > 5) m.box(p.x, p.y, gz, 2, 5.4, p.z - 0.95 - gz, Math.atan2(p.ty, p.tx), '#8d8577');
    }
  }
  /** portals across every parallel track, contact and catenary wires over this one */
  ohe(m, w, l, a, b, near) {
    const step = 50,
      low = (s) => this.tunnels.inside(l, s, 60),
      h = (s) => (low(s) ? 5.0 : 5.6),
      pt = (s, o, z) => {
        const p = l.at(s, {});
        return [p.x + p.ty * o, p.z + z, -(p.y - p.tx * o)];
      };
    for (let s = Math.ceil(a / step) * step; s < b; s += step) {
      const e = Math.min(l.len, s + step),
        n = s / step,
        z0 = n % 2 ? 0.2 : -0.2,
        hh = h(s),
        he = h(e),
        sag = 1.05;
      for (let i = 0; i < 5; i++) {
        const u = i / 5,
          v = (i + 1) / 5,
          f = (t) => sag - 0.75 * 4 * t * (1 - t),
          at = (t, top) => pt(s + (e - s) * t, z0 * (1 - 2 * t), hh + (he - hh) * t + (top ? f(t) : 0));
        w.push(...at(u, 0), ...at(v, 0), ...at(u, 1), ...at(v, 1));
        if (i) w.push(...at(u, 0), ...at(u, 1));
      }
      if (this.tunnels.inside(l, s, 6)) continue;
      const p = l.at(s, {}),
        yaw = Math.atan2(p.ty, p.tx),
        P = (o, z) => [p.x + p.ty * o, p.y - p.tx * o, p.z + z],
        own = [0, hh + 1.05]; // registration arm for this wire
      m.bar(P(own[0], 7.3), P(own[0], hh + 1.1), 0.09, '#6b2a22');
      m.bar(P(z0 * 6, hh + 0.45), P(z0, hh + 0.02), 0.05, '#7d8286');
      m.bar(P(z0 * 6, hh + 0.45), P(0, hh + 1.1), 0.05, '#7d8286');
      const feet = portal(this.lines, this.index, l, s);
      if (!feet) continue;
      const { L, R } = feet,
        col = '#8f9695',
        H = 7.3;
      for (const o of [L, R]) {
        const q = P(o, 0),
          gz = -0.9;
        m.box(q[0], q[1], p.z + gz, 0.28, 0.24, H + 0.7 - gz, yaw, col);
        m.box(q[0], q[1], p.z + gz, 0.7, 0.7, 0.5, yaw, '#b5afa2');
      }
      mastNumber(near, p, L, s);
      m.bar(P(L, H), P(R, H), 0.12, col);
      m.bar(P(L, H + 0.6), P(R, H + 0.6), 0.12, col);
      const N = Math.max(2, Math.round((R - L) / 1.4));
      for (let i = 0; i < N; i++) {
        const c = L + ((R - L) * i) / N,
          d = L + ((R - L) * (i + 1)) / N;
        m.bar(P(c, i % 2 ? H : H + 0.6), P(d, i % 2 ? H + 0.6 : H), 0.06, col);
      }
    }
  }
  /** of a siding only the signals: the yards draw the track */
  starters(l, a, b, o) {
    const g = new THREE.Group();
    const m = new Mesher(o.x, o.y);
    for (const [line, from, to] of [[l, a, b], [l.twin, l.len - b, l.len - a]]) this.signals(m, g, line, from, to); // prettier-ignore
    if (!m.empty) g.add(m.mesh(solid2, { cast: true }));
    return g;
  }
  signals(m, g, l, a, b) {
    for (const s of l.sig) {
      if (s.s < a || s.s >= b) continue;
      const p = l.at(s.s, {}),
        { o } = postOffset(this.index, l, s.s),
        x = p.x + p.ty * o,
        y = p.y - p.tx * o,
        yaw = Math.atan2(p.ty, p.tx),
        H = 4.1;
      m.box(x, y, p.z - 0.7, 0.16, 0.16, H + 0.7, yaw, '#c9cbc8');
      m.box(x, y, p.z - 0.7, 0.5, 0.5, 0.5, yaw, '#a8a294');
      m.box(x, y, p.z + H - 0.1, 0.26, 0.46, 1.62, yaw, '#8b908e'); // the case is grey from behind, so that it does not look like a dead signal
      m.box(x - p.tx * 0.14, y - p.ty * 0.14, p.z + H - 0.2, 0.03, 0.66, 1.84, yaw, '#0e0f10');
      for (let i = 0; i < 4; i++) m.box(x - p.tx * 0.26, y - p.ty * 0.26, p.z + H + 0.3 + i * 0.37, 0.22, 0.24, 0.025, yaw, '#101112');
      for (let z = 0.5; z < H; z += 0.35) m.box(x + p.tx * 0.2, y + p.ty * 0.2, p.z + z, 0.03, 0.34, 0.03, yaw, '#8c8f8d');
      if (s.arms) drawArms(m, s.arms, (r, u) => [x + p.ty * r - p.tx * 0.06, y - p.tx * r - p.ty * 0.06, p.z + H + u]);
      const t = canvasTex(128, 160, (c) => {
        c.fillStyle = '#f4f4ee';
        c.fillRect(0, 0, 128, 160);
        c.strokeStyle = '#111';
        c.lineWidth = 6;
        c.strokeRect(3, 3, 122, 154);
        c.fillStyle = '#111';
        c.textAlign = 'center';
        c.font = '700 34px "Barlow Condensed"';
        c.fillText(s.no, 64, 58);
        if (s.kind === 'A') {
          c.beginPath();
          c.arc(64, 108, 32, 0, 7);
          c.fill();
          c.fillStyle = '#fff';
          c.font = '700 44px "Barlow Condensed"';
          c.fillText('A', 64, 124);
        } else {
          c.font = '700 30px "Barlow Condensed"';
          c.fillText(s.name || '', 64, 112);
        }
      });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), new THREE.MeshLambertMaterial({ map: t }));
      pl.userData.ownMat = true;
      pl.position.set(x - p.tx * 0.12, p.z + 3.2, -(y - p.ty * 0.12));
      pl.rotation.y = yaw - Math.PI / 2;
      g.add(pl);
    }
  }
  posts(m, g, l, a, b) {
    if (!/_D[SF5MAT]$/.test(l.id)) return;
    for (let s = Math.ceil(a / 1000) * 1000; s < b; s += 1000) {
      const p = l.at(s, {}),
        { o } = postOffset(this.index, l, s),
        x = p.x + p.ty * o,
        y = p.y - p.tx * o,
        yaw = Math.atan2(p.ty, p.tx);
      m.box(x, y, p.z - 0.7, 0.14, 0.5, 1.5, yaw, '#e9e2c8');
      const t = canvasTex(64, 64, (c) => {
        c.fillStyle = '#f2ecd2';
        c.fillRect(0, 0, 64, 64);
        c.fillStyle = '#111';
        c.textAlign = 'center';
        c.font = '700 40px "Barlow Condensed"';
        c.fillText(String(s / 1000), 32, 46);
      });
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshLambertMaterial({ map: t }));
      e.userData.ownMat = true;
      e.position.set(x - p.tx * 0.08, p.z + 0.5, -(y - p.ty * 0.08));
      e.rotation.y = yaw - Math.PI / 2;
      g.add(e);
    }
  }
  junctions(x, y) {
    for (const [key, j] of this.net.jns) {
      if (!j.used || !this.railways.has(j.A.sys)) continue;
      const id = 'J' + key,
        p = j.B.at(j.sB, {}),
        far = Math.hypot(p.x - x, p.y - y);
      if (far >= 900) {
        const g = this.live.get(id);
        if (g) {
          this.group.remove(g);
          dispose(g);
          this.live.delete(id);
        }
        continue;
      }
      if (this.live.has(id)) {
        this.points(this.live.get(id), j, far);
        continue;
      }
      const S = blendSamples(j),
        o = S[S.length >> 1],
        r = new Mesher(o.x, o.y),
        t = new Mesher(o.x, o.y),
        g = new THREE.Group();
      this.rails(r, S);
      g.add(r.mesh(railMat));
      t.sweep(
        S.map((q) => ({ ...q, z: q.z - 0.02 })),
        [
          [-2.7, -0.78],
          [-1.75, -0.24],
          [1.75, -0.24],
          [2.7, -0.78],
        ],
        '#ffffff',
        5.2,
      );
      g.add(t.mesh(this.ballast));
      this.points(g, j, far);
      this.live.set(id, g);
      this.group.add(g);
    }
  }
  /** sleepers, blades and crossings of a pair of points, made when the camera first comes near */
  points(g, j, far) {
    if (far < FINE && !g.userData.points) {
      const o = j.B.at(j.sB, {});
      const m = new Mesher(o.x, o.y);
      drawTurnout(m, j, this.index);
      g.userData.points = m.mesh(solid2);
      g.add(g.userData.points);
    }
    if (g.userData.points) g.userData.points.visible = far < FINE;
  }
}
export function blendSamples(j) {
  const S = [],
    n = Math.ceil(j.bl / 5);
  for (let i = 0; i <= n; i++) {
    const d = (j.bl * i) / n,
      a = j.A.at(j.sA + d, {}),
      b = j.B.at(j.sB + d, {}),
      u = i / n,
      w = u * u * (3 - 2 * u);
    S.push({ x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w, d, roll: bend(j, d).roll });
  }
  S.forEach((p, i) => {
    const a = S[Math.max(0, i - 1)],
      b = S[Math.min(S.length - 1, i + 1)],
      l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    p.tx = (b.x - a.x) / l;
    p.ty = (b.y - a.y) / l;
  });
  return S;
}
