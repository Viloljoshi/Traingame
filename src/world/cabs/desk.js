// The moulded desk of the three-phase trains: one skin from the front lip to the windscreen, with instrument modules let into its slope.
import { FINISH as F, facing, rounded, stuff, sub, unit, cross, dot } from './build.js';
import { FLOOR } from './shell.js';
import { M } from './kit.js';
import { button, corners, display, hatch, lamp, louvre, rotary, toggle } from './controls.js';
import { lettersOf, module, pod, slope, slopeFlat } from './panels.js';

const LIP = 0.985; // from the nose back to the edge of the desk
const TOP = 1.925;
const RISE = [0.64, 0.4]; // the slope starts and ends this far behind the nose
const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** a line with rounded corners: points [x, z, radius]; always the same number of points out */
function bent(pts, seg = 5) {
  const out = [pts[0].slice(0, 2)];
  for (let i = 1; i + 1 < pts.length; i++) {
    const [p, q, s] = [pts[i - 1], pts[i], pts[i + 1]];
    const [a, b] = [p, s].map((e) => {
      const l = Math.hypot(e[0] - q[0], e[1] - q[1]);
      const k = Math.min(q[2] || 0.004, l * 0.45) / l;
      return [q[0] + (e[0] - q[0]) * k, q[1] + (e[1] - q[1]) * k];
    });
    for (let j = 0; j <= seg; j++) {
      const t = j / seg;
      out.push([0, 1].map((c) => a[c] * (1 - t) ** 2 + 2 * q[c] * t * (1 - t) + b[c] * t * t));
    }
  }
  out.push(pts.at(-1).slice(0, 2));
  return out;
}
/** heights that depend on the windscreen: `sill` is the lowest edge of the glass */
function deskPlan(f, flat) {
  const sill = Math.min(...f.panes.map((p) => p.z0));
  const crest = flat ? sill + 0.1 : Math.min(2.2, sill + 0.05);
  const run = RISE[0] - RISE[1];
  return { sill, crest, tilt: Math.atan2(run, crest - TOP), mid: [f.nose - (RISE[0] + RISE[1]) / 2, (TOP + crest) / 2], long: Math.hypot(run, crest - TOP), x: f.nose };
}
function skin(k, f, d, s) {
  const cols = 36;
  const line = (y) => {
    const low = smooth(-0.62, -0.86, y); // the second man's side is a plain shelf
    const top = d.crest - low * (d.crest - Math.min(d.crest, d.sill - 0.075));
    const wallZ = d.sill - 0.052;
    const wall = f.at(y, wallZ, 0.075)[0];
    const x1 = Math.min(f.nose - RISE[1], wall - 0.05);
    const x0 = Math.min(f.nose - RISE[0], x1 - 0.12);
    const e = f.nose - LIP;
    return bent([
      [f.nose - 0.5, TOP - 0.075],
      [e, TOP - 0.075, 0.012],
      [e - 0.004, TOP, 0.022],
      [x0, TOP + 0.008, 0.05],
      [x1, top, 0.035],
      [wall, wallZ],
    ]);
  };
  const w = f.side(TOP) + 0.02;
  const rows = Array.from({ length: cols + 1 }, (_, i) => {
    const y = w - (2 * w * i) / cols;
    return line(y).map(([x, z]) => [x, y, z]);
  });
  const at = (i, j) => rows[Math.max(0, Math.min(cols, i))][Math.max(0, Math.min(rows[0].length - 1, j))];
  const net = rows.map((r, i) =>
    r.map((p, j) => {
      const n = unit(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j))));
      const out = j < 4 ? [-0.3, 0, -1] : [-1, 0, 1.4];
      const m = dot(n, out) < 0 ? n.map((v) => -v) : n;
      return { p, n: m, k: k.body.vert(p, m, s) };
    }),
  );
  for (let i = 0; i < cols; i++) for (let j = 0; j + 1 < net[0].length; j++) k.body.patch(net[i][j], net[i + 1][j], net[i + 1][j + 1], net[i][j + 1]);
}
/** what the desk stands on: cupboards, the knee-hole and its foot switch */
function base(k, f, look) {
  const front = f.nose - 0.9;
  const h = TOP - 0.074 - FLOOR;
  const block = (y0, y1, s, back = 0.18) => k.body.box((front + f.nose - back) / 2, (y0 + y1) / 2, FLOOR, f.nose - back - front, y1 - y0, h, s, { r: 0.008, cell: 0.16 });
  block(1.12, f.side(1.6) + 0.03, look.desk);
  block(-0.28, 0.33, look.desk);
  block(-f.side(1.6) - 0.03, -0.3, look.cupboard);
  k.body.box(f.nose - 0.34, 0.72, FLOOR, 0.05, 0.86, h, stuff('#2a2b2d', 0.8), { r: 0, cell: 0.2 });
  k.at([front, 1.42, FLOOR + 0.36], 0, 0, () => hatch(k, -0.26, 0.24, -0.27, 0.27, look.desk));
  k.at([front, 0.025, FLOOR + 0.36], 0, 0, () => {
    hatch(k, -0.27, 0.27, -0.27, 0.27, look.desk, { hinge: 'right' });
    louvre(k, -0.17, 0.17, -0.2, -0.02, 7, 0.008, look.desk);
  });
  for (const [a, b] of [
    [-0.36, -0.98],
    [-1.02, -1.64],
  ])
    k.at([front, 0, FLOOR + 0.36], 0, 0, () => {
      hatch(k, -a, -b, -0.29, 0.29, look.cupboard, { hinge: a < -1 ? 'right' : 'left' });
      k.soil('rub', -b - 0.24, -b + 0.02, -0.14, 0.18, 0.0085);
    });
  k.in(facing([f.nose - 0.62, 0.72, FLOOR + 0.002], 1.15), () => {
    k.body.box(0, 0.1, -0.03, 0.56, 0.24, 0.028, stuff('#8f9496', 0.45, 0.8, F.chequer), { r: 0.006 });
    k.body.box(0.17, 0.12, 0, 0.09, 0.15, 0.022, M.rubber, { r: 0.006 });
  });
  k.shadeBox(front, f.nose - 0.12, 1.12, 1.8, FLOOR, TOP - 0.07);
  k.shadeBox(front, f.nose - 0.12, -1.8, 0.33, FLOOR, TOP - 0.07);
  k.shadeBox(f.nose - LIP + 0.01, f.nose - 0.12, -1.8, 1.8, TOP - 0.065, TOP - 0.01);
}
/** the wing beside the window: lights, wipers, washer and flasher */
function wing(k, f, look) {
  const L = { ...lettersOf(look), high: 0.0058 };
  k.at([f.nose - 0.755, 1.49, TOP + 0.06], 1.27, 0.62, () =>
    module(
      k,
      -0.155,
      0.155,
      -0.17,
      0.17,
      look,
      () => {
        ['CAB LIGHT', 'CAB FAN', 'SPOT LIGHT', 'STEP LIGHT'].forEach((t, i) =>
          rotary(k, -0.105 + i * 0.07, 0.102, 0, { r: 0.0115, turnTo: [0, 45, 0, 45][i], label: t, ...L }),
        );
        [
          ['yellow', 'AUDIO\nVISUAL', 'none'],
          ['amber', 'FLASHER', 'none'],
          ['green', 'PB\nRELEASE', 'none'],
          ['blue', 'PB\nAPPLY', 'none'],
        ].forEach(([c, t, n], i) => button(k, -0.105 + i * 0.07, 0.022, 0, c, { label: t, lamp: n, ...L }));
        rotary(k, -0.105, -0.058, 0, { r: 0.0135, name: 'headSwitch', label: 'HEAD LIGHT\nOFF  DIM  BRIGHT', ...L });
        rotary(k, -0.02, -0.058, 0, { r: 0.0135, name: 'wiperSwitch', label: 'WIPER\n0   1   2', ...L });
        button(k, 0.05, -0.058, 0, 'blue', { label: 'WASHER', ...L });
        button(k, 0.112, -0.058, 0, 'yellow', { label: 'HEAD LT\nON', lamp: 'head', ...L });
        ['MARKER', 'TAIL', 'HORN SEL.', 'TEST'].forEach((t, i) => toggle(k, -0.105 + i * 0.07, -0.132, 0, i < 2, { label: t, ...L }));
      },
      { up: 0.02, deep: 0.13 },
    ),
  );
}
/** a lever on a notched plate; k is in a frame lying on the worktop, v forward */
function lever(k, name, u, v, o) {
  const [w, l] = [0.105, 0.2];
  k.body.box(u, v, 0, w, l, 0.03, M.black, { r: 0.01, seg: 2 });
  k.body.plate(rounded(u - w / 2 + 0.008, u + w / 2 - 0.008, v - l / 2 + 0.008, v + l / 2 - 0.008, 0.005), 0.03, 0.0325, o.plate, { r: 0.001 });
  corners(k, u - w / 2 + 0.008, u + w / 2 - 0.008, v - l / 2 + 0.008, v + l / 2 - 0.008, 0.0325, 0.008);
  k.body.box(u - 0.012, v, 0.0322, 0.018, l * 0.78, 0.0009, M.hole, { r: 0 });
  o.marks.forEach(([t, a]) => {
    const q = v + Math.sin(a) * 0.088;
    k.text(u + 0.022, q, 0.0325, t, 0.0085, o.ink);
    k.body.box(u + 0.003, q, 0.0325, 0.007, 0.0014, 0.0004, M.white, { r: 0 });
  });
  k.part(name, [u - 0.012, v, 0], [1, 0, 0], (b) => {
    b.box(u - 0.012, v, 0.022, 0.009, 0.026, 0.085, o.metal, { r: 0.003 });
    if (o.ball)
      b.turn(
        u - 0.012,
        v,
        [
          [0.008, 0.098],
          [0.011, 0.104],
          [0.021, 0.118],
          [0.023, 0.13],
          [0.018, 0.143],
          [0, 0.149],
        ],
        M.black,
        { n: 20 },
      );
    else {
      b.box(u - 0.012, v, 0.1, 0.03, 0.034, 0.052, o.grip, { r: 0.012, seg: 2 });
      b.box(u - 0.012, v, 0.15, 0.078, 0.036, 0.026, o.grip, { r: 0.012, seg: 2 });
      b.box(u - 0.012 - 0.041, v, 0.158, 0.007, 0.018, 0.011, stuff('#c5261c', 0.4), { r: 0.003 });
    }
  });
}
/** radians between two notches of the power handle */
export const NOTCH = 0.155;
/** handles, clip board, microphone and the timetable's place on the flat of the desk */
function worktop(k, f, look) {
  const side = look.controller === 'right' ? 1 : -1;
  k.at([f.nose - 0.81, 0.72, TOP + 0.004], Math.PI / 2, 0, () => {
    lever(k, 'controller', side * 0.29, 0, {
      plate: M.crinkle,
      ink: '#f2efe2',
      metal: M.steel,
      grip: M.black,
      marks: [4, 3, 2, 1, 0, -1, -2, -3, -4].filter((n) => n % 2 === 0).map((n) => [n > 0 ? `P${n}` : n < 0 ? `B${-n}` : '0', n * NOTCH]),
    });
    lever(k, 'brake', side * -0.33, 0, {
      plate: M.steel,
      ink: '#16181a',
      metal: M.chrome,
      ball: true,
      marks: [
        ['REL', 0.62],
        ['EP', 0.25],
        ['LAP', -0.05],
        ['AUTO', -0.35],
        ['EMER', -0.68],
      ],
    });
    // reverser with its removable handle
    const r = side * 0.385;
    k.body.box(r, -0.03, 0, 0.062, 0.1, 0.022, M.black, { r: 0.008, seg: 2 });
    k.body.box(r, -0.012, 0.02, 0.012, 0.055, 0.03, M.chrome, { r: 0.004 });
    ['FWD', '0', 'REV'].forEach((t, i) => k.text(r + 0.021, 0.006 - i * 0.03, 0.022, t, 0.0062, '#f2efe2'));
    clipboard(k, look);
    k.body.turn(
      0.17,
      0.1,
      [
        [0.024, 0],
        [0.024, 0.008],
        [0.01, 0.012],
      ],
      M.black,
      { n: 18 },
    );
    k.body.tube(gooseneck(), 0.0042, M.dark, { n: 8 });
    k.body.tube(
      [
        [0.108, -0.037, 0.2],
        [0.094, -0.06, 0.206],
      ],
      [0.0105, 0.0125],
      M.black,
      { n: 12 },
    );
  });
}
const gooseneck = () =>
  Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return [0.17 - 0.062 * t * t, 0.1 - 0.137 * t ** 1.8, 0.01 + 0.2 * Math.sin(t * 1.75)];
  });
/** a steel plate with a sheet of paper on it, where the log is written */
function clipboard(k, look) {
  k.body.box(-0.03, -0.045, 0, 0.225, 0.2, 0.004, M.steel, { r: 0.0015 });
  k.body.box(-0.03, 0.047, 0.003, 0.09, 0.016, 0.009, M.chrome, { r: 0.003 });
  const r = k.sheet.place('log', 420, 370, (g, W, H) => {
    g.fillStyle = '#ece7d6';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#2b2b30';
    g.font = '700 21px Arial,sans-serif';
    g.textAlign = 'center';
    g.fillText("MOTORMAN'S LOG   मोटरमन लॉग", W / 2, 30);
    g.strokeStyle = 'rgba(40,60,110,.45)';
    g.lineWidth = 1.5;
    for (let y = 48; y < H; y += 23) g.strokeRect(14, y, W - 28, 23);
    for (const x of [90, 190, 290]) g.strokeRect(x, 48, 0.1, H);
    g.fillStyle = '#20357a';
    g.font = 'italic 17px "Bradley Hand","Segoe Print",cursive';
    g.textAlign = 'left';
    ['OK', 'BP 5.0', 'MR 7.2', 'AWS ok', '8/12', 'EP test', 'ok', 'horn'].forEach((t, i) => g.fillText(t, 22 + (i % 4) * 100, 90 + Math.floor(i / 4) * 46));
  });
  k.picture(-0.133, 0.073, -0.14, 0.04, 0.0045, r);
  k.soil('grease', -0.12, 0.05, -0.12, 0.02, 0.0052);
}
/** door buttons for the trains whose doors close by themselves */
function doorBox(k, f, look) {
  const L = { ...lettersOf(look), high: 0.0062 };
  k.at([f.nose - 0.86, 0.02, TOP + 0.03], 1.25, -0.35, () =>
    module(
      k,
      -0.085,
      0.085,
      -0.075,
      0.075,
      look,
      () => {
        button(k, -0.042, 0.022, 0, 'green', { r: 0.0145, label: 'OPEN L', ...L });
        button(k, 0.042, 0.022, 0, 'green', { r: 0.0145, label: 'OPEN R', ...L });
        button(k, -0.042, -0.043, 0, 'red', { r: 0.0145, label: 'CLOSE', ...L });
        lamp(k, 0.042, -0.043, 0, 'green', 'doors', { r: 0.011, label: 'ALL CLOSED', ...L });
      },
      { deep: 0.06 },
    ),
  );
}
/** radio, telephone and the second man's shelf */
function secondMan(k, f, d, look) {
  // the timetable card or a wide speedometer housing needs the place next to the slope
  const y = look.flat ? -0.62 : look.pod === 'wide' ? -0.42 : -0.36;
  k.at([f.nose - 0.62, y, TOP + 0.085], 0.62, -0.3, () => {
    k.body.box(0, 0, -0.12, 0.27, 0.2, 0.13, M.crinkle, { r: 0.01, seg: 2 });
    display(k, -0.035, 0.04, 0.008, 0.13, 0.042, 'radio', { edge: 0.006, deep: 0.005 });
    rotary(k, 0.09, 0.04, 0.01, { r: 0.012, turnTo: 30 });
    for (let i = 0; i < 12; i++)
      k.body.box(-0.09 + (i % 4) * 0.027, -0.012 - Math.floor(i / 4) * 0.022, 0.0095, 0.019, 0.0145, 0.004, stuff('#c9cbc8', 0.5), { r: 0.0015 });
    louvre(k, 0.035, 0.115, -0.075, 0.008, 6, 0.01, M.crinkle);
    k.text(0, 0.083, 0.01, look.newer ? 'TCAS / GSM-R' : 'TRAIN RADIO', 0.0072, '#e9e6da');
  });
  k.at([f.nose - 0.8, y - 0.38, TOP + 0.006], Math.PI / 2, 0.25, () => handset(k, look.phone));
}
/** the telephone to the guard, resting in its cradle */
export function handset(k, colour) {
  const s = stuff(colour, 0.35);
  k.body.box(0, 0, 0, 0.12, 0.2, 0.035, s, { r: 0.012, seg: 2 });
  k.body.tube(
    [
      [0, -0.105, 0.052],
      [0, -0.085, 0.068],
      [0, 0, 0.076],
      [0, 0.085, 0.068],
      [0, 0.105, 0.052],
    ],
    [0.019, 0.016, 0.0125, 0.016, 0.019],
    s,
    { n: 12 },
  );
  for (const v of [-0.098, 0.098])
    k.body.turn(
      0,
      v,
      [
        [0.026, 0.034],
        [0.027, 0.05],
        [0.018, 0.058],
      ],
      s,
      { n: 16 },
    );
  const coil = Array.from({ length: 64 }, (_, i) => {
    const a = i * 1.1;
    const t = i / 63;
    return [0.045 + 0.075 * Math.sin(t * 3.1) + 0.0055 * Math.cos(a), -0.12 - 0.012 * Math.sin(t * 6) + t * 0.2, 0.006 + 0.0055 + 0.0055 * Math.sin(a)];
  });
  k.body.tube(coil, 0.0021, s, { n: 4 });
}
/** builds the whole desk */
export function buildDesk(k, f, look) {
  const d = deskPlan(f, look.flat);
  skin(k, f, d, look.desk);
  base(k, f, look);
  if (look.flat) slopeFlat(k, d, look);
  else {
    slope(k, d, look);
    pod(k, f, look, TOP);
  }
  wing(k, f, look);
  worktop(k, f, look);
  if (look.doorKeys) doorBox(k, f, look);
  secondMan(k, f, d, look);
  return d;
}
