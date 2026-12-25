// Turns what a train is doing into what its sound needs to know.
import { BLEND } from '../sim/physics.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** the camera views that are not simply "beside the train" */
const PLACE_OF = { cab: 'cab', desk: 'cab', guard: 'cab', seat: 'coach', aisle: 'coach', lean: 'door', door: 'door', bogie: 'under', coupler: 'under', panto: 'door' };
const CAB = 4; // metres behind the front, or ahead of the back, that are cab
const AT_THE_DOOR = 2.4; // closer to the middle of the track than this and the camera must be on the train itself

/**
 * where on the train the listener is
 * @param {{cam?: string, view: string, ear?: number, off?: number}} env from the game @param {number} length of the train in metres
 * @returns {'cab' | 'coach' | 'door' | 'under' | 'out'}
 */
export function placeOf(env, length) {
  if (env.cam) return PLACE_OF[env.cam] || 'out';
  const ear = env.ear ?? 3;
  if (env.view === 'cab') return ear < CAB || ear > length - CAB ? 'cab' : 'coach';
  return (env.off ?? 1) < AT_THE_DOOR ? 'door' : 'out';
}
/** how much of the braking the motors do at this speed: they let go below walking pace and the blocks take over */
export const electricShare = (rake, v) => (rake.regen ? clamp((v - BLEND[0]) / (BLEND[1] - BLEND[0])) : 0);

/** 0..1, which train of its kind this is: the same one always sounds the same */
const unitOf = (t) => ((parseInt(t.trip?.n, 10) || 0) * 0.6180339) % 1;

const own = { who: 0 };
/** @param {object} player @param {{ear: number, off: number, near: number, place: string, earV?: number}} listener @returns {object} the same object every time, filled in afresh */
export function drive(player, listener) {
  const t = player.t;
  const { rake, v } = t;
  const share = player.brake / rake.brake; // 1 is full service
  const electric = player.emergency ? 0 : electricShare(rake, v) * 0.88;
  own.rake = t.rakeId;
  own.unit = unitOf(t);
  own.p = t.p;
  own.v = v;
  own.a = v > 0.05 ? t.a : 0;
  own.pull = player.power * Math.min(1, rake.baseV / Math.max(v, 0.1));
  own.brake = v < 0.02 ? Math.max(share, 0.3) : share * (1 - electric);
  own.regen = Math.min(1, share) * electric;
  own.cars = t.cars;
  own.load = clamp(t.pax / (t.cars * rake.crush || 1));
  own.curv = t.path.curv(t.p);
  own.ear = listener.ear;
  own.earV = listener.earV || 0;
  own.off = listener.off;
  own.level = listener.near;
  own.place = listener.place;
  return own;
}

const QUIET = 0.02;
const SOUND = 343; // m/s
const ids = new WeakMap();
let count = 0;
/** a small number for each train, so the audio thread notices when it is given another one */
const idOf = (train) => ids.get(train) ?? (ids.set(train, ++count), count);

/** what another train's motorman is doing, read from how it moves */
function handling(other) {
  const { rake, v } = other;
  const a = other.a || 0;
  const pull = a > 0.04 ? clamp(a / (rake.aMax || 0.5)) * Math.min(1, rake.baseV / Math.max(v, 0.1) || 1) : 0;
  const share = v < 0.02 ? 0.3 : a < -0.12 ? clamp(-a / (rake.brake || 0.8)) : 0;
  const electric = electricShare(rake, v);
  return { a, pull, brake: v < 0.02 ? share : share * (1 - electric), regen: share * electric };
}
// asked for every train around at every picture: nothing is made anew for those that cannot be heard
const front = {};
const beside = {};
const SILENT = Object.freeze({ loud: 0, pan: 0, state: null });
/**
 * Another train as heard from where the listener is.
 * @param {object} other the train @param {{x: number, y: number, vx: number, vy: number, lx?: number, ly?: number}} me listener on the map: place, speed in m/s and, if known, the way they look
 * @returns {{loud: number, pan: number, state: object | null}} pan -1 left to 1 right; loud 0 and no state when it is out of earshot
 */
export function meet(other, me) {
  const at = other.path.at(other.p, front);
  const along = (at.x - me.x) * at.tx + (at.y - me.y) * at.ty; // listener is this far behind its front
  const back = clamp(along, 0, other.len);
  const near = other.path.at(Math.max(0, other.p - back), beside);
  const dx = near.x - me.x;
  const dy = near.y - me.y;
  const off = Math.max(3, Math.abs(dx * near.ty - dy * near.tx));
  const beyond = Math.max(0, -along, along - other.len);
  const level = 0.95 / (1 + (Math.max(0, off - 4) / 13) ** 2);
  const loud = level / (1 + (beyond / 26) ** 2);
  if (loud <= QUIET) return SILENT;
  const earV = other.v - (me.vx * at.tx + me.vy * at.ty);
  // while it is still coming its notes are raised, once it is going they are lowered; beside it they are true
  const slant = (along < 0 ? 1 : along > other.len ? -1 : 0) * (beyond / Math.hypot(beyond, off));
  return {
    loud,
    pan: panOf(me, dx, dy),
    state: {
      who: idOf(other),
      rake: other.rakeId,
      unit: unitOf(other),
      p: other.p,
      v: other.v,
      ...handling(other),
      cars: other.cars,
      load: clamp(other.pax / (other.cap || 1)),
      curv: other.path.curv(other.p),
      ear: along,
      earV,
      off,
      bend: 1 + (slant * earV) / SOUND,
      level,
      place: 'out',
    },
  };
}
/** which side of the listener something is on. Without a look direction the way they are moving has to do. */
export function panOf(me, dx, dy) {
  const fx = me.lx ?? me.vx;
  const fy = me.ly ?? me.vy;
  const ahead = Math.hypot(fx, fy);
  const far = Math.hypot(dx, dy);
  if (ahead < 0.5 || far < 0.5) return 0;
  return clamp((dx * fy - dy * fx) / (ahead * far), -1, 1) * 0.75;
}
