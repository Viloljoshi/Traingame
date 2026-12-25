// Every way of looking at the railway. Number keys pick a group; pressing the same number again steps through it.
import * as THREE from 'three';
import { carFrame } from '../world/trains.js';
import { alongside } from '../world/alongside.js';
import { FOV, GROUPS, ORBIT } from './views.js';
import { Motion } from './motion.js';
import { PH, EDGE } from '../world/stations.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Cameras {
  constructor(game, cam) {
    this.g = game;
    this.cam = cam;
    this.view = 'cab';
    this.key = '1';
    this.motion = new Motion();
    this.memo = {};
    this.reset();
    this.free = { p: V(0, 0, 0), yaw: 0, pitch: -0.15 };
    this.f = {};
  }
  reset() {
    this.yaw = this.pitch = 0;
    this.zoom = 1;
    this.spot = null;
    this.cut = true;
  }
  get at() {
    return GROUPS.find((q) => q.key === this.key);
  }
  get label() {
    const view = this.at.views.find((v) => v[0] === this.view);
    return view ? `${this.at.name}: ${view[1]}` : '';
  }
  /** is the camera inside the leading cab, so the detailed cab model is drawn */
  get inCab() {
    return this.view === 'cab' || this.view === 'desk' ? 0 : this.view === 'guard' ? this.g.p.t.cars - 1 : -1;
  }
  get inside() {
    return ['cab', 'desk', 'guard', 'seat', 'aisle'].includes(this.view);
  }
  /** does the camera travel with the player's train */
  get riding() {
    return this.inside || ['lean', 'door', 'bogie', 'panto', 'coupler'].includes(this.view);
  }
  /** is there a station within r metres of a map position */
  byStation(x, y, r) {
    return Object.values(this.g.net.stations).some((s) => Math.hypot(s.x - x, s.y - y) < r);
  }
  set(v, key = GROUPS.find((q) => q.views.some((w) => w[0] === v))?.key) {
    if (v === 'free') {
      const d = this.cam.getWorldDirection(V(0, 0, 0));
      this.free = { p: this.cam.position.clone(), yaw: Math.atan2(-d.z, d.x), pitch: Math.asin(d.y) };
    }
    this.view = v;
    this.key = key || this.key;
    this.reset();
  }
  pick(key) {
    const g = GROUPS.find((q) => q.key === key);
    if (!g) return false;
    const i = key === this.key ? g.views.findIndex((v) => v[0] === this.view) : -1,
      n = i >= 0 ? (i + 1) % g.views.length : this.memo[key] || 0;
    this.memo[key] = n;
    if (key === '9') this.follow(i < 0 ? 0 : null);
    this.set(g.views[n][0], key);
    return true;
  }
  next() {
    const all = GROUPS.flatMap((g) => g.views.map((v) => [v[0], g.key])).filter(([v]) => v !== 'free'),
      i = all.findIndex(([v, key]) => v === this.view && key === this.key);
    const [v, key] = all[(i + 1) % all.length];
    if (v === 'other') this.follow(0);
    this.set(v, key);
  }
  /** step to another train: 0 picks the nearest, +1 and -1 move through them by distance */
  follow(step) {
    const g = this.g,
      t = g.p.t,
      a = t.path.at(t.p, {}),
      L = g.sim.trains
        .filter((o) => o !== t)
        .map((o) => {
          const b = o.path.at(o.p, {});
          return [Math.hypot(b.x - a.x, b.y - a.y), o];
        })
        .sort((p, q) => p[0] - q[0])
        .map((q) => q[1]);
    if (!L.length || step === null) return;
    const i = step === 0 ? 0 : (Math.max(0, L.indexOf(this.target)) + step + L.length) % L.length;
    this.target = L[i];
    this.spot = null;
  }
  drag(dx, dy) {
    if (this.view === 'free') {
      this.free.yaw -= dx * 0.004;
      this.free.pitch = Math.max(-1.5, Math.min(1.5, this.free.pitch - dy * 0.004));
      return;
    }
    this.yaw -= dx * 0.004;
    const o = ORBIT.has(this.view);
    this.pitch = Math.max(o ? -1.3 : -1.1, Math.min(o ? 0.3 : 1.2, this.pitch - dy * 0.003));
  }
  wheel(d) {
    this.zoom = Math.max(0.3, Math.min(6, this.zoom * (1 + d * 0.001)));
  }
  /** aim in car space: x ahead, y left, z up */
  ride(frame, x, y, z, yaw, pitch) {
    const c = this.cam,
      a = yaw + this.yaw,
      e = pitch + this.pitch + this.motion.now.nod,
      m = this.motion.now,
      P = V(x, z + m.z, -y - m.y).applyMatrix4(frame.m),
      D = V(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)).transformDirection(frame.m);
    c.position.copy(P);
    c.up.setFromMatrixColumn(frame.m, 1);
    c.lookAt(P.add(D));
    c.rotateZ(m.roll);
  }
  orbit(f, back, dist, az, el, h = 2.1) {
    const c = this.cam,
      a = Math.atan2(f.dy, f.dx) + az + this.yaw,
      e = Math.min(1.45, el - this.pitch),
      d = dist * this.zoom,
      x = f.x - f.dx * back,
      y = f.y - f.dy * back,
      P = V(x + Math.cos(a) * Math.cos(e) * d, f.z + h + Math.sin(e) * d, -(y + Math.sin(a) * Math.cos(e) * d)),
      gr = this.floor(P.x, -P.z, P.y) + 0.9;
    if (P.y < gr) P.y = gr;
    this.g.tunnels.keepIn(P, f);
    c.position.copy(P);
    c.up.set(0, 1, 0);
    c.lookAt(x, f.z + h, -y);
  }
  car(t, i) {
    const L = t.rake.carLen,
      lead = t.rake.kind === 'loco' ? 21 : 0;
    return carFrame(t, lead + (i + 0.5) * L, L, false, (this.f[i % 4] ||= {}));
  }
  update(dt) {
    const g = this.g,
      t = g.p.t,
      c = this.cam,
      L = t.rake.carLen,
      v = this.view,
      n = t.cars,
      coach = this.at.coach === 'last' ? n - 1 : this.at.coach === 'middle' ? n >> 1 : 1;
    if (this.riding) this.motion.update(t, this.at.coach ? coach * L : v === 'guard' ? (n - 1) * L : 0, dt);
    let fov = FOV[v] || 50;
    c.near = this.inside || v === 'door' ? 0.08 : 0.3;
    const eye = g.cab.eye,
      head = this.car(t, 0),
      other = v.startsWith('other') ? (g.sim.trains.includes(this.target) ? this.target : (this.follow(0), this.target)) : null;
    if (v === 'cab') {
      this.ride(head, eye.x, -eye.z, eye.y, 0, -0.045);
      fov *= Math.min(1.25, Math.max(0.35, this.zoom));
    } else if (v === 'desk') this.ride(head, eye.x + 0.02, -0.72 * Math.sign(eye.z), eye.y - 0.12, 0.02, -0.52);
    else if (v === 'guard') {
      const f = carFrame(t, (n - 0.5) * L, L, true, (this.gf ||= {}));
      this.ride(f, eye.x, -eye.z, eye.y, 0, -0.045);
    } else if (v === 'lean') this.ride(head, L / 2 - 1.35, 2.08, 2.72, 0.0, -0.05);
    else if (v === 'front') this.orbit(head, 4, 24, 0.5, 0.09);
    else if (v === 'rear') this.orbit(this.car(t, n - 1), -4, 24, Math.PI - 0.5, 0.12);
    else if (v === 'chase') {
      const f = this.car(t, 0);
      this.orbit(f, 26, 40, Math.PI + 0.14, 0.2, 3);
    } else if (v === 'side') this.orbit(this.car(t, Math.min(1, n - 1)), 0, 19, this.openSide(t) * 1.2, 0.05, 1.9);
    else if (v === 'door') {
      const s = this.openSide(t);
      this.ride(this.car(t, coach), 0.36, s * 1.98, 2.72, s * 0.22, -0.06);
    } else if (v === 'seat') {
      const s = this.openSide(t);
      this.ride(this.car(t, coach), L / 6 + 0.35, s * 1.12, 2.42, s * 1.12, -0.03);
    } else if (v === 'aisle') this.ride(this.car(t, coach), -L / 2 + 1.3, 0.1, 2.72, 0, -0.08);
    else if (v === 'bogie') {
      const s = this.openSide(t);
      this.ride(this.car(t, 0), L / 2 - 6.6, s * 2.45, 0.75, -s * 0.42, -0.03);
    } else if (v === 'panto') {
      const s = this.openSide(t);
      this.ride(this.car(t, 1), -L / 2 + 0.6, s * 0.95, 5.0, -s * 0.12, -0.06);
    } else if (v === 'coupler') {
      const s = this.openSide(t);
      this.ride(this.car(t, 1), L / 2 + 3.2, s * 3.1, 2.0, Math.PI + s * 0.62, -0.12);
    } else if (v === 'drone') this.orbit(head, 40, 105, Math.PI + 0.5, 0.62, 0);
    else if (v === 'top') {
      const f = this.car(t, 1),
        h = 120 * this.zoom;
      c.position.set(f.x, f.z + h, -f.y);
      c.up.set(f.dx, 0, -f.dy);
      c.lookAt(f.x, f.z, -f.y);
    } else if (v === 'wreck') this.orbit(head, 6, 38, 0.8, 0.2);
    else if (v === 'track' || v === 'otherfly') fov = this.flyby(other || t);
    else if (v === 'platform') fov = this.platform(t);
    else if (v === 'signal') fov = this.signal(t);
    else if (v === 'other') {
      const f = other && this.car(other, 0);
      if (f) this.orbit(f, 4, 27, 0.55, 0.1);
    } else if (v === 'free') this.fly(dt);
    if (Math.abs(c.fov - fov) > 0.05) {
      c.fov += (fov - c.fov) * (this.cut ? 1 : 0.25);
    }
    this.cut = false;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return c.position;
  }
  /** what the camera must stay above: the ground, or the track bed when it is inside a tunnel under the hill */
  floor(x, y, h) {
    const ground = this.g.tiles.height(x, y);
    if (h > ground) return ground;
    const low = this.g.tunnels.floorAt(x, y);
    return low !== null && h < low + 7 ? low : ground;
  }
  fly(dt) {
    const k = this.g.keys,
      F = this.free,
      sp = (k.shift ? 90 : 22) * this.zoom * dt,
      d = V(Math.cos(F.yaw) * Math.cos(F.pitch), Math.sin(F.pitch), -Math.sin(F.yaw) * Math.cos(F.pitch)),
      r = V(Math.sin(F.yaw), 0, Math.cos(F.yaw));
    if (k.arrowup) F.p.addScaledVector(d, sp);
    if (k.arrowdown) F.p.addScaledVector(d, -sp);
    if (k.arrowright) F.p.addScaledVector(r, sp);
    if (k.arrowleft) F.p.addScaledVector(r, -sp);
    if (k.pageup) F.p.y += sp;
    if (k.pagedown) F.p.y -= sp;
    F.p.y = Math.max(F.p.y, this.floor(F.p.x, -F.p.z, F.p.y) + 0.6);
    this.cam.position.copy(F.p);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(F.p.clone().add(d));
  }
  look(P, x, y, z, k = 1) {
    const c = this.cam;
    c.position.copy(P);
    c.up.set(0, 1, 0);
    const m = V(x, z, -y);
    c.lookAt(m);
    c.rotateOnWorldAxis(V(0, 1, 0), this.yaw);
    c.rotateX(this.pitch);
    return Math.max(9, Math.min(64, (2300 * k * this.zoom) / m.distanceTo(P)));
  }
  flyby(t) {
    const h = t.path.at(t.p, {});
    if (!this.spot || Math.hypot(this.spot.x - h.x, -this.spot.z - h.y) > t.len + 170) {
      const p = Math.min(t.path.len - 1, t.p + 150 + t.v * 4),
        a = t.path.at(p, {}),
        pc = t.path.piece(p),
        al = alongside(this.g.lines, pc.line, pc.s0 + p - pc.p0, 60),
        left = al[0].off,
        right = al.at(-1).off,
        st = this.byStation(a.x, a.y, 230),
        o = -left < right ? left - (st ? 9 : 5.5) : right + (st ? 9 : 5.5);
      const x = a.x + a.ty * o,
        y = a.y - a.tx * o;
      this.spot = V(x, Math.max(a.z + (st ? 5.4 : 1.9), this.g.tiles.height(x, y) + 1.7), -y);
      this.cut = true;
    }
    return this.look(this.spot, h.x, h.y, h.z + 2);
  }
  platform(t) {
    const g = this.g,
      s = t.stops[t.si];
    if (this.pfFor !== s) {
      this.pfFor = s;
      this.spot = null;
      this.cut = true;
    }
    const h = t.path.at(t.p, {});
    if (!this.spot) {
      const pc = t.path.piece(s.p),
        st = g.stations.live.get(s.c),
        road = st?.sides.flatMap((q) => q.roads).find((q) => q.line === pc.line),
        sgn = road?.sgn ?? -1;
      const a = t.path.at(Math.max(0, s.p - 18), {}),
        o = sgn * (EDGE + 1.15);
      this.spot = V(a.x + a.ty * o, a.z + PH + 1.66, -(a.y - a.tx * o));
      if (!road) this.pfFor = null;
    }
    return this.look(this.spot, h.x, h.y, h.z + 2.2, 0.8);
  }
  signal(t) {
    const q = t.path.sig[Math.min(t.sg, t.path.sig.length - 1)];
    if (this.sgFor !== q) {
      this.sgFor = q;
      this.spot = null;
      this.cut = true;
    }
    const h = t.path.at(t.p, {});
    if (!q) return 50;
    if (!this.spot) {
      const a = t.path.at(Math.min(t.path.len, q.p + 9), {});
      this.spot = V(a.x - a.ty * 3.4, a.z + 6.6, -(a.y + a.tx * 3.4));
    }
    return this.look(this.spot, h.x, h.y, h.z + 2.2, 0.8);
  }
  /** the side away from the neighbouring track, held steady while it does not matter */
  openSide(t) {
    const pc = t.path.piece(t.p),
      al = alongside(this.g.lines, pc.line, pc.s0 + t.p - pc.p0, 9),
      r = al.some((q) => q.off > 1),
      l = al.some((q) => q.off < -1);
    if (this.cut || !this.os) this.os = !l ? 1 : !r ? -1 : 1;
    return this.os;
  }
}
