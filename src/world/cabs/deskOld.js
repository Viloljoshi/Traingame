// The driving position of the old direct-current trains: a steel cabinet under small windows, brass-rimmed gauges,
// a drum controller with its handle on top and a brake valve, everything painted over many times.
import { FINISH as F, frame, rounded, stuff } from './build.js';
import { FLOOR } from './shell.js';
import { M } from './kit.js';
import { button, caption, corners, gauge, hatch, lamp, louvre, screw, toggle } from './controls.js';
import { handset } from './desk.js';

const TOP = 1.98;
const EDGE = 0.7; // from the nose back to the edge of the cabinet
const BACK = 0.44; // where the instrument board stands
const IRON = stuff('#23282a', 0.5, 0.35, F.paint);

function cabinet(k, f, d, look) {
  const x0 = f.nose - EDGE;
  const w = f.side(1.6) + 0.03;
  const x1 = f.nose - 0.2;
  k.body.box((x0 + 0.03 + x1) / 2, 0, FLOOR, x1 - x0 - 0.03, w * 2, TOP - 0.03 - FLOOR, look.desk, { r: 0.004, cell: 0.16 });
  k.body.box((x0 + x1) / 2, 0, TOP - 0.032, x1 - x0, w * 2, 0.032, look.desk, { r: 0.007, seg: 2, cell: 0.14 });
  // instrument board, a folded sheet leaning forward, closed on top by a shelf that runs to the front wall
  const foot = f.nose - BACK;
  const cols = 30;
  const wall = (y) => f.at(Math.max(-w + 0.05, Math.min(w - 0.05, y)), d.crest - 0.02, 0.07)[0];
  const lean = 0.05;
  k.body.grid(
    (a, b) => ({ p: [Math.min(foot + lean * b, wall(w * (2 * a - 1)) - 0.02), w * (2 * a - 1), TOP - 0.005 + (d.crest - TOP + 0.005) * b], n: [-1, 0, 0.17] }),
    cols,
    4,
    look.panel,
  );
  k.body.grid(
    (a, b) => {
      const y = w * (2 * a - 1);
      const [p, q] = [Math.min(foot + lean, wall(y) - 0.02), wall(y)];
      return { p: [p + (q - p) * b, y, d.crest - 0.012 * b], n: [0, 0, 1] };
    },
    cols,
    3,
    look.desk,
  );
  k.body.tube(
    [
      [foot + lean, w, d.crest - 0.002],
      [foot + lean, -w, d.crest - 0.002],
    ],
    0.006,
    look.desk,
    { n: 8 },
  );
  for (const [y0, y1] of [
    [1.68, 1.02],
    [0.98, 0.32],
    [0.28, -0.38],
    [-0.42, -1.02],
    [-1.06, -1.68],
  ])
    k.at([x0 + 0.03, 0, FLOOR + 0.38], 0, 0, () => {
      hatch(k, -y0 + 0.02, -y1 - 0.02, -0.31, 0.36, look.desk, { r: 0.004 });
      k.soil('scratch', -y0 + 0.1, -y1 - 0.05, -0.28, 0.2, 0.009);
      if (y0 < 0.3 && y0 > 0) louvre(k, -y0 + 0.12, -y1 - 0.12, -0.24, -0.04, 6, 0.009, look.desk);
    });
  k.shadeBox(x0 + 0.02, f.nose - 0.12, -1.8, 1.8, FLOOR, TOP - 0.01);
  k.shadeBox(foot + 0.05, f.nose - 0.12, -1.8, 1.8, TOP, d.crest - 0.02);
}
const DUPLEX = { max: 10, step: 2, minor: 0.5, unit: 'kg/cm²', name: 'DUPLEX', sub: 'CALCUTTA' };
const CYL = { max: 6, step: 1, minor: 0.2, unit: 'kg/cm²', name: 'BRAKE CYL.', sub: 'CALCUTTA' };

function board(k, f, d, look) {
  const h = d.crest - TOP;
  const L = { ...look.labels, high: 0.0125 };
  k.at([f.nose - BACK + 0.024, 0.8, TOP + h / 2], 0.17, 0, () => {
    const g = (u, r, key, face, needles) => gauge(k, u, 0.012, 0, { r, key, rim: look.rim || 'brass', face: { ...look.dial, ...face }, needles });
    g(-0.5, 0.066, 'cylinder', CYL, [['bc', look.needle]]);
    g(-0.315, 0.066, 'duplex', DUPLEX, [
      ['mr', '#c8281c', 0.72],
      ['bp', look.needle, 0.88],
    ]);
    g(-0.09, 0.09, 'speed', { max: 120, step: 20, minor: 5, unit: 'km/h', name: 'SPEED' }, [['speed', look.needle]]);
    g(0.13, 0.062, 'amps', { max: 600, step: 200, minor: 50, unit: 'AMPS', name: 'TRACTION', low: true }, [['amps', look.needle]]);
    g(0.29, 0.062, 'volts', { max: 2000, step: 500, minor: 100, unit: 'VOLTS', name: 'LINE', low: true }, [['volts', look.needle]]);
    for (const [u, t] of [
      [-0.4, 'BRAKE CYL.      DUPLEX GAUGE'],
      [-0.09, 'SPEED KMPH'],
      [0.21, 'AMMETER     VOLTMETER'],
    ])
      caption(k, u, -h / 2 + 0.004, 0, t, L);
    // signal lamps and bell push
    lamp(k, 0.42, 0.07, 0, 'yellow', 'awsYellow', { r: 0.0135, ring: look.rim ? M.chrome : M.brass, label: 'A.W.S.', ...L });
    lamp(k, 0.47, 0.07, 0, 'red', 'awsRed', { r: 0.0135, ring: look.rim ? M.chrome : M.brass });
    button(k, 0.445, -0.03, 0, 'yellow', { r: 0.016, ring: look.rim ? M.chrome : M.brass, lamp: 'awsYellow', label: 'ACK', ...L });
    lamp(k, 0.55, 0.05, 0, 'green', 'power', { r: 0.0135, ring: look.rim ? M.chrome : M.brass, label: 'LINE SW.', ...L });
    lamp(k, 0.63, 0.05, 0, 'red', 'slip', { r: 0.0135, ring: look.rim ? M.chrome : M.brass, label: 'O/L', ...L });
  });
  bellPush(k, f, look);
  switches(k, f, d, look);
}
/** wooden block with a round brass push that rings the guard's bell */
function bellPush(k, f, look) {
  k.at([f.nose - EDGE + 0.12, 0.72, TOP + 0.001], Math.PI / 2, 0, () => {
    k.body.turn(
      0,
      0,
      [
        [0.044, 0],
        [0.044, 0.012],
        [0.036, 0.018],
        [0.03, 0.018],
      ],
      stuff('#5d3a20', 0.4, 0, F.paint),
      { n: 24 },
    );
    k.body.turn(
      0,
      0,
      [
        [0.031, 0.016],
        [0.029, 0.026],
        [0.014, 0.03],
      ],
      M.brass,
      { n: 24 },
    );
    k.body.turn(
      0,
      0,
      [
        [0.013, 0.028],
        [0.012, 0.037],
        [0, 0.039],
      ],
      stuff('#e9e2cf', 0.3),
      { n: 16 },
    );
    caption(k, 0, 0.05, 0, 'GUARD BELL', { ...look.labels, high: 0.014 });
  });
}
/** switch board over the desk's right half, lettered with a brush */
function switches(k, f, d, look) {
  const names = ['TUBE LIGHT', 'SPOT LIGHT', 'EMG. LIGHT', 'CAB FAN', 'HEAD LIGHT', 'TAIL LAMP', 'MARKER', 'WIPER'];
  k.at([f.nose - BACK + 0.024, -0.5, TOP + (d.crest - TOP) / 2], 0.17, 0, () => {
    k.body.plate(rounded(-0.62, 0.42, -0.115, 0.115, 0.006), 0, 0.005, look.cupboard, { r: 0.002 });
    corners(k, -0.62, 0.42, -0.115, 0.115, 0.005, 0.014);
    names.forEach((t, i) => {
      const u = -0.55 + (i % 4) * 0.13;
      const v = 0.052 - Math.floor(i / 4) * 0.105;
      k.body.turn(
        u,
        v - 0.012,
        [
          [0.022, 0.005],
          [0.021, 0.013],
          [0.012, 0.016],
        ],
        stuff('#1d1614', 0.3),
        { n: 20 },
      );
      if (t === 'HEAD LIGHT' || t === 'WIPER') knob(k, u, v - 0.012, t === 'WIPER' ? 'wiperSwitch' : 'headSwitch');
      else toggle(k, u, v - 0.012, 0.014, i % 3 !== 1);
      caption(k, u, v + 0.012, 0.005, t, { ...look.labels, high: 0.0125 });
    });
    for (let i = 0; i < 4; i++) {
      k.body.box(0.05 + i * 0.085, 0, 0.004, 0.06, 0.13, 0.034, stuff('#efe9d8', 0.35), { r: 0.008, seg: 2 });
      k.body.box(0.05 + i * 0.085, 0, 0.037, 0.03, 0.05, 0.008, stuff('#d9d2bd', 0.35), { r: 0.004 });
    }
    caption(k, 0.178, 0.068, 0.005, 'CONTROL FUSES 110 V', { ...look.labels, high: 0.0125 });
  });
}
function knob(k, u, v, name) {
  k.part(name, [u, v, 0], [0, 0, 1], (b) => {
    b.turn(
      u,
      v,
      [
        [0.012, 0.015],
        [0.011, 0.026],
        [0, 0.028],
      ],
      M.black,
      { n: 14 },
    );
    b.box(u, v + 0.004, 0.024, 0.007, 0.034, 0.011, M.black, { r: 0.002 });
    b.box(u, v + 0.015, 0.0348, 0.002, 0.01, 0.0006, M.white, { r: 0 });
  });
}
/** iron case of the drum controller, its handle turning on top */
function controller(k, f, look) {
  const [x, y, z] = [f.nose - 0.76, 1.42, TOP + 0.08];
  k.body.box(x, y, FLOOR, 0.27, 0.3, z - FLOOR - 0.03, look.desk, { r: 0.012, seg: 2 });
  k.shadeBox(x - 0.13, x + 0.13, y - 0.15, y + 0.15, FLOOR, z - 0.04);
  k.at([x - 0.135, y, FLOOR + 0.42], 0, 0, () => {
    k.body.plate(rounded(-0.12, 0.12, -0.32, 0.3, 0.01), 0, 0.01, look.desk, { r: 0.003 });
    for (const u of [-0.105, 0.105]) for (const v of [-0.3, -0.1, 0.1, 0.28]) screw(k, u, v, 0.01, M.brass);
    k.body.box(0, 0.17, 0.009, 0.13, 0.06, 0.003, M.brass, { r: 0.001 });
    k.text(0, 0.17, 0.012, 'ENGLISH ELECTRIC\nMASTER CONTROLLER', 0.0085, '#1c1408');
  });
  k.in(frame([x, y, z - 0.03], [0, -1, 0], [1, 0, 0]), () => {
    k.body.turn(
      0,
      0,
      [
        [0.15, 0],
        [0.15, 0.018],
        [0.142, 0.026],
        [0.045, 0.03],
      ],
      IRON,
      { n: 36 },
    );
    k.body.turn(
      0,
      0,
      [
        [0.124, 0.0278],
        [0.074, 0.0293],
      ],
      M.brass,
      { n: 36 },
    );
    ['OFF', 'SHUNT', 'SERIES', 'PARALLEL', 'WEAK F.'].forEach((t, i) => {
      const a = Math.PI / 2 - i * OLD_NOTCH;
      k.in(frame([Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.0292], [Math.sin(a), -Math.cos(a), 0], [Math.cos(a), Math.sin(a), 0]), () =>
        k.text(0, 0.004, 0, t, 0.0085, '#1a1206'),
      );
    });
    k.body.turn(
      0,
      0,
      [
        [0.045, 0.026],
        [0.043, 0.045],
        [0.03, 0.05],
      ],
      M.brass,
      { n: 24 },
    );
    k.part('controller', [0, 0, 0], [0, 0, 1], (b) => {
      b.turn(
        0,
        0,
        [
          [0.027, 0.045],
          [0.027, 0.074],
          [0.02, 0.08],
          [0, 0.081],
        ],
        M.brass,
        { n: 20 },
      );
      b.tube(
        [
          [0, -0.045, 0.062],
          [0, 0.03, 0.064],
          [0, 0.1, 0.068],
          [0, 0.145, 0.07],
        ],
        [0.012, 0.0145, 0.012, 0.011],
        M.brass,
        { n: 12 },
      );
      b.turn(
        0,
        0.142,
        [
          [0.01, 0.07],
          [0.012, 0.08],
          [0.0215, 0.094],
          [0.0245, 0.108],
          [0.02, 0.123],
          [0, 0.131],
        ],
        stuff('#1a120d', 0.22),
        { n: 20 },
      );
    });
  });
}
/** radians between the positions of the drum controller */
export const OLD_NOTCH = 0.42;
/** the brake valve on its pipe stand, brass worn bright where the hand rests */
function brakeValve(k, f, look) {
  k.in(frame([f.nose - 0.66, 0.36, TOP], [0, -1, 0], [1, 0, 0]), () => {
    k.body.turn(
      0,
      0,
      [
        [0.075, 0],
        [0.075, 0.012],
        [0.05, 0.02],
        [0.045, 0.06],
        [0.066, 0.075],
        [0.068, 0.1],
        [0.058, 0.108],
      ],
      IRON,
      { n: 28 },
    );
    for (let i = 0; i < 6; i++) k.body.box(Math.cos(i * 1.047) * 0.062, Math.sin(i * 1.047) * 0.062, 0.01, 0.014, 0.014, 0.009, M.dullSteel, { r: 0.002 });
    k.body.turn(
      0,
      0,
      [
        [0.06, 0.104],
        [0.06, 0.112],
        [0.024, 0.116],
      ],
      M.brass,
      { n: 28 },
    );
    ['REL', 'RUN', 'LAP', 'APP', 'EMG'].forEach((t, i) => {
      const a = Math.PI / 2 + 1.0 - i * 0.5;
      k.in(frame([Math.cos(a) * 0.043, Math.sin(a) * 0.043, 0.1145], [Math.sin(a), -Math.cos(a), 0], [Math.cos(a), Math.sin(a), 0]), () =>
        k.text(0, 0, 0, t, 0.0075, '#1a1206'),
      );
    });
    k.part('brake', [0, 0, 0], [0, 0, 1], (b) => {
      b.turn(
        0,
        0,
        [
          [0.02, 0.112],
          [0.02, 0.142],
          [0.014, 0.148],
          [0, 0.149],
        ],
        M.brass,
        { n: 18 },
      );
      b.tube(
        [
          [0, 0, 0.13],
          [0, 0.05, 0.134],
          [0, 0.105, 0.15],
          [0, 0.16, 0.153],
        ],
        [0.011, 0.0095, 0.0105, 0.0125],
        M.brass,
        { n: 12 },
      );
    });
    caption(k, 0, 0.082, 0.0, 'BRAKE VALVE', { ...look.labels, high: 0.014 });
  });
  k.body.tube(
    [
      [f.nose - 0.6, 0.36, TOP + 0.02],
      [f.nose - 0.52, 0.36, TOP + 0.03],
      [f.nose - 0.47, 0.36, TOP + 0.02],
      [f.nose - 0.46, 0.36, TOP - 0.02],
    ],
    0.014,
    M.brass,
    { n: 10 },
  );
}
/** builds the whole driving position; returns the heights others need */
export function buildOldDesk(k, f, look) {
  const sill = Math.min(...f.panes.map((p) => p.z0));
  const d = { sill, crest: sill - 0.075 };
  cabinet(k, f, d, look);
  board(k, f, d, look);
  controller(k, f, look);
  brakeValve(k, f, look);
  k.at([f.nose - 0.58, -0.05, TOP + 0.002], Math.PI / 2, 0.15, () => handset(k, look.phone));
  return d;
}
