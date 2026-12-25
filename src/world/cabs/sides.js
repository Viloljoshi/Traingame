// What hangs on the two side walls: the cab doors, grab rails, notices, first aid box, emergency valve. All of it keeps clear of the
// window in the door, wherever the outside of the train has that window.
import { FINISH as F, frame, rounded, stuff } from './build.js';
import { FLOOR } from './shell.js';
import { DEV } from './art.js';
import { M } from './kit.js';
import { conduit, grip, screw } from './controls.js';
import { sign } from './signs.js';

const RED = stuff('#b3201a', 0.34, 0, F.paint);
const AIRPIPE = stuff('#8b8f90', 0.45, 0.6, F.paint);
const LEAF = 0.43; // half the width of a cab door
const RAIL = [0.47, -0.49]; // grab rails before and behind the door, from its middle
const middle = (f) => (f.door.a + f.door.b) / 2;

/** frame flat on a side wall at x and height z: u to the right of somebody facing it, n into the cab; the wall leans in towards the roof */
export function onSide(f, side, x, z, lift = 0.002) {
  const e = 0.05;
  const lean = side * (f.side(z + e) - f.side(z - e));
  const q = frame([x, side * f.side(z), z], [side, 0, 0], [0, lean, 2 * e]);
  return { ...q, o: q.o.map((v, i) => v + q.n[i] * lift) };
}
/** middle of the widest stretch of side wall without a door: ahead of it, over the desk, or behind it */
export function freeWall(f, look) {
  const ahead = [f.door.b + (look.flat ? 0.17 : 0.25), f.inner(1, 2.6)[0] - 0.03];
  const behind = [f.back + 0.2, f.door.a - 0.14];
  const long = ([a, b]) => b - a;
  if (long(behind) > long(ahead)) return { x: (behind[0] + behind[1]) / 2, behind: true };
  return { x: ahead[0] + Math.min(0.25, long(ahead) / 2), behind: false };
}
/** the leaf of a cab door with kick plate, handle and lock */
function leaf(k, f, side, look) {
  k.at([middle(f), side * (f.side(1.6) - 0.001), 0], 0, (side * Math.PI) / 2, () => {
    const s = look.style === 'old' ? look.low : look.wall;
    k.body.plate(rounded(-LEAF, LEAF, FLOOR + 0.03, f.door.z0 - 0.085, 0.02), 0, 0.012, s, { r: 0.004 });
    k.body.plate(rounded(-LEAF + 0.07, LEAF - 0.07, FLOOR + 0.12, FLOOR + 0.36, 0.015), 0.012, 0.015, M.dullSteel, { r: 0.001 });
    const e = side * (0.075 - LEAF);
    k.body.box(e, 1.78, 0.012, 0.06, 0.2, 0.01, M.dullSteel, { r: 0.003 });
    grip(k.body, [e, 1.8, 0.02], [e - Math.sign(e) * 0.11, 1.8, 0.02], [0, 0, 0.045], 0.009, M.chrome);
    k.body.box(e, 1.73, 0.0215, 0.01, 0.022, 0.002, M.hole, { r: 0 });
    k.soil('rub', e - 0.14, e + 0.14, 1.62, 1.95, 0.013);
    k.soil('scratch', 0.1 - LEAF, LEAF - 0.1, FLOOR + 0.38, FLOOR + 0.7, 0.013);
  });
}
/** grab rails beside the door where the wall has room for them */
function rails(k, f, side, look) {
  const behind = middle(f) + RAIL[1] > f.back + 0.24;
  const at = look.style === 'old' ? [behind ? RAIL[1] : RAIL[0]] : behind ? RAIL : [RAIL[0]];
  for (const dx of at)
    k.in(onSide(f, side, middle(f) + dx, 2.4, 0), () => {
      grip(k.body, [0, -0.32, 0], [0, 0.32, 0], [0, 0, 0.055], 0.0125, M.steel);
      for (const v of [-0.32, 0.32]) k.body.box(0, v, -0.004, 0.045, 0.06, 0.01, M.steel, { r: 0.002 });
      k.soil('rub', -0.1, 0.1, -0.3, 0.1);
    });
}
/** the red pull handle that vents the brake pipe at once, with its pipe and the plate that says what it is */
function emergencyValve(k, f, x, look) {
  const y = -(f.side(2.3) - 0.045);
  conduit(
    k,
    [
      [x, y, FLOOR],
      [x, y, 2.33],
    ],
    0.017,
    AIRPIPE,
  );
  k.at([x, y + 0.02, 2.28], 0, -Math.PI / 2, () => {
    k.body.box(0, 0, -0.02, 0.09, 0.12, 0.06, stuff('#8f9293', 0.4, 0.7), { r: 0.014, seg: 2 });
    k.body.tube(
      [
        [0, 0.01, 0.035],
        [0, 0.012, 0.06],
        [-0.02, 0.0, 0.072],
        [-0.12, -0.055, 0.074],
        [-0.17, -0.06, 0.074],
      ],
      [0.01, 0.01, 0.009, 0.009, 0.0125],
      RED,
      { n: 10 },
    );
  });
  k.in(onSide(f, -1, x, 2.45), () => {
    k.body.box(0, 0, -0.012, 0.2, 0.13, 0.016, M.white, { r: 0.003 });
    for (const u of [-0.09, 0.09]) screw(k, u, 0.054, 0.004);
    k.text(0, 0.03, 0.004, 'आपातकालीन ब्रेक', 0.02, '#b3201a', { font: DEV });
    k.text(0, -0.022, 0.004, 'EMERGENCY\nBRAKE', 0.017, '#b3201a', { hand: look.labels.hand });
  });
}
function firstAid(k) {
  k.body.box(0, 0, -0.004, 0.26, 0.2, 0.094, M.white, { r: 0.01, seg: 2 });
  k.body.box(0, 0.02, 0.09, 0.02, 0.075, 0.0008, RED, { r: 0 });
  k.body.box(0, 0.02, 0.09, 0.075, 0.02, 0.0009, RED, { r: 0 });
  k.text(0, -0.055, 0.09, 'FIRST AID  प्रथमोपचार', 0.015, '#b3201a', { font: DEV });
}
/** a pocket for the working timetable: on the wall behind the motorman, or on the door when the wall has no room */
function pocket(k, f, wall, look) {
  k.at([wall.behind ? wall.x : middle(f), f.side(1.82) - (wall.behind ? 0.001 : 0.013), 1.82], 0, Math.PI / 2, () => {
    k.body.box(0, 0, 0, 0.26, 0.2, 0.05, look.style === 'old' ? look.low : M.crinkle, { r: 0.006 });
    k.body.box(0, 0.07, 0.008, 0.22, 0.1, 0.036, stuff('#d9d2bd', 0.8), { r: 0.002 });
    k.text(0, -0.03, 0.05, 'WORKING TIME TABLE', 0.013, '#efe9d6');
  });
}
/**
 * furnishes both side walls
 * @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS
 */
export function sideWalls(k, f, look) {
  const wall = freeWall(f, look);
  for (const side of [1, -1]) {
    leaf(k, f, side, look);
    rails(k, f, side, look);
    k.in(onSide(f, side, middle(f), f.door.z1 + 0.17), () => sign(k, side > 0 ? 'signal' : 'smoke', 0, 0, 0, 0.34, 0.12));
    k.in(onSide(f, side, wall.x, 3.07), () => k.soil('run', -0.18, 0.18, -0.17, 0.17));
  }
  k.in(onSide(f, 1, wall.x, 2.64), () => sign(k, 'gates', 0, 0, 0, 0.27, 0.36));
  pocket(k, f, wall, look);
  emergencyValve(k, f, wall.x, look);
  k.in(onSide(f, -1, wall.x, 2.68), () => firstAid(k));
}
