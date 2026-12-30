// Where things are in a car: doors, windows, seats, standing room, bogies. Plain numbers only, so it can be tested without a screen.
// Car frame: x towards the front of the train, y up from the rail, z to the right; the origin is the middle of the car.

export const DOOR_W = 1.4; // clear opening of one doorway
export const DOOR_FOOT = 1.1; // the doorway from its sill to its head, above the rail
export const DOOR_HEAD = 3.02;
export const FLOOR = 1.13;
export const WALL = 0.1; // thickness of the side wall
export const GAP = 0.34; // from the end wall of a car to the coupling point
export const TIP = 0.16; // from the tip of the nose to the coupler face
export const WHEEL_R = 0.43;
export const AXLES = 1.15; // half the wheelbase of a bogie
export const SEAT_D = 0.47; // depth of a bench
const SEAT_W = 0.46; // room for one person on a bench

/** distance between doorways: the cab ends need room for the nose, so the doors sit a little closer than a quarter car */
const pitchOf = (rake) => (rake.doors === 4 ? 5.36 : (rake.carL * 0.92) / rake.doors);

/**
 * Door centres of a car, the same for every car of the train so that platform screen doors can match them.
 * @param {import('../../sim/rakes.js').Rake} rake
 * @returns {number[]} x in the car frame, from the rear to the front
 */
export function doorSpots(rake) {
  const p = pitchOf(rake);
  return Array.from({ length: rake.doors }, (_, i) => (i - (rake.doors - 1) / 2) * p);
}

/** stretches of side wall between the doorways: `{x0, x1}` */
export function bays(rake) {
  const d = doorSpots(rake);
  return d.slice(1).map((x, i) => ({ x0: d[i] + DOOR_W / 2, x1: x - DOOR_W / 2 }));
}

/** half the inside width at seat height */
export const innerHalf = (rake) => rake.width / 2 - WALL - 0.02;

/** the benches: `{x0, x1, side, n}`; end benches exist only in cars without a cab */
export function benches(rake, cab = false) {
  const last = doorSpots(rake).at(-1) + DOOR_W / 2;
  const end = rake.carL / 2 - GAP - 0.2;
  const list = bays(rake).map((b) => ({ x0: b.x0 + 0.22, x1: b.x1 - 0.22 }));
  const tail = { x0: -end, x1: -last - 0.22 };
  if (tail.x1 - tail.x0 > SEAT_W * 2) {
    list.unshift(tail);
    if (!cab) list.push({ x0: last + 0.22, x1: end });
  }
  return list.flatMap((b) => [-1, 1].map((side) => ({ ...b, side, n: Math.floor((b.x1 - b.x0) / SEAT_W) })));
}

/**
 * Seats that exist in every car of the train.
 * @param {import('../../sim/rakes.js').Rake} rake
 * @param {boolean} [cab] true: the list for the cab car, in its own frame with the cab at +x; false: for the cars between; left out: only those in both
 * @returns {{x: number, z: number, yaw: number}[]} the middle of the seat and the way the sitter faces, as `rotation.y` of a figure made facing +x
 */
export function SEATS(rake, cab) {
  const edge = doorSpots(rake).at(-1);
  const z = innerHalf(rake) - SEAT_D / 2 - 0.02;
  return benches(rake, cab === true)
    .filter((b) => cab !== undefined || Math.abs((b.x0 + b.x1) / 2) < edge)
    .flatMap((b) => {
      const w = (b.x1 - b.x0) / b.n;
      return Array.from({ length: b.n }, (_, i) => ({ x: b.x0 + (i + 0.5) * w, z: b.side * z, yaw: (b.side * Math.PI) / 2 }));
    });
}

/**
 * Standing places, clear of the benches, the poles and the moving doors. The ones people like best come first: by the doors, then along the middle.
 * @param {import('../../sim/rakes.js').Rake} rake
 * @returns {{x: number, z: number}[]}
 */
export function STAND(rake) {
  const zd = innerHalf(rake) - 0.42;
  const doors = doorSpots(rake).flatMap((x) =>
    [-1, 1].flatMap((s) => [
      { x: x - 0.45, z: s * zd },
      { x: x + 0.45, z: s * zd },
      { x: x - 0.42, z: s * zd * 0.42 },
      { x: x + 0.42, z: s * zd * 0.42 },
    ]),
  );
  const aisle = bays(rake).flatMap((b) => {
    const n = Math.floor((b.x1 - b.x0) / 0.62);
    return Array.from({ length: n }, (_, i) => ({ x: b.x0 + ((i + 0.5) * (b.x1 - b.x0)) / n, z: i % 2 ? 0.34 : -0.34 }));
  });
  return [...doors, ...aisle];
}

/**
 * Window openings of one side as `{u0, u1, v0, v1, ru, rv}`, u along the car and v up.
 * @param {{n: number, y0: number, y1: number, r: number, gap: number, side: number}} win from looks.js
 * @param {boolean} cab the car has a cab at +x
 */
export function windowsOf(rake, win, cab) {
  const last = doorSpots(rake).at(-1) + DOOR_W / 2;
  const end = rake.carL / 2 - GAP;
  const cut = (x0, x1, n) => {
    const w = (x1 - x0 - (n - 1) * win.gap) / n;
    return Array.from({ length: n }, (_, i) => ({ u0: x0 + i * (w + win.gap), u1: x0 + i * (w + win.gap) + w, v0: win.y0, v1: win.y1, ru: win.r, rv: win.r }));
  };
  const list = bays(rake).flatMap((b) => cut(b.x0 + win.side, b.x1 - win.side, win.n));
  const small = Math.min(1.3, end - last - win.side - 0.45);
  if (small < 0.5) return list;
  const tail = [-(last + win.side + small), -(last + win.side)];
  return [...cut(...tail, 1), ...list, ...(cab ? [] : cut(-tail[1], -tail[0], 1))];
}

/** middle of the bogies, from the middle of the car */
export const bogieAt = (rake) => rake.carL * 0.335;

/** half width of the outside at height y (metres above the rail): upright to the waist, leaning in above it, tucked in at the sill */
export function halfWidth(rake, y) {
  const up = Math.max(0, (y - 1.9) / 1.3);
  const low = Math.max(0, (1.12 - y) / 0.35);
  return rake.width / 2 - 0.125 * up ** 1.8 - 0.045 * low * low;
}
export const EAVE = 3.2; // where the side wall turns into the roof
/** top of the bare roof, under the air conditioners */
export const crown = (rake) => rake.height - 0.22;

/** outline of the roof from the eave to the middle: `[y, half width]` */
export function roofLine(rake, n = 9) {
  const h = halfWidth(rake, EAVE);
  const k = 2 / 2.5;
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * (Math.PI / 2);
    return [EAVE + (crown(rake) - EAVE) * Math.sin(a) ** k, i === n ? 0 : h * Math.cos(a) ** k];
  });
}
