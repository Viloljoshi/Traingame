// The passengers of the trains: packed inside, standing in the doorways, and in the rush hanging out of them.
import { FLOOR, aboard, carDoors, doorFolk, doorman, doorway, hasCab, settleAboard, trainDoors, turned } from './people/doors.js';
import { besideCoach, roomOutside } from './people/beside.js';
import { inDoorway } from './people/hanging.js';
import { VARIANTS, passengers } from './people/saloon.js';
import { someone } from './people/wardrobe.js';
import { inPeak } from '../sim/traffic.js';

const DEEP2 = 34 ** 2; // how far one can see people in the middle of a coach, squared
const FRESH = 0.6; // seconds a word from the platform about the doors holds good
const step = (a, b, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/**
 * How far the people in the doorways hang out, 0..1: only in the rush, from well filled trains with open doors, and at speed.
 * @param {object} t train, @param {number} minute of the day
 */
export function hanging(t, minute) {
  if (t.rake.autoDoors || t.express || !inPeak(minute % 1440)) return 0;
  return step(0.5, 0.78, t.pax / t.cap) * step(2.8, 5.5, t.v);
}
/** the shares of the seats and of the standing room that are taken */
export const taken = (load) => ({ seats: Math.min(1, load / 0.22), floor: Math.max(0, Math.min(1, (load - 0.18) / 0.62)) });

export class Riders {
  constructor(people) {
    this.people = people;
    this.clock = 0;
    this.others = []; // the vehicles near the camera, see beside.js
  }
  /** once per picture, before the trains are drawn: the time of the railway in seconds */
  begin(now) {
    this.dt = Math.max(0, Math.min(0.2, now - this.clock));
    this.clock = now;
  }
  /** the people of coach i, whose frame is f; d2 is its distance from the camera squared */
  draw(t, i, f, d2) {
    if (t.aboardAt !== this.clock) {
      t.aboardAt = this.clock;
      settleAboard(t, this.dt);
    }
    const load = aboard(t) / (t.cap || 1);
    // trains on show in the menu have nobody to carry
    if (load < 0.015 || !f.m || !this.people.sees) return;
    const cab = hasCab(t.rake, i, t.cars);
    const flip = turned(i, t.cars) ? -1 : 1;
    this.f = f;
    this.yaw = Math.atan2(f.dy, f.dx);
    const { cx, cy } = this.people;
    // on which side of the train the camera is: 1 left
    const eye = (cx - f.x) * -f.dy + (cy - f.y) * f.dx > 0 ? 1 : -1;
    if (!t.rake.autoDoors) this.doorways(t, i, cab, flip, d2, eye);
    this.inside(t, i, cab, flip, d2, eye, load);
  }
  /** a person at a place of the coach: x ahead, y left in its own directions, z over the floor */
  put(level, x, y, yaw, who, pose) {
    const e = this.f.m.elements;
    this.people.put(
      level,
      e[0] * x + e[4] * FLOOR - e[8] * y + e[12],
      -(e[2] * x + e[6] * FLOOR - e[10] * y + e[14]),
      e[1] * x + e[5] * FLOOR - e[9] * y + e[13],
      yaw,
      who,
      pose,
      1,
    );
  }
  level(x) {
    const { f } = this;
    return this.people.sees(f.x + f.dx * x, f.y + f.dy * x);
  }
  doorways(t, i, cab, flip, d2, eye) {
    const doors = carDoors(t.rakeId, t.rake, cab);
    const first = trainDoors(t).first[i];
    const many = doorway(t);
    if (!many) return;
    const hang = hanging(t, this.clock / 60);
    const shown = (t.shown ||= new Float32Array(200).fill(1));
    const { f } = this;
    const close = besideCoach(this.others, t, f);
    for (let j = 0; j < doors.length; j++) {
      const door = doors[j];
      const q = first + (flip > 0 ? doors.length - 1 - j : j);
      const level = this.level(door.x * flip);
      if (level < 0) continue;
      const folk = doorFolk(t, q);
      const ladies = folk === 'women';
      for (let s = 0; s < 2; s++) {
        const side = s ? -1 : 1;
        if (side !== eye && d2 > DEEP2 * 3) continue;
        const gate = t.gates?.[s];
        const fresh = gate && this.clock - gate.at < FRESH && this.clock >= gate.at - 1;
        const n = q * 2 + s;
        // back into the doorway from inside once the platform has done with it
        if (fresh && gate.empty[q]) shown[n] = 0;
        else shown[n] = Math.min(1, shown[n] + this.dt * 0.9);
        if (shown[n] <= 0) continue;
        const back = (1 - shown[n]) * 0.8;
        const along = door.x * flip;
        const room = roomOutside(close, f.x + f.dx * along, f.y + f.dy * along, f, side);
        const out = hang * (ladies ? 0.35 : 1) * room.lean;
        for (let k = 0; k < many; k++) {
          const who = someone(doorman(t, q, s, k), folk);
          const p = inDoorway(k, who, side, gate?.way || 1, out, door.w / 2, t.v, this.clock, room.inset);
          this.put(level, (door.x * flip + p.x) * flip, (p.y - side * back) * flip, this.yaw + p.yaw, who, p.pose);
        }
      }
    }
  }
  inside(t, i, cab, flip, d2, eye, load) {
    const no = (t.manNo ??= (parseInt(String(t.id).replace(/\D/g, ''), 10) || 7) % 997);
    const bays = passengers(t.rakeId, t.rake, cab, t.form?.[i] === 'ladies', (no + i * 3) % VARIANTS);
    const { seats, floor } = taken(load);
    const yaw = this.yaw + (flip < 0 ? Math.PI : 0);
    const near = eye * flip > 0 ? 0 : 1; // the side of the coach towards the camera, in the coach's own directions
    for (let j = 0; j < bays.length; j++) {
      const b = bays[j];
      const level = this.level(b.x * flip);
      if (level < 0) continue;
      this.some(level, b.sides[near].stand, floor, yaw);
      this.some(level, b.sides[near].sit, seats, yaw);
      if (d2 > DEEP2) continue;
      this.some(level, b.stand, floor, yaw);
      this.some(level, b.sides[1 - near].stand, floor, yaw);
      this.some(level, b.sides[1 - near].sit, seats, yaw);
      this.some(level, b.sit, seats, yaw);
    }
  }
  /** the first part of a list */
  some(level, list, share, yaw) {
    const n = Math.round(list.length * share);
    for (let k = 0; k < n; k++) {
      const q = list[k];
      this.put(level, q.x, q.y, yaw + q.yaw, q.who, q.pose);
    }
  }
}
