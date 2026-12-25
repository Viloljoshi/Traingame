// What covers the joints of the walls, and the small things fixed beside the motorman's window: these differ most from one type to the next.
import { FINISH as F, frame, rounded, stuff, sub } from './build.js';
import { CEILING, FLOOR } from './shell.js';
import { BARLOW, DEV, SANS, wear } from './art.js';
import { M } from './kit.js';
import { button, caption, conduit, corners, display, gauge, lamp, mushroom, screw } from './controls.js';

const STRIP = stuff('#9b9d9b', 0.42, 0.7, F.brushed);

const LIFT = 0.011; // flat things keep this much off the wall, which is curved here

/** frame just off the front wall's lining at (y, z), u to the driver's right, n into the cab */
function onFront(f, y, z) {
  const p = f.at(y, z);
  const across = sub(f.at(y - 0.03, z), f.at(y + 0.03, z));
  const up = sub(f.at(y, z + 0.03), f.at(y, z - 0.03));
  const q = frame(p, across, up);
  return { ...q, o: q.o.map((v, i) => v + q.n[i] * LIFT) };
}
/** a metal strip over a joint of the side wall at x, in short lengths because the wall leans in towards the roof */
function strip(k, f, side, x, s) {
  const step = 0.52;
  const on = (z) => [x, side * f.side(z), z];
  for (let z = FLOOR + 0.1; z < CEILING - 0.16; z += step) {
    const top = Math.min(z + step, CEILING - 0.1);
    const [lo, hi] = [on(z), on(top)];
    const mid = lo.map((v, i) => (v + hi[i]) / 2);
    const h = Math.hypot(...sub(hi, lo)) / 2;
    k.in(frame(mid, [side, 0, 0], sub(hi, lo)), () => {
      k.body.plate(rounded(-0.013, 0.013, -h, h, 0.001), -0.004, 0.007, s, { r: 0.001 });
      screw(k, 0, 0, 0.003);
    });
  }
}
/** strips over the joints of the side walls, and a rubber skirting along the floor */
function strips(k, f, look) {
  const c = (f.door.a + f.door.b) / 2;
  for (const side of [1, -1]) {
    for (const u of look.flat ? [-0.545] : [-0.545, 0.53]) strip(k, f, side, Math.min(c + u, f.nose - 0.66), look.style === 'old' ? look.low : STRIP);
    k.at([f.nose - 1.6, side * (f.side(1.25) - 0.002), 0], 0, (side * Math.PI) / 2, () =>
      k.body.box(0, FLOOR + 0.045, 0, 1.45, 0.09, 0.008, M.rubber, { r: 0.003, cell: 0.2 }),
    );
  }
}
/** bell signals between guard and motorman, General Rule 4.51 */
const BELLS = [
  ['1', 'STOP TRAIN'],
  ['2', 'START TRAIN'],
  ['3', 'GUARD REQUIRED'],
  ['4', 'PROTECT REAR'],
  ['1 - 1', 'RESUME SPEED'],
  ['2 - 2', 'PASSING AUTO SIG.'],
  ['3 - 3', 'OVERSPEEDING'],
];
/** the bell code, typed and laminated */
function limitsCard(k, w, h) {
  const r = k.sheet.place('limits', 230, 330, (g, W, H) => {
    g.fillStyle = '#efead9';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d3f7d';
    g.fillRect(0, 0, W, 40);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = `700 21px ${SANS}`;
    g.fillText('BELL CODE', W / 2, 27);
    g.fillStyle = '#20201f';
    g.textAlign = 'left';
    BELLS.forEach(([a, b], i) => {
      g.font = `700 21px ${BARLOW}`;
      g.fillText(a, 14, 64 + i * 25);
      g.font = `500 20px ${BARLOW}`;
      g.fillText(b, 62, 64 + i * 25, W - 72);
    });
    g.strokeStyle = '#8a8474';
    g.strokeRect(8, 226, W - 16, 1);
    g.textAlign = 'center';
    g.fillStyle = '#a81b14';
    g.font = `700 24px ${DEV}`;
    g.fillText('गति सीमा का', W / 2, 262, W - 18);
    g.fillText('पालन करें', W / 2, 294, W - 18);
    wear(g, W, H, 19, 0.8);
  });
  k.body.box(0, 0, -0.009, w + 0.008, h + 0.008, 0.0106, M.white, { r: 0.0004 });
  k.picture(-w / 2, w / 2, -h / 2, h / 2, 0.0018, r);
}
/** box of the auxiliary warning system with its small display, lamps and push */
function awsBox(k) {
  k.body.box(0, 0, -0.02, 0.15, 0.23, 0.08, M.crinkle, { r: 0.007, seg: 2 });
  k.in(frame([0, 0, 0.06], [1, 0, 0], [0, 1, 0]), () => {
    corners(k, -0.075, 0.075, -0.115, 0.115, 0, 0.01);
    display(k, 0, 0.057, -0.004, 0.105, 0.034, 'aws', { edge: 0.005, deep: 0.005 });
    lamp(k, -0.038, -0.012, 0, 'red', 'awsRed', { r: 0.009, label: 'STOP', high: 0.0065 });
    lamp(k, 0.0, -0.012, 0, 'yellow', 'awsYellow', { r: 0.009, label: 'CAUTION', high: 0.0065 });
    lamp(k, 0.038, -0.012, 0, 'green', 'awsBlue', { r: 0.009, label: 'CLEAR', high: 0.0065 });
    button(k, 0, -0.07, 0, 'red', { r: 0.017, label: 'A.W.S. CANCEL', high: 0.0068 });
  });
}
/** a single round gauge on the pillar */
function pillarGauge(k, look) {
  k.body.box(0, 0, -0.02, 0.15, 0.17, 0.055, look.gaugeRim || M.crinkle, { r: 0.012, seg: 2 });
  gauge(k, 0, 0.012, 0.035, {
    r: 0.052,
    key: 'pillar',
    rimStuff: look.gaugeRim,
    face: { ...look.dial, max: 10, step: 2, minor: 0.5, unit: 'kg/cm²', name: 'PANTO', sub: 'AIR' },
    needles: [['mr', look.needle, 0.86]],
  });
  caption(k, 0, -0.06, 0.035, 'PANTO RESERVOIR', { under: true, high: 0.0068 });
}
/** brake pipe isolating cock with its painted warning, as on the old trains */
function cock(k, look) {
  k.body.turn(
    0,
    0,
    [
      [0.036, -0.02],
      [0.036, 0.03],
      [0.022, 0.036],
      [0.018, 0.056],
      [0, 0.058],
    ],
    M.brass,
    { n: 18 },
  );
  k.body.tube(
    [
      [0, 0, 0.05],
      [0.03, -0.012, 0.056],
      [0.1, -0.02, 0.06],
    ],
    [0.0085, 0.0075, 0.01],
    stuff('#b3201a', 0.35),
    { n: 8 },
  );
  k.text(0, 0.075, 0, 'E.P. CUT OUT', 0.016, '#9c1f1a', { hand: look.labels.hand });
}
/** fixes the type's own things to the wall left of the windscreen */
function pillar(k, f, look) {
  const y = Math.max(...f.panes.map((p) => p.y1)) + (f.panes.length === 1 ? 0.1 : 0.16);
  const put = (z, fn) => k.in(onFront(f, Math.min(y, f.half(z) - 0.14), z), fn);
  if (look.style === 'old') {
    put(2.66, () => limitsCard(k, 0.13, 0.187));
    put(2.42, () => cock(k, look));
  } else if (look.flat) {
    put(2.55, () => mushroom(k, 0, 0, 0, { r: 0.02, label: 'EMR STOP', ink: '#9c1f1a', high: 0.009 }));
  } else if (look.gaugeRim) {
    put(2.72, () => pillarGauge(k, look));
    put(2.46, () => limitsCard(k, 0.12, 0.172));
  } else if (look.maker === 'BHEL') put(2.62, () => awsBox(k));
  else {
    put(2.78, () => limitsCard(k, 0.13, 0.187));
    put(2.46, () => {
      k.body.box(0, 0, -0.02, 0.1, 0.13, 0.065, M.white, { r: 0.008, seg: 2 });
      button(k, 0, 0.022, 0.045, 'green', { r: 0.014, label: 'BELL', ink: '#1c1c1c', high: 0.0075, lamp: 'bell' });
      lamp(k, 0, -0.035, 0.045, 'amber', 'none', { r: 0.009 });
    });
  }
  // the cable of whatever hangs here comes down from the ceiling in a pipe
  const at = (z) => {
    const p = onFront(f, Math.min(y + 0.085, f.half(z) - 0.09), z);
    return p.o.map((v, i) => v + p.n[i] * 0.002);
  };
  const from = { old: 2.76, BHEL: 2.73 }[look.style === 'old' ? 'old' : look.maker] ?? (look.gaugeRim ? 2.8 : 2.88);
  if (f.panes.length > 1)
    conduit(
      k,
      [0, 1, 2, 3, 4].map((i) => at(from + ((3.39 - from) * i) / 4)),
      0.009,
      look.style === 'old' ? look.wall : STRIP,
    );
}
/** @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function trim(k, f, look) {
  strips(k, f, look);
  pillar(k, f, look);
}
