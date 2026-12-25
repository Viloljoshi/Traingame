// The instrument panels of the moulded desk: what is on them, and in which order each type has them.
import { facing, rounded } from './build.js';
import { M } from './kit.js';
import { button, caption, corners, display, gauge, lamp, mushroom, rotary } from './controls.js';

/** a raised instrument module: its own rounded housing with a darker plate let in; fn draws on the plate */
export function module(k, u0, u1, v0, v1, look, fn, o = {}) {
  const up = o.up ?? 0.012;
  const [w, h] = [u1 - u0, v1 - v0];
  const deep = o.deep ?? 0.03;
  k.body.box((u0 + u1) / 2, (v0 + v1) / 2, -deep, w, h, deep + up, o.shell || look.shell, { r: 0.01, seg: 1, cell: 0.2 });
  const e = o.edge ?? 0.008;
  k.body.plate(rounded(u0 + e, u1 - e, v0 + e, v1 - e, 0.006), up, up + 0.0025, look.panel, { r: 0.001 });
  corners(k, u0 + e, u1 - e, v0 + e, v1 - e, up + 0.0025, 0.009);
  k.in({ o: [0, 0, up + 0.0025], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, fn);
}
const ALARMS = [
  ['red', 'TCR\nFAILURE', 'none'],
  ['red', 'EMR\nBRAKE', 'emergency'],
  ['red', 'EMR\nOFF', 'none'],
  ['red', 'MIN 1 BR\nAPPLIED', 'braking'],
  ['yellow', 'AWS\nSER BRAKE', 'awsService'],
  ['red', 'AWS\nEMR BRAKE', 'awsEmergency'],
  ['yellow', 'NOT ALL\nPANTO UP', 'none'],
  ['yellow', 'WHEEL\nSLIP', 'slip'],
  ['yellow', 'MIN 1 AS\nFAILED', 'none'],
  ['blue', 'BDM', 'none'],
  ['blue', 'MIN 1\nPANTO UP', 'panto'],
  ['blue', 'MIN 1\nMC ON', 'motoring'],
];
/** how labels are printed on a type's panels */
export const lettersOf = (look) => ({ ink: look.labels.strip ? '#1a1a1a' : look.labels.ink, strip: look.labels.strip });

function alarms(k, u0, u1, h, look) {
  const [cw, ch] = [(u1 - u0 - 0.03) / 3, (h - 0.03) / 4];
  ALARMS.forEach(([c, label, name], i) => {
    const u = u0 + 0.015 + cw * ((i % 3) + 0.5);
    const v = h / 2 - 0.02 - ch * (Math.floor(i / 3) + 0.62);
    button(k, u, v, 0, c, { lamp: name, r: 0.0095, label, high: 0.0056, ...lettersOf(look) });
  });
}
const AIR = {
  duplex: { max: 10, step: 2, minor: 0.5, unit: 'kg/cm²', name: 'MR   BP', sub: 'MIDLANDS' },
  cylinder: { max: 6, step: 1, minor: 0.2, unit: 'kg/cm²', name: 'BC', sub: 'MIDLANDS' },
};
function airGauges(k, u, look, r = 0.06) {
  const g = (du, key, needles) => gauge(k, u + du, 0.022, 0, { r, key, face: { ...look.dial, ...AIR[key] }, needles, rimStuff: look.gaugeRim });
  g(-r * 1.32, 'duplex', [
    ['mr', '#e0392b', 0.72],
    ['bp', look.needle, 0.88],
  ]);
  g(r * 1.32, 'cylinder', [['bc', look.needle]]);
  for (const [du, t] of [
    [-1.32, 'MAIN RES. / BRAKE PIPE'],
    [1.32, 'BRAKE CYLINDER'],
  ])
    caption(k, u + du * r, 0.022 - r * 1.2, 0, t, { ...lettersOf(look), under: true, high: 0.006 });
}
/** lamps of the warning system and the push that answers it, in a row */
function warnings(k, u, v, step, look) {
  lamp(k, u, v, 0, 'yellow', 'awsYellow', { r: 0.0105, label: 'AWS', ...lettersOf(look) });
  lamp(k, u + step, v, 0, 'red', 'awsRed', { r: 0.0105 });
  lamp(k, u + 2 * step, v, 0, 'blue', 'awsBlue', { r: 0.0105 });
}
function answer(k, u, v, look) {
  button(k, u, v, 0, 'yellow', { r: 0.016, label: 'VIGILANCE\nACK', lamp: 'awsYellow', ...lettersOf(look) });
}
/** lit when the doors are shut, or the bell push on trains with open doors */
function doorsOrBell(k, u, v, look) {
  const auto = look.doorKeys;
  button(k, u, v, 0, 'green', { r: 0.0115, label: auto ? 'DOORS\nCLOSED' : 'GUARD\nBELL', lamp: auto ? 'doors' : 'bell', ...lettersOf(look) });
}
function speedometer(k, u, v, r, look) {
  gauge(k, u, v, 0, {
    r,
    key: 'speed',
    rimStuff: look.gaugeRim,
    face: { ...look.dial, max: 120, step: 20, minor: 5, unit: 'km/h', name: look.maker.split('\n')[0], red: 110 },
    needles: [['speed', '#ff7a2a']],
  });
}
function ammeter(k, u, v, r, look) {
  gauge(k, u, v, 0, {
    r,
    key: 'amps',
    rimStuff: look.gaugeRim,
    face: { ...look.dial, max: 600, step: 200, minor: 50, unit: 'A', name: 'MOTOR', low: true },
    needles: [['amps', look.needle]],
  });
}
/** housings of the speedometer: size, height of its top, place and how far it is turned to the driver; fn fills its plate */
const PODS = {
  tall: {
    w: 0.33,
    top: 2.35,
    y: 0.2,
    turn: -0.4,
    fill: (k, h, look) => {
      speedometer(k, 0, h / 2 - 0.132, 0.092, look);
      ammeter(k, -0.082, 0.108 - h / 2, 0.046, look);
      lamp(k, 0, 0.15 - h / 2, 0, 'yellow', 'awsYellow', { r: 0.011, label: 'AWS', ...lettersOf(look) });
      lamp(k, 0, 0.105 - h / 2, 0, 'red', 'awsRed', { r: 0.011 });
      lamp(k, 0, 0.06 - h / 2, 0, 'blue', 'awsBlue', { r: 0.011 });
      answer(k, 0.052, 0.078 - h / 2, look);
      doorsOrBell(k, 0.108, 0.078 - h / 2, look);
    },
  },
  wide: {
    w: 0.44,
    top: 2.27,
    y: 0.12,
    turn: -0.36,
    fill: (k, h, look) => {
      speedometer(k, -0.095, 0.004, 0.096, look);
      ammeter(k, 0.112, h / 2 - 0.085, 0.05, look);
      warnings(k, 0.07, -0.026, 0.038, look);
      answer(k, 0.075, 0.046 - h / 2, look);
      doorsOrBell(k, 0.145, 0.046 - h / 2, look);
    },
  },
};
/**
 * speedometer housing in front of the middle pillar, turned towards the driver
 * @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS @param {number} foot height of the desk it stands on
 */
export function pod(k, f, look, foot) {
  const q = PODS[look.pod];
  if (!q) return;
  const h = q.top - foot - 0.02;
  const e = 0.017;
  k.at([f.nose - 0.665, q.y, (q.top + foot) / 2 + 0.012], 0.3, q.turn, () => {
    k.body.box(0, 0, -0.16, q.w, h, 0.16, look.shell, { r: 0.022, seg: 3, cell: 0.1 });
    const plate = [e - q.w / 2, q.w / 2 - e, 0.02 - h / 2, h / 2 - 0.018];
    k.body.plate(rounded(...plate, 0.012), 0, 0.003, look.panel, { r: 0.001 });
    corners(k, ...plate, 0.003);
    k.in({ o: [0, 0, 0.003], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, () => q.fill(k, h, look));
  });
  k.shadeBox(f.nose - 0.62, f.nose - 0.46, q.y - q.w * 0.38, q.y + q.w * 0.42, foot, q.top - 0.05);
}
/** the panels that can be let into the slope: width, and what is on them between u0 and u1 on a slope of height h */
const PANELS = {
  screen: [
    0.285,
    (k, u0, u1, h, look) => display(k, (u0 + u1) / 2, 0.004, 0, 0.222, Math.min(0.168, h - 0.09), look.screens === 'mono' ? 'mono' : 'main', { keys: 8, edge: 0.018 }),
  ],
  stop: [
    0.112,
    (k, u0, u1, h, look) => {
      const L = { ...lettersOf(look), high: 0.0058 };
      const u = (u0 + u1) / 2;
      mushroom(k, u, h * 0.27, 0, { r: 0.021, lamp: 'emergency', label: 'EMERGENCY', ...L });
      button(k, u - 0.025, -h * 0.09, 0, 'red', { lamp: 'breaker', label: 'VCB\nOFF', r: 0.0095, ...L });
      button(k, u + 0.025, -h * 0.09, 0, 'green', { lamp: 'power', label: 'VCB\nON', r: 0.0095, ...L });
      rotary(k, u, -h * 0.33, 0, { r: 0.0125, label: 'PANTO UP/DN', ...L });
    },
  ],
  air: [
    0.332,
    (k, u0, u1, h, look) => {
      const u = (u0 + u1) / 2;
      airGauges(k, u, look, Math.min(0.06, h * 0.2));
      for (let i = 0; i < 4; i++)
        button(k, u - 0.105 + i * 0.07, 0.045 - h / 2, 0, ['green', 'yellow', 'white', 'red'][i], {
          square: true,
          r: 0.0095,
          lamp: ['bell', 'none', 'spot', 'none'][i],
          label: ['GUARD BELL', 'BUZZER', 'DIAL LIGHT', 'FIRE'][i],
          ...lettersOf(look),
          high: 0.0056,
        });
    },
  ],
  alarms: [0.237, alarms],
  speed: [
    0.262,
    (k, u0, u1, h, look) => {
      const u = (u0 + u1) / 2;
      speedometer(k, u, h / 2 - 0.108, 0.085, look);
      warnings(k, u - 0.096, 0.045 - h / 2, 0.034, look);
      answer(k, u + 0.036, 0.045 - h / 2, look);
      doorsOrBell(k, u + 0.093, 0.045 - h / 2, look);
    },
  ],
};
/** the slope in front of the driver, its panels from left to right in the order of the type */
export function slope(k, d, look) {
  const h = d.long - 0.035;
  k.in(facing([d.mid[0], 0.72, d.mid[1]], d.tilt), () => {
    let u = -0.63;
    for (const [w, fill] of look.order.map((name) => PANELS[name])) {
      const [u0, u1] = [u, u + w];
      module(k, u0, u1, -h / 2, h / 2, look, () => fill(k, u0, u1, h, look));
      u = u1 + 0.008;
    }
  });
}
/** flat screens side by side, for the desks under a one-piece windscreen */
export function slopeFlat(k, d, look) {
  const h = d.long - 0.03;
  const L = { ...lettersOf(look), high: 0.0058 };
  k.in(facing([d.mid[0], 0.72, d.mid[1]], d.tilt), () => {
    const v = h / 2;
    const sh = Math.min(0.185, h - 0.05);
    module(k, -0.63, -0.335, -v, v, look, () => display(k, -0.4825, 0, 0, 0.245, sh, 'main', { edge: 0.012 }));
    module(k, -0.327, 0.03, -v, v, look, () => display(k, -0.1485, 0, 0, 0.312, sh, 'speed', { edge: 0.012 }));
    module(k, 0.038, 0.27, -v, v, look, () => airGauges(k, 0.154, look, 0.043));
    module(k, 0.278, 0.4, -v, v, look, () => {
      mushroom(k, 0.339, h * 0.2, 0, { r: 0.02, lamp: 'emergency', label: 'EMERGENCY', ...L });
      button(k, 0.312, -h * 0.24, 0, 'yellow', { lamp: 'awsYellow', label: 'AWS ACK', ...L });
      button(k, 0.366, -h * 0.24, 0, 'green', { lamp: 'doors', label: 'DOORS', ...L });
    });
    module(k, 0.408, 0.66, -v, v, look, () => alarms(k, 0.408, 0.66, h, look));
    module(k, 0.668, 0.95, -v, v, look, () => display(k, 0.809, 0, 0, 0.235, sh, 'cctv', { edge: 0.012 }));
  });
}
