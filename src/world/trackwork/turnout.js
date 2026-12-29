// What makes a pair of points: long sleepers under both roads, switch blades with their rods, and the crossing with its nose, wing rails and check rails.
export const GAUGE = 0.838 + 0.036; // from the track centre to the middle of a rail
const PITCH = 0.65; // metres between sleepers
const HALF = 1.375; // of an ordinary sleeper
const APART = 2.85; // metres between two track centres from which each road has sleepers of its own
const BLADE = 7.5; // metres of a switch blade
const FLANGE = 0.11; // from the middle of a rail to the middle of the rail that guards it
const STEEL = '#6b5d54';
const SHINE = '#a7a29c';
const PARTED = 0.8; // metres two roads must come apart for there to be points at all
const MOTOR = 2.1; // metres from the road to the middle of its motor
const FREE = 1.65; // least metres from there to any other track
const RUST = '#4a372c';
const CONCRETE = '#9b9488';

const ease = (u) => u * u * (3 - 2 * u);
/** the road that turns off, d metres from its beginning, with its distance to the right of the line it leaves (a) and of the one it joins (b) */
export function bend({ A, sA, B, sB, bl }, d) {
  const [a, b, w] = [A.at(sA + d, {}), B.at(sB + d, {}), ease(d / bl)];
  const p = {
    x: a.x + (b.x - a.x) * w,
    y: a.y + (b.y - a.y) * w,
    z: a.z + (b.z - a.z) * w,
    tx: a.tx,
    ty: a.ty,
    d,
    roll: A.roll(sA + d) + (B.roll(sB + d) - A.roll(sA + d)) * w,
  };
  const right = (q) => (p.x - q.x) * q.ty - (p.y - q.y) * q.tx;
  return { ...p, a: right(a), b: right(b) };
}
/**
 * Where the parts of a pair of points lie.
 * @param {{A: object, sA: number, B: object, sB: number, bl: number}} j
 * @returns {{sleepers: {on: 'A'|'B'|'', s: number, lo: number, hi: number}[], noses: {on: 'A'|'B', d: number, side: number}[]}}
 * sleepers by the line they are laid along ('' the road between) with their ends to the right of it; noses with the distance along the points and the side to which the other road leaves
 */
export function plan(j) {
  const sleepers = [];
  const noses = [];
  for (let d = 0; d <= j.bl; d += 0.5) {
    const [p, q] = [bend(j, d), bend(j, Math.min(j.bl, d + 0.5))];
    if (Math.abs(p.a) < 2 * GAUGE && Math.abs(q.a) >= 2 * GAUGE) noses.push({ on: 'A', d, side: Math.sign(q.a) });
    if (Math.abs(p.b) >= 2 * GAUGE && Math.abs(q.b) < 2 * GAUGE) noses.push({ on: 'B', d, side: Math.sign(p.b) });
  }
  for (const [on, line, from] of [
    ['A', j.A, j.sA],
    ['B', j.B, j.sB],
  ])
    // prettier-ignore
    for (let s = Math.ceil(from / PITCH) * PITCH; s < from + j.bl; s += PITCH) {
      const p = bend(j, s - from);
      const [mine, other] = on === 'A' ? [p.a, p.b] : [p.b, p.a];
      if (line.flag(s) === 1) continue;
      if (Math.abs(mine) < APART && Math.abs(mine) <= Math.abs(other) && Math.abs(mine) > 0.04) sleepers.push({ on, s, lo: Math.min(0, mine) - HALF, hi: Math.max(0, mine) + HALF });
      else if (on === 'A' && Math.abs(mine) >= APART && Math.abs(other) >= APART) sleepers.push({ on: '', s: s - from, lo: -HALF, hi: HALF });
    }
  return { sleepers, noses };
}
/** a place of a line with its cant, and one o metres to the right of it, up or down the slope of the sleeper */
export const placed = (line, s) => ({ ...line.at(s, {}), roll: line.roll(s) });
export const beside = (p, o) => ({ ...p, x: p.x + p.ty * o, y: p.y - p.tx * o, z: p.z + o * p.roll });
/** a rail-like bar from below the rail head up to `top`, along places that may drift sideways */
function strip(m, places, width, top, hex) {
  if (places.length < 2) return;
  const w = width / 2;
  m.sweep(places, [[-w, -0.15], [-w, top], [w, top], [w, -0.15]], hex); // prettier-ignore
}
const range = (a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

function layNose(m, j, { on, d, side }) {
  const from = on === 'A' ? j.sA : j.sB;
  const line = j[on];
  const way = on === 'A' ? 1 : -1; // the nose opens towards the middle of the points
  const main = (e, o) => beside(placed(line, from + d + way * e), o);
  const turned = (e, o) => {
    const p = bend(j, Math.max(0, Math.min(j.bl, d + way * e)));
    return beside({ ...p, ...headingOf(j, p.d) }, o);
  };
  // the solid casting between the two rails behind the nose
  const top = -0.012;
  for (const [a, b] of [
    [0.1, 0.9],
    [0.9, 1.9],
  ]) {
    // prettier-ignore
    const q = [main(a, side * GAUGE), main(b, side * GAUGE), turned(b, -side * GAUGE), turned(a, -side * GAUGE)].map((p) => [p.x, p.y, p.z + top]);
    m.quad(...(side * way > 0 ? q.reverse() : q), a < 0.5 ? SHINE : STEEL);
  }
  const p = main(0.4, side * GAUGE);
  m.box(p.x, p.y, p.z - 0.178, 3.6, 0.62, 0.03, Math.atan2(p.ty, p.tx), RUST, p.roll);
  const flare = (e, end) => Math.max(0, Math.abs(e) - end) * 0.09;
  // wing rails on the wheel's side of the nose, check rails at the rail opposite
  strip(m, range(-0.3, 1.9).map((e) => main(e, side * (GAUGE - FLANGE - flare(e, 1.2)))), 0.055, 0, SHINE); // prettier-ignore
  strip(m, range(-0.3, 1.9).map((e) => turned(e, -side * (GAUGE - FLANGE - flare(e, 1.2)))), 0.055, 0, SHINE); // prettier-ignore
  strip(m, range(-1.9, 2.1, 8).map((e) => main(e, -side * (GAUGE - FLANGE - flare(e, 1.3)))), 0.06, 0.025, STEEL); // prettier-ignore
  strip(m, range(-1.9, 2.1, 8).map((e) => turned(e, side * (GAUGE - FLANGE - flare(e, 1.3)))), 0.06, 0.025, STEEL); // prettier-ignore
}
function headingOf(j, d) {
  const [a, b] = [bend(j, Math.max(0, d - 1)), bend(j, Math.min(j.bl, d + 1))];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { tx: (b.x - a.x) / l, ty: (b.y - a.y) / l };
}
/** the blade that stands open, and the rods that move the pair */
function layBlades(m, line, s, way, side) {
  const at = (e, o) => beside(placed(line, s + way * e), o);
  strip(m, range(0.4, BLADE).map((e) => at(e, side * (GAUGE - 0.16 + (0.09 * e) / BLADE))), 0.045, -0.004, SHINE); // prettier-ignore
  for (const e of [0.95, 2.25, 3.55]) {
    const p = at(e, 0);
    m.box(p.x, p.y, p.z - 0.13, 0.055, 1.62, 0.025, Math.atan2(p.ty, p.tx), RUST, p.roll);
  }
}
/**
 * Where the motor of a pair of points stands: on the side away from the other road if there is room, else on the other side.
 * @param {object} index lookup of tracks @param {object} line @param {number} s @param {number} side to which the other road leaves
 * @returns {number|null} metres to the right of the road, null where it would lie on another track
 */
export function motorSide(index, line, s, side) {
  const p = line.at(s, {});
  const free = (o) => index.clearance(p.x + p.ty * o, p.y - p.tx * o, p.z - 4, p.z + 4) >= FREE;
  return [-side * MOTOR, side * MOTOR].find(free) ?? null;
}
/** the motor beside the points with its lid, cable and rods; `o` metres to the right of the road */
function layMotor(m, line, s, o) {
  const p = placed(line, s);
  const yaw = Math.atan2(p.ty, p.tx);
  const side = Math.sign(o);
  const box = (along, off, z, l, w, h, hex) => {
    const q = beside(p, off);
    m.box(q.x + p.tx * along, q.y + p.ty * along, q.z + z, l, w, h, yaw, hex, p.roll);
  };
  box(0, o, -0.27, 0.92, 0.5, 0.26, '#565d61');
  box(0, o, -0.02, 0.86, 0.44, 0.045, '#7d8588');
  box(0.62, o, -0.27, 0.36, 0.26, 0.2, '#474d50');
  for (const [along, inner] of [[-0.18, GAUGE - 0.1], [0.12, -GAUGE + 0.1]]) box(along, (o + side * inner) / 2, -0.14, 0.04, Math.abs(o) - inner, 0.03, STEEL); // prettier-ignore
}
/**
 * The parts of a pair of points; a plain join of two lines gets its sleepers only.
 * @param {import('../mesher.js').Mesher} m @param {object} j the points, see plan() @param {object} index lookup of tracks, so that nothing lands on a neighbour
 */
export function drawTurnout(m, j, index) {
  const { sleepers, noses } = plan(j);
  for (const { on, s, lo, hi } of sleepers) {
    const p = on ? placed(j[on], s) : { ...bend(j, s), ...headingOf(j, s) };
    const q = beside(p, (lo + hi) / 2);
    m.box(q.x, q.y, q.z - 0.322, 0.262, hi - lo, 0.144, Math.atan2(p.ty, p.tx), CONCRETE, p.roll);
  }
  for (const n of noses) layNose(m, j, n);
  const middle = bend(j, j.bl / 2);
  const ends = [
    ['A', j.sA, 1, middle.a],
    ['B', j.sB + j.bl, -1, middle.b],
  ];
  if (Math.max(Math.abs(middle.a), Math.abs(middle.b)) < PARTED) return;
  for (const [on, s, way, off] of ends) {
    const side = Math.sign(off) || 1;
    layBlades(m, j[on], s, way, side);
    const o = motorSide(index, j[on], s + way * 1.6, side);
    if (o !== null) layMotor(m, j[on], s + way * 1.6, o);
  }
}
