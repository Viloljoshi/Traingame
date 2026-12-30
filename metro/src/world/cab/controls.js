// What the driver's hands reach: traction handle, lit buttons, emergency button, switches, radio, all set into the desk of desk.js.
import { frame, moved, placed, rounded, stuff } from './build.js';
import { LAMP } from './kit.js';

const SWING = 0.4; // radians the handle moves each way

/** a round lit push button; colour of the cap, lamp behind it, a short sign on it */
function button(kit, x, y, colour, lamp, sign, r = 0.0125) {
  const { body, mat } = kit;
  const cap = stuff(colour, 0.38, 0, 0, lamp);
  body.turn(x, y, [[r + 0.0045, 0], [r + 0.0045, 0.003], [r + 0.0025, 0.005], [r + 0.0006, 0.005]], mat.steel, 22); // prettier-ignore
  body.turn(x, y, [[r, 0.002], [r, 0.0075], [r - 0.0015, 0.009], [0, 0.0095]], cap, 22); // prettier-ignore
  if (sign) kit.text(sign, x, y, r * (sign.length > 1 ? 0.66 : 1.05), '#0d1012', { z: 0.0095, wide: 0.62, weight: 700 });
}
/** a square lit key with a word on it */
function key(kit, x, y, w, h, colour, lamp, word, ink = '#101314') {
  const { body, mat } = kit;
  body.plate(rounded(x - w / 2 - 0.003, x + w / 2 + 0.003, y - h / 2 - 0.003, y + h / 2 + 0.003, 0.003), 0, 0.003, mat.black, 0.001);
  body.plate(rounded(x - w / 2, x + w / 2, y - h / 2, y + h / 2, 0.002), 0.002, 0.007, stuff(colour, 0.42, 0, 0, lamp), 0.0012);
  if (word) kit.text(word, x, y, Math.min(h * 0.42, 0.0095), ink, { z: 0.007, wide: 0.5, weight: 700 });
}
/** a switch with a short lever or a pointed knob */
function rotary(kit, x, y, turn, sign) {
  const { body, mat } = kit;
  body.turn(x, y, [[0.017, 0], [0.017, 0.003], [0.012, 0.005], [0.011, 0.016], [0.0095, 0.0175], [0, 0.0175]], mat.black, 20); // prettier-ignore
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  body.in({ o: [x, y, 0], u: [c, s, 0], v: [-s, c, 0], n: [0, 0, 1] }, (b) => {
    b.box([0, 0, 0.019], [0.008, 0.026, 0.009], mat.black, { r: 0.002 });
    b.box([0, 0.0075, 0.0237], [0.0018, 0.009, 0.0008], mat.white, { r: 0 });
  });
  kit.text(sign, x, y - 0.0245, 0.0068);
}
/** red mushroom button on a yellow plate */
function mushroom(kit, f) {
  const { body, mat } = kit;
  kit.at(f, () => {
    body.turn(0, 0, [[0.037, 0], [0.037, 0.003], [0.035, 0.0042], [0, 0.0042]], mat.yellow, 32); // prettier-ignore
    body.turn(0, 0, [[0.0125, 0.004], [0.0125, 0.017]], mat.dull, 20); // prettier-ignore
    body.turn(0, 0, [[0.0125, 0.017], [0.024, 0.018], [0.0262, 0.022], [0.0255, 0.027], [0.02, 0.032], [0.01, 0.0345], [0, 0.035]], mat.red, 28); // prettier-ignore
    kit.text('आपत्कालीन', 0, 0.0305, 0.0068, '#16181a', { z: 0.0042 });
    kit.text('EMERGENCY', 0, -0.0305, 0.0066, '#16181a', { z: 0.0042 });
  });
}
/** a dark inlay in the work top that carries a group of buttons */
function inlay(kit, f, w, h, fn) {
  kit.at(f, () => kit.body.plate(rounded(-w / 2, w / 2, -h / 2, h / 2, 0.006), 0, 0.0025, kit.mat.face, 0.0012));
  kit.at(moved(f, 0, 0, 0.0025), fn);
}
/** open and close keys for the doors of one side */
function doorKeys(kit, f, side) {
  const [open, shut] = [LAMP[`open${side}`], LAMP[`shut${side}`]];
  inlay(kit, f, 0.128, 0.1, () => {
    key(kit, -0.031, 0.008, 0.05, 0.04, '#e8b21a', open, side === 'L' ? '◀ ▌▐' : '▌▐ ▶');
    key(kit, 0.031, 0.008, 0.05, 0.04, '#3fbf62', shut, '▶▌▐◀');
    kit.text(side === 'L' ? 'डावे दरवाजे  DOORS LEFT' : 'उजवे दरवाजे  DOORS RIGHT', 0, 0.0395, 0.0074);
    kit.text('OPEN', -0.031, -0.0225, 0.0068);
    kit.text('CLOSE', 0.031, -0.0225, 0.0068);
    kit.text('उघडा', -0.031, -0.0335, 0.0072);
    kit.text('बंद', 0.031, -0.0335, 0.0072);
  });
}
/** the combined traction and brake handle in its slot; returns nothing, its moving part is called 'handle' */
function handle(kit, f, grip) {
  const { mat, body } = kit;
  inlay(kit, f, 0.105, 0.205, () => {
    body.plate(rounded(-0.011, 0.011, -0.078, 0.078, 0.01), 0, 0.0025, mat.rubber, 0.001);
    const marks = [['P', 0.07], ['', 0.047], ['', 0.024], ['N', 0], ['', -0.024], ['', -0.047], ['B', -0.07]]; // prettier-ignore
    for (const [word, v] of marks) {
      body.box([0.021, v, 0.0004], [word ? 0.012 : 0.007, 0.0016, 0.0008], word === 'B' ? mat.red : mat.white, { r: 0 });
      if (word) kit.text(word, 0.036, v, 0.013, '#f2f4f3', { weight: 700 });
    }
    kit.text('ट्रॅक्शन\nPOWER', -0.033, 0.066, 0.0072);
    kit.text('ब्रेक\nBRAKE', -0.033, -0.066, 0.0072);
  });
  // the axle lies deep in the desk, so the grip travels far for a small lean
  kit.part('handle', placed(f, [0, 0, -0.13]), f.u, (b) => b.in(moved(f, 0, 0, -0.045), () => grips[grip](b, mat)));
}
const post = (b, mat, top) => b.tube([[0, 0, 0.03], [0, 0, 0.07], [0, 0, top]], [0.0095, 0.0095, 0.008], mat.steel, 12); // prettier-ignore
/** shapes of the grip, upright at rest over the pivot */
const grips = {
  tee(b, mat) {
    post(b, mat, 0.135);
    b.tube([[-0.05, 0, 0.14], [-0.047, 0, 0.14], [0.047, 0, 0.14], [0.05, 0, 0.14]], [0.014, 0.017, 0.017, 0.014], mat.pad, 16); // prettier-ignore
    for (const u of [-0.052, 0.052]) b.box([u, 0, 0.14], [0.006, 0.026, 0.026], mat.steel, { r: 0.003, seg: 2 });
    b.box([0, 0, 0.1585], [0.03, 0.012, 0.006], mat.accent, { r: 0.002 });
  },
  ball(b, mat) {
    post(b, mat, 0.125);
    const dome = Array.from({ length: 11 }, (_, i) => {
      const a = -1.15 + (i / 10) * (1.15 + Math.PI / 2);
      return [Math.max(0, 0.0275 * Math.cos(a)), 0.146 + 0.0245 * Math.sin(a)];
    });
    b.turn(0, 0, [[0.0085, 0.118], [0.0112, 0.1236], ...dome], mat.pad, 24); // prettier-ignore
    b.turn(0, 0, [[0.0095, 0.1697], [0.0095, 0.1722], [0, 0.1728]], mat.accent, 16); // prettier-ignore
  },
  fist(b, mat) {
    post(b, mat, 0.1);
    b.tube([[0, 0.002, 0.085], [0, 0.001, 0.09], [0, 0, 0.12], [0, 0.004, 0.155], [0, 0.007, 0.166]], [0.013, 0.0165, 0.0185, 0.0175, 0.012], mat.pad, 16); // prettier-ignore
    b.turn(0, 0.0065, [[0.0085, 0.1655], [0.0085, 0.1705], [0, 0.171]], mat.red, 16); // prettier-ignore
    b.turn(0, 0, [[0.0185, 0.077], [0.0185, 0.084], [0.013, 0.086]], mat.steel, 20); // prettier-ignore
  },
};
/** telephone receiver in its cradle with a coiled lead */
function radio(kit, f) {
  const { body, mat } = kit;
  kit.at(f, () => {
    body.box([0, 0, 0.011], [0.075, 0.2, 0.022], mat.black, { r: 0.006, seg: 2 });
    for (const v of [-0.07, 0.07]) body.box([0, v, 0.03], [0.05, 0.036, 0.02], mat.black, { r: 0.005 });
    body.tube([[0, -0.085, 0.05], [0, -0.06, 0.058], [0, 0, 0.062], [0, 0.06, 0.058], [0, 0.085, 0.05]], [0.015, 0.014, 0.0125, 0.014, 0.015], mat.pad, 12); // prettier-ignore
    for (const v of [-0.075, 0.075]) body.turn(0, v, [[0.02, 0.032], [0.0235, 0.038], [0.0235, 0.052], [0.016, 0.064]], mat.pad, 18); // prettier-ignore
    body.box([0, 0, 0.0752], [0.012, 0.05, 0.002], mat.accent, { r: 0.0005 });
    const coil = Array.from({ length: 121 }, (_, i) => {
      const t = i / 120;
      const a = t * 2 * Math.PI * 15;
      return [0.052 + 0.0085 * Math.cos(a) + 0.018 * Math.sin(t * Math.PI), -0.08 + 0.16 * t, 0.011 + 0.0085 * Math.sin(a)];
    });
    body.tube([[0.03, -0.085, 0.012], ...coil, [0.03, 0.085, 0.012]], 0.0022, mat.rubber, 5); // prettier-ignore
    kit.text('रेडिओ  TETRA', 0, -0.108, 0.0078);
  });
}
/** loudspeaker behind small holes and the microphone beside it */
function speaker(kit, f) {
  const { body, mat } = kit;
  inlay(kit, f, 0.092, 0.075, () => {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 8; j++)
        body.turn(
          -0.035 + j * 0.01,
          -0.02 + i * 0.01,
          [
            [0.0034, 0.0003],
            [0, 0.0004],
          ],
          mat.seam,
          6,
        );
    body.turn(0.036, -0.028, [[0.0035, 0], [0.0035, 0.002], [0, 0.002]], stuff('#54e07c', 0.4, 0, 0, LAMP.ready), 10); // prettier-ignore
  });
}
/** the card with the day's working in a clip, and a pen */
function papers(kit, f) {
  const { body, mat } = kit;
  kit.at(f, () => {
    body.box([0, 0, 0.0025], [0.15, 0.21, 0.004], mat.black, { r: 0.001 });
    body.box([0.002, -0.004, 0.0052], [0.138, 0.19, 0.0012], mat.white, { r: 0 });
    body.box([0, 0.097, 0.008], [0.06, 0.018, 0.007], mat.steel, { r: 0.002 });
    kit.text('दिनांक / DATE  ________\nTRAIN SET   LINE   DEPOT\nCHECKED BY  ________', 0, 0.045, 0.0085, '#22303c', { z: 0.0058, weight: 500 });
    kit.text('1 ▢ LAMPS   2 ▢ HORN\n3 ▢ DOORS   4 ▢ BRAKE\n5 ▢ RADIO   6 ▢ ATO\n7 ▢ WIPER   8 ▢ CCTV', 0, -0.03, 0.0095, '#33424e', { z: 0.0058, weight: 500 });
    body.tube([[0.086, -0.06, 0.005], [0.09, 0.05, 0.005], [0.0905, 0.062, 0.005]], [0.0042, 0.0042, 0.0015], stuff('#1c3f9a', 0.35), 8); // prettier-ignore
  });
}
/** small keys in a row on the raised face beside the screens */
function sideKeys(kit, f, keys) {
  const h = keys.length * 0.036 + 0.012;
  inlay(kit, f, 0.066, h, () => keys.forEach(([word, colour, lamp], i) => key(kit, 0, h / 2 - 0.024 - i * 0.036, 0.05, 0.026, colour, LAMP[lamp], word)));
}
/** pedal under the desk that must be held down */
function pedal(kit, desk) {
  const { plan } = desk;
  const { body, mat } = kit;
  const s = desk.section(0);
  const o = desk.spot(0, s.out + s.knee - 0.11, plan.floor + 0.042);
  body.in(frame(o, [0, 0, 1], [1, 0.42, 0]), (b) => {
    b.box([0, 0.02, 0.025], [0.42, 0.24, 0.02], mat.dull, { r: 0.004 });
    for (let i = 0; i < 7; i++) b.box([0, -0.07 + i * 0.03, 0.036], [0.36, 0.008, 0.004], mat.rubber, { r: 0.001 });
  });
}
/** a console's lid, folded forward over the shroud, with its stays */
function cover(kit, desk) {
  const { mat, body } = kit;
  const { look, sill } = desk.plan;
  const s = desk.section(0);
  const start = desk.spot(0, s.out + s.depth + s.run + 0.055, s.top - 0.022);
  const long = Math.min(0.42, desk.far(0) - (s.out + s.depth + s.run) - 0.12);
  const drop = ((s.top - sill) * 0.86) / (desk.far(0) - s.out - s.depth - s.run);
  const f = frame(start, [0, 0, 1], [1, -drop, 0]);
  const half = look.hood.half - 0.06;
  kit.at(f, () => {
    body.box([0, long / 2 + 0.01, 0.012], [half * 2, long, 0.016], mat.desk, { r: 0.007, seg: 2 });
    for (const u of [-half + 0.12, half - 0.12]) body.box([u, 0.004, 0.006], [0.05, 0.03, 0.014], mat.black, { r: 0.004 });
    body.box([0, long - 0.04, 0.0215], [0.09, 0.03, 0.005], mat.steel, { r: 0.002 });
    kit.text('चालन पटल झाकण — बंद ठेवा\nDRIVING CONSOLE COVER — KEEP LOCKED', 0, long * 0.5, 0.013, '#a3161a', { z: 0.0202 });
  });
}
/** doors in the front of a console */
function consoleFront(kit, desk) {
  const { mat, body } = kit;
  const s = desk.section(0);
  const mid = (desk.plan.floor + 0.12 + s.edge - 0.14) / 2;
  const high = s.edge - 0.14 - desk.plan.floor - 0.14;
  for (const l of [-0.2, 0.2])
    kit.at(desk.knee(l, mid), () => {
      body.box([0, 0, 0.002], [0.385, high, 0.01], mat.desk, { r: 0.004, seg: 2 });
      body.turn(l < 0 ? 0.15 : -0.15, high * 0.32, [[0.012, 0.006], [0.012, 0.009], [0, 0.0095]], mat.steel, 16); // prettier-ignore
    });
}
/** everything on the desk */
export function buildControls(kit, desk) {
  const { look } = desk.plan;
  const { half } = look.hood;
  const h = look.hand;
  screens(kit, desk);
  const s = desk.section(0);
  const row = s.depth - 0.062;
  const deep = s.depth - 0.112;
  const beside = look.screens.at(-1).l + look.screens[0].w / 2 + 0.045; // clear of the screens, so the hand hides nothing
  handle(kit, desk.work(h * Math.min(beside, half - 0.2), deep), look.grip);
  doorKeys(kit, desk.work(-(half - 0.075), row), 'L');
  doorKeys(kit, desk.work(half - 0.075, row), 'R');
  inlay(kit, desk.work(-h * 0.02, row + 0.012), 0.26, 0.064, () => {
    const y = -0.001;
    for (const x of [-0.104, 0.104]) button(kit, x, y, '#44c96b', LAMP.ato, 'ATO');
    button(kit, -0.056, y, '#dfe7ea', LAMP.head, '☼');
    button(kit, 0.056, y, '#4c93e0', LAMP.horn, '♪');
    button(kit, 0, y, '#e24a35', LAMP.fault, '!', 0.0095);
    kit.text('एकत्र दाबा  PRESS BOTH TO START', 0, 0.0238, 0.0068);
    kit.text('START', -0.104, -0.0245, 0.0062);
    kit.text('HEADLAMP', -0.056, -0.0245, 0.0062);
    kit.text('FAULT', 0, -0.0245, 0.0062);
    kit.text('HORN', 0.056, -0.0245, 0.0062);
    kit.text('START', 0.104, -0.0245, 0.0062);
  });
  mushroom(kit, desk.work(-h * 0.31, row + 0.01));
  inlay(kit, desk.work(-h * 0.21, row + 0.006), 0.078, 0.062, () => {
    rotary(kit, -0.019, 0.008, 0.5, 'WIPER');
    rotary(kit, 0.019, 0.008, -0.6, 'LIGHTS');
  });
  extras(kit, desk, h);
}
/** what differs with the kind of desk: a full cab has radio, papers and a pedal within reach, a console has its lid */
function extras(kit, desk, h) {
  const { look } = desk.plan;
  const { half, soft } = look.hood;
  if (look.driver) {
    const side = half + soft + 0.1;
    radio(kit, desk.work(-h * side, 0.17));
    papers(kit, desk.work(h * (side + 0.02), 0.17));
    speaker(kit, desk.work(h * (half - 0.03), 0.105));
    pedal(kit, desk);
  } else {
    cover(kit, desk);
    if (look.path.flat > 1) consoleFront(kit, desk); // only a flat front has doors
    speaker(kit, desk.work(-h * 0.13, 0.105));
  }
}
/** screens in the raised face with their frames or common sheet of glass, and the keys beside them */
function screens(kit, desk) {
  const { look } = desk.plan;
  const { mat, body } = kit;
  const high = desk.faceLength(0) - 0.03;
  const [first, last] = [look.screens[0], look.screens.at(-1)].map((s) => s.l);
  const w = look.screens[0].w;
  const at = (l) => desk.face(l, 0.53);
  if (look.glassy) {
    const span = [first - w / 2 - 0.012, last + w / 2 + 0.012];
    const f = at((span[0] + span[1]) / 2);
    const wide = span[1] - span[0];
    kit.at(f, () => {
      body.box([0, 0, 0.001], [wide + 0.012, high + 0.014, 0.022], mat.steel, { r: 0.004, seg: 2 });
      body.box([0, 0, 0.003], [wide, high + 0.002, 0.024], mat.gloss, { r: 0.004, seg: 2 });
    });
    for (const s of look.screens) kit.screen(s.kind, moved(f, s.l - (span[0] + span[1]) / 2, 0, 0.0158), s.w, high - 0.012);
  } else
    for (const s of look.screens) {
      const f = at(s.l);
      kit.at(f, () => {
        body.box([0, 0, 0.002], [s.w + 0.016, high + 0.008, 0.026], mat.black, { r: 0.007, seg: 2 });
        for (let i = 0; i < 7; i++) body.box([(i - 3) * 0.034, -high / 2 + 0.0055, 0.0155], [0.024, 0.0065, 0.003], mat.dull, { r: 0.001 });
      });
      kit.screen(s.kind, moved(f, 0, 0.005, 0.0157), s.w - 0.006, high - 0.018);
    }
  const beside = (l, keys) => sideKeys(kit, desk.face(l, 0.53), keys);
  const gap = w / 2 + 0.052;
  if (last + gap + 0.035 < look.hood.half + 0.06) {
    beside(first - gap, [['CAB LT', '#d8dcda', 'aux'], ['TEST', '#d8dcda', 'aux'], ['RESET', '#e7a93a', 'aux']]); // prettier-ignore
    beside(last + gap, [['ATP', '#58c777', 'ready'], ['BUZZ', '#d8dcda', 'aux'], ['PANTO', '#69b3ec', 'ready']]); // prettier-ignore
  }
}
/** how far the handle leans for a notch from -1 (brake, towards the driver) to 1 (traction, away) */
export const leanOf = (notch) => -Math.max(-1, Math.min(1, notch || 0)) * SWING;
