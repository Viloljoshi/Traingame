// The wall behind the motorman: the door to the train, breaker cupboards, extinguisher, flags.
import { FINISH as F, facing, rounded, stuff } from './build.js';
import { FLOOR } from './shell.js';
import { DEV, SANS, wear } from './art.js';
import { M } from './kit.js';
import { caption, corners, grip, hatch, lamp, louvre, rotary, toggle } from './controls.js';
import { sign } from './signs.js';

const RED = stuff('#b3201a', 0.34, 0, F.paint);

/** the door to the passengers' part with its barred pane, handle and lock */
function backDoor(k, look) {
  const s = look.style === 'old' ? look.low : look.cupboard;
  const [w, h] = [0.33, 1.93];
  k.body.plate(rounded(-w - 0.035, w + 0.035, 0.0, h + 0.035, 0.02), 0, 0.012, look.back || look.wall, { r: 0.004 });
  k.body.plate(rounded(-w, w, 0.02, h, 0.018), 0.012, 0.03, s, { r: 0.004 });
  k.body.plate(rounded(-0.2, 0.2, 1.12, 1.68, 0.03), 0.03, 0.037, M.rubber, { r: 0.003 });
  k.body.plate(rounded(-0.18, 0.18, 1.14, 1.66, 0.022), 0.03, 0.0385, stuff('#0c1013', 0.09), { r: 0.001 });
  for (let i = 0; i < 6; i++)
    k.body.tube(
      [-0.15 + i * 0.06, -0.15 + i * 0.06].map((u, j) => [u, 1.13 + j * 0.54, 0.047]),
      0.005,
      M.steel,
      { n: 6 },
    );
  for (const v of [1.2, 1.6]) k.body.box(0, v, 0.04, 0.37, 0.012, 0.004, M.steel, { r: 0.001 });
  k.body.box(0.265, 0.93, 0.03, 0.055, 0.19, 0.006, M.dullSteel, { r: 0.002 });
  grip(k.body, [0.265, 0.99, 0.034], [0.18, 0.99, 0.034], [0, 0, 0.045], 0.0085, M.steel);
  k.body.box(0.265, 0.88, 0.036, 0.009, 0.02, 0.0015, M.hole, { r: 0 });
  k.body.box(0, 0.12, 0.03, 0.6, 0.2, 0.002, M.dullSteel, { r: 0.0005 });
  for (const v of [0.25, 0.95, 1.7]) k.body.box(-w - 0.005, v, 0.02, 0.03, 0.1, 0.018, M.dullSteel, { r: 0.005 });
  k.soil('rub', 0.02, 0.33, 0.7, 1.12, 0.03);
  k.soil('scratch', -0.3, 0.3, 0.22, 0.62, 0.03);
}
function cupboards(k, f, look) {
  const w = f.side(2) - 0.02;
  const s = look.cupboard;
  // u runs to the train's left on this wall, so the motorman's side is the positive one
  k.body.box((0.78 + w) / 2, 1.22, 0, w - 0.78, 1.46, 0.12, s, { r: 0.01, seg: 2, cell: 0.16 });
  for (const [v0, v1] of [
    [0.52, 1.2],
    [1.23, 1.92],
  ])
    k.in({ o: [0, 0, 0.12], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, () => hatch(k, 0.81, w - 0.03, v0, v1, s));
  k.in({ o: [0, 0, 0.129], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, () => {
    sign(k, look.dc ? 'voltsDc' : 'volts', (0.81 + w) / 2, 1.74, 0.0, 0.3, 0.13);
    louvre(k, 0.95, w - 0.18, 1.28, 1.48, 9, 0, s);
    grip(k.body, [0.87, 1.5, 0], [0.87, 1.64, 0], [0, 0, 0.03], 0.0065, M.chrome);
    k.body.box(0.87, 1.42, 0, 0.03, 0.045, 0.004, M.dullSteel, { r: 0.002 });
    k.body.box(0.87, 1.42, 0.004, 0.006, 0.016, 0.001, M.hole, { r: 0 });
    rotary(k, 0.87, 0.86, 0, { r: 0.013, turnTo: 90 });
    k.soil('rub', 0.8, 1.05, 1.38, 1.72);
    k.soil('rub', w - 0.4, w - 0.05, 0.7, 1.05);
    k.text((0.81 + w) / 2, 1.0, 0, look.style === 'old' ? 'M.C.B. PANEL' : 'MCB PANEL 110 V DC', 0.02, '#23262a', { hand: look.labels.hand });
  });
  if (look.style === 'modern') {
    k.body.box(-(0.82 + w) / 2, 1.42, 0, w - 0.82, 1.1, 0.16, s, { r: 0.01, seg: 2, cell: 0.16 });
    k.in({ o: [0, 0, 0.16], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, () => {
      hatch(k, -w + 0.03, -0.85, 1.4, 1.94, s, { hinge: 'right' });
      breakers(k, -(0.82 + w) / 2, 1.13, look);
    });
  } else breakers(k, -1.22, 1.5, look);
  flipSeat(k, -1.2, 0.55, look);
}
/** two rows of small circuit breakers behind a slotted cover */
function breakers(k, u, v, look) {
  k.body.box(u, v, 0, 0.62, 0.36, 0.012, look.style === 'old' ? stuff('#3a2a20', 0.5) : M.white, { r: 0.004 });
  corners(k, u - 0.31, u + 0.31, v - 0.18, v + 0.18, 0.012, 0.018);
  for (const row of [0.085, -0.075])
    for (let i = 0; i < 14; i++) {
      const x = u - 0.26 + i * 0.04;
      k.body.box(x, v + row, 0.01, 0.034, 0.085, 0.014, stuff('#c9cac5', 0.45), { r: 0 });
      k.body.box(x, v + row + (i % 5 === 3 ? -0.012 : 0.012), 0.022, 0.014, 0.022, 0.014, i % 6 === 2 ? stuff('#b3241c', 0.4) : M.black, { r: 0 });
    }
  k.text(u, v + 0.155, 0.012, 'CAB LT  FAN  AWS  TMS  HL  WIPER  HORN  RADIO  FLASHER  CCTV  EMR LT', 0.009, look.style === 'old' ? '#eee8d4' : '#222', { wide: 0.6 });
}
function extinguisher(k, u, v) {
  k.body.box(u, v + 0.24, 0, 0.09, 0.05, 0.05, M.dark, { r: 0.004 });
  const b = facing([u, v, 0.085], 0); // stands upright against the wall: its axis runs up the wall
  k.in({ o: b.o, u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0] }, () => {
    k.body.turn(
      0,
      0,
      [
        [0.06, 0],
        [0.07, 0.012],
        [0.07, 0.36],
        [0.055, 0.405],
        [0.022, 0.43],
        [0.02, 0.46],
      ],
      RED,
      { n: 28 },
    );
    k.body.turn(
      0,
      0,
      [
        [0.0715, 0.3],
        [0.0715, 0.318],
      ],
      M.dark,
      { n: 28 },
    );
    k.body.box(0, 0.01, 0.455, 0.03, 0.1, 0.018, M.black, { r: 0.004 });
    k.body.box(0, 0.02, 0.485, 0.022, 0.12, 0.01, M.steel, { r: 0.003 });
    k.body.tube(
      [
        [0.02, 0, 0.45],
        [0.08, 0.02, 0.42],
        [0.092, 0.03, 0.3],
        [0.084, 0.03, 0.1],
      ],
      [0.01, 0.01, 0.01, 0.016],
      M.black,
      { n: 8 },
    );
  });
  const r = k.sheet.place('fire', 190, 300, (g, W, H) => {
    g.fillStyle = '#f2ecdc';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#b3201a';
    g.fillRect(0, 0, W, 58);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = `700 30px ${SANS}`;
    g.fillText('FIRE', W / 2, 40);
    g.fillStyle = '#1b1b1b';
    g.font = `700 27px ${DEV}`;
    g.fillText('अग्निशामक', W / 2, 96);
    g.font = `600 19px ${SANS}`;
    ['ABC POWDER', '4 KG', '1 PULL PIN', '2 AIM AT BASE', '3 SQUEEZE'].forEach((t, i) => g.fillText(t, W / 2, 132 + i * 30));
    wear(g, W, H, 41, 1);
  });
  k.picture(u - 0.042, u + 0.042, v + 0.12, v + 0.25, 0.1565, r);
}
/** a flag rolled round its stick: the cloth lies in uneven turns and its free edge runs round it like a thread; (u, v) is its foot */
function rolledFlag(k, u, v, lean, s) {
  const at = (t) => [u + lean * t, v + 0.46 * t, 0.04];
  k.body.tube([at(0), at(1.1)], 0.0065, stuff('#a9814e', 0.7), { n: 8 });
  const turns = Array.from({ length: 12 }, (_, i) => i / 11);
  k.body.tube(
    turns.map((t) => at(0.05 + t * 0.94)),
    turns.map((t, i) => (i === 0 || i === 11 ? 0.0085 : 0.0135 + 0.0045 * t + 0.0014 * Math.sin(i * 2.4))),
    s,
    { n: 12 },
  );
  const edge = Array.from({ length: 40 }, (_, i) => {
    const t = i / 39;
    const [x, y, z] = at(0.12 + t * 0.85);
    const r = 0.0125 + 0.0045 * t;
    return [x + Math.cos(t * 15) * r, y, z + Math.sin(t * 15) * r];
  });
  k.body.tube(edge, 0.0034, s, { n: 6 });
}
/** red and green flag in a leather case */
function flagCase(k, u, v) {
  rolledFlag(k, u - 0.02, v - 0.36, -0.016, stuff('#b8261d', 0.85, 0, F.cloth));
  rolledFlag(k, u + 0.022, v - 0.36, 0.02, stuff('#1c7a3e', 0.85, 0, F.cloth));
  const leather = stuff('#4a2f1c', 0.6, 0, F.leather);
  k.body.box(u, v - 0.22, 0.004, 0.105, 0.34, 0.07, leather, { r: 0.018, seg: 2 });
  for (const dv of [-0.3, -0.11]) {
    k.body.box(u, v + dv, 0.002, 0.112, 0.022, 0.0755, stuff('#33200f', 0.55, 0, F.leather), { r: 0.004 });
    k.body.box(u + 0.012, v + dv, 0.0765, 0.024, 0.028, 0.003, M.chrome, { r: 0.002 });
  }
}
/** battery and charger switches over the door in the back wall @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function headPanel(k, f, look) {
  if (look.style !== 'modern') return;
  k.at([f.back + 0.05, 0.05, 3.245], 0, Math.PI, () => {
    k.body.box(0, 0, -0.05, 0.3, 0.2, 0.07, M.crinkle, { r: 0.006 });
    ['BATTERY', 'CHARGER', 'BL KEY'].forEach((t, i) => rotary(k, -0.09 + i * 0.09, 0.02, 0.02, { r: 0.014, label: t, high: 0.008 }));
    ['green', 'red', 'yellow'].forEach((c, i) => lamp(k, -0.09 + i * 0.09, -0.055, 0.02, c, i === 0 ? 'power' : 'none'));
    toggle(k, 0.13, -0.055, 0.02);
    caption(k, 0, 0.066, 0.02, 'CAB SUPPLY', { high: 0.009 });
  });
}
/** drop-down seat for the second man, folded against the back wall */
function flipSeat(k, u, v, look) {
  k.body.box(u, v, 0, 0.4, 0.36, 0.055, look.seat.cover, { r: 0.022, seg: 2, cell: 0.12 });
  for (const s of [-1, 1]) k.body.box(u + s * 0.15, v - 0.2, 0, 0.03, 0.07, 0.05, look.seat.frame, { r: 0.006 });
}
/** a wall of equipment behind the motorman: breaker cupboard, air cocks, extinguisher, flags @param {import('./kit.js').Kit} k @param {object} f from frontOf @param {object} look an entry of LOOKS */
export function backWall(k, f, look) {
  k.at([f.back + 0.001, 0, FLOOR], 0, Math.PI, () => {
    backDoor(k, look);
    cupboards(k, f, look);
    extinguisher(k, -0.62, 0.22);
    flagCase(k, 0.55, 1.62);
  });
}
