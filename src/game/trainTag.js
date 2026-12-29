// Which train is that? In an outside view, press I or click one: a small quiet line over it says what it is and where it goes.
import { keptWaiting } from '../sim/precedence.js';
import { isEmpty, leavesAt } from '../sim/empties.js';
import * as THREE from 'three';
import { carFrame } from '../world/trains.js';
import { h, hm } from '../ui/dom.js';

const REACH = 1600; // metres from the camera within which a train can be picked
const STAY = 7; // seconds the label stays
const FADE = 1.2; // the last of them, while it fades
const HALF_W = 1.83;
const TALL = 4.3;
const boxAt = new THREE.Box3();
const inverse = new THREE.Matrix4();
const ray = new THREE.Raycaster();
const spot = new THREE.Vector3();
const local = new THREE.Ray();

/** the same for a rake that carries nobody */
function emptyRake(train, name, now) {
  const { trip } = train;
  const [from, to] = [trip.s[0][0], trip.to].map(name);
  const forms = trip.as ? `, then the ${hm(trip.as[1])} to ${name(trip.as[0])}` : ', done for the day';
  return {
    title: `Empty rake, ${trip.c} cars`,
    short: 'Empty rake',
    from,
    to: to + forms,
    left: hm(leavesAt(trip) / 60),
    due: hm(trip.s.at(-1)[1]),
    now: waiting(train, now) || 'Takes no passengers',
  };
}
/** whom a train at a red signal waits for, or '' */
const waiting = (train, now) => (train.heldFor?.first && train.heldFor.until > now && keptWaiting(train, now) ? `Waiting: ${train.heldFor.why}` : '');
/** the words on the label */
export function describe(train, net, now = 0) {
  const { trip } = train;
  const name = (c) => net.stations[c]?.n || c;
  if (isEmpty(trip)) return emptyRake(train, name, now);
  const kind = trip.k === 'X' ? trip.nm || 'Express' : `${trip.f ? 'Fast' : 'Slow'} local, ${trip.c} cars`;
  const next = train.next?.();
  const late = Math.round((train.delay || 0) / 60);
  return {
    title: `${trip.n} ${kind}`,
    short: trip.k === 'X' ? kind : `${trip.n} ${trip.f ? 'Fast' : 'Slow'}`,
    from: name(trip.fr || trip.s[0][0]),
    to: name(trip.to) + (trip.at ? `, change at ${name(trip.at)}` : ''),
    left: hm(trip.s[0][1]),
    due: hm(trip.s.at(-1)[1]),
    now: waiting(train, now) || `${next ? `Next ${name(next.c)}, ` : ''}${late > 0 ? `${late} min late` : 'on time'}`,
  };
}
export class TrainTag {
  constructor(game) {
    this.g = game;
    this.el = h(
      'div#tag',
      { hidden: true, role: 'status' },
      (this.title = h('span.tag-no')),
      (this.from = h('span')),
      h('span', { 'aria-hidden': 'true' }, '→'),
      (this.to = h('b.tag-to')),
    );
    game.hud.el.append(this.el);
  }
  /** the train under a place on the screen, with the number of the coach */
  find(x, y) {
    const { cam, traffic } = this.g;
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), cam);
    let best = null;
    for (const t of traffic) {
      const head = t.path.at(t.p, {});
      if (Math.hypot(head.x - cam.position.x, head.y + cam.position.z) > REACH + t.len) continue;
      const L = t.rake.carLen;
      for (let i = 0; i < Math.ceil(t.len / L); i++) {
        const f = carFrame(t, (i + 0.5) * L, L, false, {});
        const away = Math.hypot(f.x - cam.position.x, f.y + cam.position.z);
        if (away > REACH) continue;
        const slack = 0.3 + away * 0.012; // far trains are small: allow a near miss
        boxAt.min.set(-L / 2, -slack, -HALF_W - slack);
        boxAt.max.set(L / 2, TALL + slack, HALF_W + slack);
        local.copy(ray.ray).applyMatrix4(inverse.copy(f.m).invert());
        const hit = local.intersectBox(boxAt, spot);
        const d = hit && hit.distanceTo(local.origin);
        if (hit && (!best || d < best.d)) best = { d, t, car: i };
      }
    }
    return best;
  }
  click(x, y) {
    if (this.g.cams.inside) return;
    const hit = this.find(x, y);
    if (!hit || hit.t === this.on?.t) return this.hide();
    this.show(hit);
  }
  /** the I key: names the train in the middle of the picture, or takes the name away */
  toggle() {
    if (this.on) return this.hide();
    if (this.g.cams.inside) return this.g.hud.message({ kind: 'info', text: 'Train names show in the outside views' });
    const hit = this.find(innerWidth / 2, innerHeight / 2) || this.middle();
    if (hit) this.show(hit);
  }
  /** the train whose nearest coach is seen closest to the middle of the picture */
  middle() {
    const { cam, traffic } = this.g;
    let best = null;
    for (const t of traffic) {
      const L = t.rake.carLen;
      for (let car = 0; car < Math.ceil(t.len / L); car++) {
        const f = carFrame(t, (car + 0.5) * L, L, false, {});
        if (Math.hypot(f.x - cam.position.x, f.y + cam.position.z) > REACH) continue;
        spot.set(f.x, f.z + 2, -f.y).project(cam);
        const off = Math.hypot(spot.x, spot.y);
        if (spot.z < 1 && off < 1 && (!best || off < best.off)) best = { t, car, off };
      }
    }
    return best;
  }
  show(hit) {
    Object.assign(this, { on: hit, left: STAY });
    this.el.hidden = false;
    this.write();
  }
  write() {
    const d = describe(this.on.t, this.g.net, this.g.sim.t);
    this.title.textContent = d.short;
    this.from.textContent = d.from;
    this.to.textContent = d.to;
    this.el.setAttribute('aria-label', `${d.title}, ${d.from} ${d.left} to ${d.to} ${d.due}. ${d.now}`);
  }
  hide() {
    this.on = null;
    this.el.hidden = true;
  }
  /** keeps the label over the coach that was clicked */
  update(dt) {
    if (!this.on) return;
    const { t, car } = this.on;
    this.left -= dt;
    if (this.left < 0 || t.gone || this.g.cams.inside || !this.g.traffic.includes(t)) return this.hide();
    const L = t.rake.carLen;
    const f = carFrame(t, (car + 0.5) * L, L, false, (this.f ||= {}));
    spot.set(f.x, f.z + 5.4, -f.y).project(this.g.cam);
    const seen = spot.z < 1 && Math.abs(spot.x) < 1.1 && Math.abs(spot.y) < 1.1;
    this.el.style.visibility = seen ? 'visible' : 'hidden';
    this.el.style.opacity = Math.min(1, this.left / FADE).toFixed(2);
    const x = Math.min(innerWidth - 150, Math.max(150, ((spot.x + 1) / 2) * innerWidth));
    const y = Math.min(innerHeight - 90, Math.max(120, ((1 - spot.y) / 2) * innerHeight));
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    if (Math.floor(this.left) !== this.sec) {
      this.sec = Math.floor(this.left);
      this.write();
    }
  }
}
