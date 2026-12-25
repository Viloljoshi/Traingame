// Where the passengers inside a coach sit and stand, worked out from its doors and kept, so drawing them costs next to nothing.
import { rng } from '../../sim/random.js';
import { carDoors } from './doors.js';
import { newPose } from './anatomy.js';
import { ride, sit } from './poses.js';
import { someone } from './wardrobe.js';

const WALL = 1.62; // from the middle of the car to the back of the window seats
const SIDE = 0.39; // width of a seat
const LOBBY = [-0.64, -0.21, 0.21, 0.64]; // places across a door's lobby along the car
const ACROSS = [-0.84, -0.42, 0, 0.42, 0.84];
export const VARIANTS = 5;
const cache = new Map();

const shuffle = (list, R) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** benches three and three across the car as saloon.js builds them, or along the walls in air-conditioned trains: [x, y, yaw] */
function seats(a, b, ac) {
  const out = [];
  if (b - a < 0.7) return out;
  if (ac) {
    for (let x = a + 0.35; x < b - 0.25; x += 0.47) for (const s of [1, -1]) out.push([x, s * (WALL - 0.12), s * -1.571]);
    return out;
  }
  const rows = [[a + 0.28, 1]];
  if (b - a > 1.6) rows.push([b - 0.28, -1]);
  if (b - a > 3) rows.push([(a + b) / 2 + 0.24, 1], [(a + b) / 2 - 0.24, -1]);
  for (const [x, dir] of rows) for (const s of [1, -1]) for (let k = 0; k < 3; k++) out.push([x - dir * 0.02, s * (WALL - 0.2 - k * SIDE), dir > 0 ? 0 : Math.PI]);
  return out;
}
/** places to stand: [x, y] */
function floor(doors, x0, x1, ac) {
  const out = [];
  for (const m of doors) for (const x of LOBBY) for (const y of ACROSS) out.push([m + x, y]);
  const edges = [x0, ...doors.flatMap((m) => [m - 0.72, m + 0.72]), x1];
  for (let i = 0; i < edges.length; i += 2)
    for (let x = edges[i] + 0.38; x < edges[i + 1] - 0.36; x += 0.47) for (const y of ac ? [-0.62, 0, 0.62] : [-0.24, 0.24]) out.push([x, y]);
  return out;
}
/**
 * The passengers of one coach, by the door they are nearest to.
 * @param {string} id rake, @param {object} rake, @param {boolean} cab, @param {boolean} ladies, @param {number} variant 0..VARIANTS-1
 * @returns {{x: number, sides: {sit: object[], stand: object[]}[], sit: object[], stand: object[]}[]} for every door its people at the left and right
 * side of the car and those in the middle; each list in random order, so any first part of it is a thinner crowd
 */
export function passengers(id, rake, cab, ladies, variant) {
  const key = `${id}${cab}${ladies}${variant}`;
  if (cache.has(key)) return cache.get(key);
  const R = rng(variant * 97 + key.length * 7 + 3);
  const doors = carDoors(id, rake, cab).map((d) => d.x);
  const [x0, x1] = [-rake.carLen / 2 + 0.3, rake.carLen / 2 - (cab ? 2.7 : 0.3)];
  const bays = doors.map((x) => ({ x, sides: [0, 1].map(() => ({ sit: [], stand: [] })), sit: [], stand: [] }));
  const nearest = (x) => bays.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
  const person = (x, y, yaw, make) => {
    const who = someone(R(), ladies ? 'women' : R() < 0.8 ? 'men' : undefined);
    return { x, y, yaw, who, pose: make(newPose(), who, R() * 60) };
  };
  const edges = [x0, ...doors.flatMap((m) => [m - 0.72, m + 0.72]), x1];
  for (let i = 0; i < edges.length; i += 2)
    for (const [x, y, yaw] of seats(edges[i], edges[i + 1], rake.ac)) {
      const b = nearest(x);
      (Math.abs(y) > 1.3 ? b.sides[y > 0 ? 0 : 1].sit : b.sit).push(person(x, y, yaw, sit));
    }
  for (const [x, y] of floor(doors, x0, x1, rake.ac)) {
    const b = nearest(x);
    const edge = Math.abs(y) > 0.6;
    const yaw = edge && R() < 0.6 ? Math.sign(y) * 1.571 + (R() - 0.5) * 1.2 : R() * 6.28;
    (edge ? b.sides[y > 0 ? 0 : 1].stand : b.stand).push(person(x + (R() - 0.5) * 0.02, y + (R() - 0.5) * 0.02, yaw, ride));
  }
  const mixed = bays.map((b) => ({
    x: b.x,
    sides: b.sides.map((s) => ({ sit: shuffle(s.sit, R), stand: shuffle(s.stand, R) })),
    sit: shuffle(b.sit, R),
    stand: shuffle(b.stand, R),
  }));
  cache.set(key, mixed);
  return mixed;
}
