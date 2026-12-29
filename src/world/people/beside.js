// What passes close by a train: people in its doorways draw in when another train is on the next track, so that nobody touches anybody.

const SEEN = 270; // metres from the camera within which people are drawn, and the length of a coach
const AHEAD = 30; // metres before the end of the other train at which people begin to draw in
const step = (a, b, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const INSET = 0.12; // how far back they stand where the tracks are closest

/**
 * The vehicles near the camera, from the frames of the last picture.
 * @param {object[]} trains, @param {object[]} still vehicles standing in the yards, @param {number} cx, @param {number} cy camera
 * @returns {{t: object|null, x: number, y: number, dx: number, dy: number, half: number}[]}
 */
export function vehicles(trains, still, cx, cy) {
  const out = [];
  const add = (t, x, y, dx, dy, half) => {
    if (Math.abs(x - cx) < SEEN && Math.abs(y - cy) < SEEN) out.push({ t, x, y, dx, dy, half });
  };
  for (const t of trains) for (const f of t.lf ? [t.lf, ...(t.frames || [])] : t.frames || []) if (f.m) add(t, f.x, f.y, f.dx, f.dy, t.rake.carLen / 2);
  for (const { m, r } of still) {
    const e = m.elements;
    const l = Math.hypot(e[0], e[2]) || 1;
    add(null, e[12], -e[14], e[0] / l, -e[2] / l, (r?.carLen || 21.4) / 2);
  }
  return out;
}
/** those of the vehicles that could be beside a coach of train t with the frame f */
export const besideCoach = (list, t, f) =>
  list.filter((o) => {
    if (o.t === t) return false;
    const [x, y] = [o.x - f.x, o.y - f.y];
    return Math.abs(y * f.dx - x * f.dy) < 8 && Math.abs(x * f.dx + y * f.dy) < o.half + AHEAD + 13;
  });
/**
 * How much room there is outside a door.
 * @param {object[]} list from besideCoach, @param {number} x, @param {number} y place on the middle line of the train at the door
 * @param {{dx: number, dy: number}} f direction of the coach, @param {number} side 1 left, -1 right of that direction
 * @returns {{lean: number, inset: number}} the share 0..1 of the leaning out that is left, and by how many metres to stand further in
 */
export function roomOutside(list, x, y, f, side) {
  let lean = 1;
  let inset = 0;
  for (const o of list) {
    const [ex, ey] = [x - o.x, y - o.y];
    const across = Math.abs(ey * o.dx - ex * o.dy);
    if ((-ey * f.dx + ex * f.dy) * side <= 0) continue; // on the other side of this train
    const near = 1 - step(0, AHEAD, Math.abs(ex * o.dx + ey * o.dy) - o.half);
    lean = Math.min(lean, 1 - near * (1 - step(4.9, 5.7, across)));
    inset = Math.max(inset, near * INSET * (1 - step(4.4, 5, across)));
  }
  return { lean, inset };
}
