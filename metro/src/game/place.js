// Puts the cars of a train on the track.
import { BOGIE } from './views.js';

const A = {};
const B = {};
/**
 * @param {import('three').Object3D[]} cars the first one leads, @param {import('../sim/line.js').Line} line
 * @param {number} s middle of the train along the line, @param {1|-1} dir, @param {number} carL
 */
export function placeCars(cars, line, s, dir, carL) {
  const n = cars.length;
  for (let i = 0; i < n; i++) {
    const m = s + dir * ((n - 1) / 2 - i) * carL;
    const [f, r] = [m + dir * carL * BOGIE, m - dir * carL * BOGIE];
    const p = line.at(f, dir, line.crossing(-dir, f), A);
    const q = line.at(r, dir, line.crossing(-dir, r), B);
    const c = cars[i];
    c.position.set((p.x + q.x) / 2, (p.z + q.z) / 2, -(p.y + q.y) / 2);
    c.rotation.set(-(p.cant + q.cant) / 2, Math.atan2(p.y - q.y, p.x - q.x), Math.atan2(p.z - q.z, Math.hypot(p.x - q.x, p.y - q.y)), 'YZX');
    c.updateMatrixWorld(true);
  }
}
/** distance along the line of the middle of car i */
export const carAt = (t, i) => t.s + t.dir * ((t.rake.cars - 1) / 2 - i) * t.rake.carL;
