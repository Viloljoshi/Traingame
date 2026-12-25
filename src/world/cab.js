// The motorman's cab of the player's train: put together by cabs/plan.js, brought to life here every frame.
import * as THREE from 'three';
import { U } from './uniforms.js';
import { buildCab } from './cabs/plan.js';
import { Card } from './cabs/card.js';
import { LAMP } from './cabs/kit.js';
import { NOTCH } from './cabs/desk.js';
import { OLD_NOTCH } from './cabs/deskOld.js';
import { Needles } from './cabs/needles.js';
import { Screens, readings } from './cabs/screens.js';
import { bake, flatPane } from './cabs/light.js';
import { geometryOf, inCab, sharedValues, three } from './cabs/material.js';
import { GLOWS, glassMesh } from './cabs/glass.js';
import { swing, wiperGeometry, wiperMesh, wiperPlan } from './cabs/wipers.js';
import { Build, stuff } from './cabs/build.js';

const STROKES = [0, 0.9, 1.7]; // wiper strokes a second at each switch position
const REWET = 0.22; // how fast wiped glass gets covered in drops again, in strokes' worth a second
const DIAL_GLOW = [0.95, 0.88, 0.62];
const m4 = new THREE.Matrix4();
const v3 = new THREE.Vector3();
const near = (a, b, k) => a + (b - a) * Math.min(1, k);

/** the cab of the player's train, seen from inside */
export class Cab {
  /** @param {THREE.Scene} scene @param {object} r an entry of RAKES @param {string} id its name */
  constructor(scene, r, id) {
    this.g = new THREE.Group();
    this.g.matrixAutoUpdate = false;
    scene.add(this.g);
    this.r = r;
    this.scene = scene;
    this.sun = scene.children.find((o) => o.isDirectionalLight);
    this.hemi = scene.children.find((o) => o.isHemisphereLight);
    this.thunk = false;
    const cab = buildCab(r, id);
    this.old = cab.look.style === 'old';
    this.eye = three(cab.eye);
    this.wip = 0;
    this.spin = 0;
    this.val = { speed: 0, bc: 0, bp: 5, mr: 7.4, amps: 0, volts: 1500 };
    this.assemble(cab);
  }
  assemble(cab) {
    const { kit, front, panes, sides } = cab;
    const windows = [...panes, ...sides].map(flatPane);
    const sh = (this.shared = { ...sharedValues(windows, kit.shade), uGlassSky: { value: new THREE.Color() }, uGlassGround: { value: new THREE.Color() } });
    const o = { panes: [...panes, ...sides], shade: kit.shade, f: front };
    this.mat = inCab(new THREE.MeshStandardMaterial({ vertexColors: true }), sh);
    const body = this.put(geometryOf(kit.body, bake(kit.body, o)), this.mat);
    body.receiveShadow = true;
    body.onBeforeRender = (_, __, cam) => sh.uToCar.value.copy(m4.copy(this.g.matrixWorld).invert()).multiply(cam.matrixWorld);
    body.renderOrder = -1; // drawn first, so the values above are ready for the rest and what lies behind the walls is skipped
    const printed = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: kit.sheet.texture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 0, // a share of the slope would lift slanted print over the hands of the gauges
      polygonOffsetUnits: -2,
    });
    this.put(geometryOf(kit.print, bake(kit.print, o)), inCab(printed, sh)).renderOrder = 1;
    const reflections = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.put(geometryOf(kit.covers, bake(kit.covers, o)), inCab(reflections, sh)).renderOrder = 3;
    this.parts = Object.fromEntries(Object.entries(kit.parts).map(([name, p]) => [name, this.part(p, o)]));
    this.needles = new Needles(kit.needles, sh);
    this.g.add(this.needles.mesh);
    this.addScreens(kit, o);
    this.addCard(cab.card, o);
    this.addGlass(cab);
  }
  put(geometry, mat) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.frustumCulled = false;
    this.g.add(mesh);
    return mesh;
  }
  /** something that turns: its origin on its axle */
  part(p, o) {
    const mesh = this.put(geometryOf(p.build, bake(p.build, o), p.o), this.mat);
    mesh.position.copy(three(p.o));
    mesh.userData.axis = three(p.axis).normalize();
    mesh.receiveShadow = true;
    return mesh;
  }
  turn(name, angle) {
    const q = this.parts[name];
    if (q) q.quaternion.setFromAxisAngle(q.userData.axis, angle);
  }
  addScreens(kit, o) {
    this.screens = new Screens(kit.screens);
    const b = new Build();
    const black = stuff('#050607', 0.12);
    for (const s of kit.screens) b.in({ o: s.c, u: s.x, v: s.y, n: s.n }, (q) => q.picture(-s.w / 2, s.w / 2, -s.h / 2, s.h / 2, 0, black, this.screens.region(s.kind)));
    this.screenMat = inCab(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveMap: this.screens.tex }), this.shared);
    this.put(geometryOf(b, bake(b, o)), this.screenMat);
  }
  addCard(c, o) {
    this.card = new Card();
    const b = new Build();
    b.in(c, (q) => q.picture(-c.w / 2, c.w / 2, -c.h / 2, c.h / 2, 0, stuff('#ffffff', 0.5), { u0: 0, v0: 0, u1: 1, v1: 1 }));
    this.put(geometryOf(b, bake(b, o)), inCab(new THREE.MeshStandardMaterial({ vertexColors: true, map: this.card.tex }), this.shared));
  }
  addGlass({ kit, panes, sides, eye }) {
    const { wipers, reach } = wiperPlan(panes);
    this.reach = reach;
    this.glass = glassMesh(panes, sides, this.shared, wipers, reach);
    this.gu = this.glass.material.uniforms;
    this.g.add(this.glass);
    this.gu.uEye.value.copy(three(eye));
    const geometry = wiperGeometry(reach);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
    this.wipers = wipers.map((w) => {
      const { hold, mesh } = wiperMesh(w, reach, geometry, mat);
      this.g.add(hold);
      return mesh;
    });
    this.glows = [
      ...kit.screens.map((s) => ({ at: s.c, r: -Math.sqrt(s.w * s.h) * 0.55, c: [0.1, 0.17, 0.2] })),
      ...kit.shine.map((s) => ({ at: s.o, r: s.r, c: DIAL_GLOW.map((v) => v * 0.16) })),
    ].slice(0, GLOWS);
    this.glows.forEach((w, i) => this.gu.uGlowAt.value[i].set(w.at[0], w.at[2], -w.at[1], w.r));
  }
  /** the sheet of paper with the stops */
  writeCard(p, net) {
    this.card.write(p, net);
  }
  /** once a frame while the cab can be seen or its wipers heard */
  update(dt, p, frame, net) {
    this.g.matrix.copy(frame.m);
    this.g.matrixWorldNeedsUpdate = true;
    const e = frame.m.elements;
    this.rear = frame.dir !== undefined ? frame.dir < 0 : this.isRear(p, e);
    this.light(dt);
    this.read(dt, p);
    this.handles(dt, p);
    this.wipe(dt, p);
    this.lamps(p);
    if (this.screens.due(dt)) this.screens.draw(readings(p, net, this.val));
    this.writeCard(p, net);
  }
  /** is this the cab at the tail of the train, where the guard rides */
  isRear(p, e) {
    const q = p.t.path.at(p.t.p, this.head || (this.head = {}));
    return Math.hypot(q.x - e[12], -q.y - e[14]) > 40;
  }
  light(dt) {
    const s = this.shared;
    const h = this.hemi;
    const night = U.uNight.value;
    const day = (h ? h.intensity : 1) * (1 - 0.5 * night); // eyes used to the dark outside see the walls only as shapes
    const sky = s.uSky.value.copy(h ? h.color : v3).multiplyScalar(day * 6.4);
    const sunUp = this.sun ? this.sun.intensity : 0;
    s.uGround.value.copy(h ? h.groundColor : sky).multiplyScalar(day * 2.4 + sunUp * 0.95);
    s.uBounce.value.setRGB(0.17, 0.165, 0.15).multiplyScalar(day * 2.6 + sunUp * 0.42);
    s.uGlassSky.value.copy(sky).multiplyScalar(0.08);
    s.uGlassGround.value.copy(s.uGround.value).multiplyScalar(0.07);
    this.lit = near(this.lit ?? 0, night > 0.4 && this.rear ? 1 : 0, dt * 6);
    s.uCabLamp.value.setRGB(1, 0.93, 0.78).multiplyScalar(this.lit * 0.75 + night * 0.012);
    s.uLamp.value[LAMP.tube] = this.lit * 2.4;
    s.uLamp.value[LAMP.spot] = night * 1.1;
    s.uLamp.value[LAMP.dial] = night * 0.42;
    this.screenMat.emissiveIntensity = 0.95 - night * 0.62;
  }
  /** what the needles show, following the train with a little lag */
  read(dt, p) {
    const { t } = p;
    const v = this.val;
    const electric = p.brake > 0.1 && t.v > 4 && t.rake.whine !== 'dc'; // the old resistance-controlled trains brake by air alone
    const load = p.power * 480 * (t.v > t.rake.baseV ? t.rake.baseV / t.v : 1) + (electric ? 140 : 0);
    const share = p.brake / t.rake.emerg;
    v.speed = t.v * 3.6;
    v.bc = near(v.bc, share * 5, dt * 5);
    v.bp = near(v.bp, p.emergency ? 0 : 5 - share * 1.6, dt * (p.emergency ? 3 : 1.6));
    v.amps = near(v.amps, load, dt * 7);
    v.mr = 7.6 + 0.55 * Math.sin(U.uTime.value * 0.021);
    v.volts = near(v.volts, 1530 - p.power * 130, dt * 3);
    this.needles.show(v);
  }
  handles(dt, p) {
    const lever = this.rear ? 0 : p.lever;
    const brake = p.emergency ? 1 : Math.max(0, -lever) * 0.72;
    this.hand = near(this.hand ?? lever, lever, dt * 14);
    this.pull = near(this.pull ?? brake, brake, dt * 12);
    // forward for power: the modern handle tilts about the driver's right, the drum's handle turns clockwise
    if (this.old) {
      this.turn('controller', -Math.max(0, this.hand) * 4 * OLD_NOTCH);
      this.turn('brake', 0.5 - this.pull * 2);
    } else {
      this.turn('controller', -this.hand * 4 * NOTCH);
      this.turn('brake', -0.25 + this.pull * 0.93);
    }
    this.turn('headSwitch', (1 - p.lights) * 0.7);
    this.turn('wiperSwitch', (1 - p.wiper) * 0.7);
    this.spin = (this.spin + dt * 23) % (2 * Math.PI);
    this.turn('fan1', this.spin);
    this.turn('fan2', -this.spin * 0.999);
  }
  wipe(dt, p) {
    const speed = STROKES[p.wiper];
    const parked = Math.abs(this.wip % 2) < 0.04;
    if (speed || !parked) {
      const before = Math.floor(this.wip);
      this.wip += dt * (speed || 0.9);
      if (Math.floor(this.wip) !== before) this.thunk = true;
    } else this.wip = 0;
    this.wetting(dt, speed, parked);
    const w = this.wip % 2;
    const angle = swing(this.reach, w < 1 ? w : 2 - w);
    for (const o of this.wipers) o.rotation.z = -angle * o.userData.sense;
    this.gu.uOn.value = speed ? 1 : 0;
    this.gu.uV.value = p.t.v;
  }
  /** strokes made since the glass was last wet all over, and how far it has become wet again since the blades stopped */
  wetting(dt, speed, parked) {
    const { uWip, uIdle } = this.gu;
    if (speed || !parked) {
      if (uIdle.value >= 2) uWip.value = 0;
      uIdle.value = uIdle.value >= 2 ? 0 : Math.max(0, uIdle.value - dt * 3);
      uWip.value += dt * (speed || 0.9);
      return;
    }
    uWip.value = 2 * Math.round(uWip.value / 2);
    uIdle.value = Math.min(2, uIdle.value + dt * REWET);
  }
  /** indicator lamps on the desk and their mirror images in the glass */
  lamps(p) {
    const { t, signal: s } = p;
    const l = this.shared.uLamp.value;
    const blink = p.awsWarn && Math.floor(U.uTime.value * 6) % 2;
    const night = U.uNight.value;
    const on = (name, yes) => (l[LAMP[name]] = yes ? 2.6 - night * 0.7 : 0);
    on('awsBlue', s && s.asp > 1);
    on('awsYellow', s && s.asp === 1 && !blink);
    on('awsRed', s && s.asp === 0 && !blink);
    on('doors', !p.doors && t.rake.autoDoors);
    // the warning system has taken the train: its warning or its speed limit ran out in the moment the emergency brake came on
    this.byAws = p.emergency && (this.byAws || (this.watched && !p.awsWarn && !p.awsLimit));
    this.watched = !p.emergency && !!(p.awsWarn || p.awsLimit);
    on('awsService', p.awsWarn);
    on('awsEmergency', this.byAws);
    on('braking', p.brake > 0.08);
    on('emergency', p.emergency);
    on('panto', true);
    on('power', true);
    on('motoring', p.power > 0.02);
    on('head', p.lights > 0);
    on('bell', p.ready);
    const g = this.gu.uGlow.value;
    this.glows.forEach((q, i) => g[i].setRGB(q.c[0], q.c[1], q.c[2]).multiplyScalar(night));
    if (this.sun) {
      v3.copy(this.sun.position).sub(this.sun.target.position).normalize();
      this.gu.uSunDir.value.copy(v3).transformDirection(m4.copy(this.g.matrix).invert());
      this.gu.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * (1 - night));
    }
  }
}
