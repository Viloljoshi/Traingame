// The buildings everybody knows: the terminus with its dome, Churchgate, Mumbai Central, Bandra's tiled cottage, Byculla's black stone, the white dome of Thane.
import { chance, frame, plate, shade } from './paint.js';
import { own, uv } from './signs.js';
import { facing, flat, gable, hipped, porch, ring, stone, turret, walls } from './walls.js';

const SAND = '#c9ab78';
const TILES = '#8f4a38';
/** the central block of 1887: pointed arches in rows, round corner turrets, gables, and the ribbed dome with its statue */
function csmt(k, f, b) {
  const top = walls(k, f, { l: b.l, w: b.w, storeys: 4, high: 5.2, bay: 4.4, wall: SAND, ground: 'arch', upper: 'arch', band: '#94713f' });
  ring(k, f, b.l, b.w, top, 0.8, 0.35, stone(SAND));
  hipped(k, f, b.l - 2, b.w - 2, top + 0.4, 6, TILES);
  const face = facing(f, b.f);
  const out = b.f * (b.w / 2);
  for (const a of [-1, 1]) {
    turret(k, f.at((a * b.l) / 2, out), 3.1, top + 5, 8.5, SAND, '#a99470');
    turret(k, f.at((a * b.l) / 2, -out), 2.2, top + 3, 6, SAND, '#a99470');
    // gabled bays on either side of the middle
    const g = frame(...f.at(a * b.l * 0.28, out - b.f * 2), f.yaw + Math.PI / 2);
    k.frame.box(g.x, g.y, g.z, 5.5, 10, top + 2.5, g.yaw, SAND);
    gable(k, g, 5.7, 10, top + 2.5, 6, TILES, { end: SAND, eave: 0.3 });
    const front = b.f * (b.w / 2 + 0.85);
    for (let i = 0; i < 4; i++) plate(k.sign, f.at(a * b.l * 0.28, front, i * 5.2 + 0.4), face, 5, 4.8, uv('arch'), '#e3c892');
    for (const s of [-1, 1]) turret(k, f.at(a * b.l * 0.28 + s * 5, out + b.f * 0.6), 0.8, top + 4, 4.5, SAND, '#a99470');
  }
  // the entrance under the dome with the clock
  const mid = f.at(0, out - b.f * 1.5);
  k.frame.box(...mid, 15, 5.5, top + 5, f.yaw, SAND);
  const front = b.f * (b.w / 2 + 1.3);
  for (let i = 0; i < 4; i++) for (const a of [-4.6, 0, 4.6]) plate(k.sign, f.at(a, front, i * 5.2 + 0.4), face, 4.2, 4.8, uv('arch'), '#e3c892');
  plate(k.sign, f.at(0, front, top + 0.6), face, 3.6, 3.6, uv('clock'));
  plate(k.name, f.at(0, front + b.f * 0.1, 4.9), face, 12, 1.5, own.title);
  for (const a of [-7, 7]) turret(k, f.at(a, front), 1.1, top + 8, 6, SAND, '#a99470');
  dome(k, f.at(0, 0, top + 3));
}
function dome(k, p) {
  k.frame.tube(p[0], p[1], p[2], 9.6, 9, SAND, 8);
  for (let i = 0; i < 8; i++) {
    const e = ((i + 0.5) / 8) * Math.PI * 2;
    const r = 9.6 * Math.cos(Math.PI / 8) + 0.06;
    plate(k.sign, [p[0] + Math.cos(e) * r, p[1] + Math.sin(e) * r, p[2] + 2.4], e, 4.6, 5.6, uv('arch'), '#e3c892');
    const v = (i / 8) * Math.PI * 2;
    turret(k, [p[0] + Math.cos(v) * 9.8, p[1] + Math.sin(v) * 9.8, p[2]], 0.75, 10, 4, SAND, '#a99470');
  }
  k.frame.tube(p[0], p[1], p[2] + 9, 10.1, 0.9, '#94713f', 16);
  k.frame.dome(p[0], p[1], p[2] + 9.9, 9, 14.5, '#b59a6c', { n: 16, rings: 9, hex2: '#c8ad7d' });
  for (let i = 0; i < 16; i++) {
    const at = (j) => {
      const [a, e] = [(i / 16) * Math.PI * 2, (j / 6) * (Math.PI / 2)];
      return [p[0] + Math.cos(a) * 9.1 * Math.cos(e), p[1] + Math.sin(a) * 9.1 * Math.cos(e), p[2] + 9.95 + 14.5 * Math.sin(e)];
    };
    for (let j = 0; j < 6; j++) k.frame.bar(at(j), at(j + 1), 0.34, '#8d7147');
  }
  // lantern and the statue of Progress with her torch
  const z = p[2] + 23.8;
  k.frame.tube(p[0], p[1], z, 1.7, 2.6, SAND, 8);
  k.frame.tube(p[0], p[1], z + 2.6, 2, 2.4, '#8d7147', 8, 0.7);
  k.frame.tube(p[0], p[1], z + 5, 0.75, 3.1, '#d6c7a4', 8, 0.36);
  k.frame.dome(p[0], p[1], z + 8, 0.36, 0.5, '#d6c7a4', { n: 6, rings: 3 });
  k.frame.bar([p[0], p[1], z + 7.4], [p[0] + 0.9, p[1] + 0.2, z + 9.4], 0.2, '#d6c7a4');
}
function starChamber(k, f, b) {
  const top = walls(k, f, { l: b.l, w: b.w, storeys: 3, high: 5.2, bay: 4.2, wall: SAND, ground: 'arch', upper: 'arch', band: '#94713f' });
  for (const o of [-0.25, 0.25]) gable(k, frame(...f.at(0, b.w * o), f.yaw), b.l, b.w / 2, top, 7, '#7d7470', { end: SAND, eave: 0.3 });
  for (const a of [-1, 1]) for (const o of [-1, 0, 1]) turret(k, f.at((a * b.l) / 2, (o * b.w) / 2), 1.2, top + 3, 6.5, SAND, '#8f7f63');
}
/** open hall in front of the buffers: arches or slim posts, a long flat roof with a red strip of roof lights */
function concourse(k, f, b) {
  const [n, m] = [Math.max(1, Math.round(b.l / 9)), Math.max(1, Math.round(b.w / 8))];
  k.light(0.7);
  k.floor.quad(f.at(-b.l / 2, b.w / 2, 0.98), f.at(b.l / 2, b.w / 2, 0.98), f.at(b.l / 2, -b.w / 2, 0.98), f.at(-b.l / 2, -b.w / 2, 0.98), '#efe6d2', [
    [0, 0],
    [b.l / 3.6, 0],
    [b.l / 3.6, b.w / 3.6],
    [0, b.w / 3.6],
  ]);
  ring(k, f, b.l, b.w, -0.6, 1.58, 0.05, '#a59d8d');
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const p = f.at((i / n - 0.5) * (b.l - 1), (j / m - 0.5) * (b.w - 1), 0.98);
      k.frame.tube(...p, 0.42, 6.4, '#d8c8a4', 8);
      k.frame.box(...p, 1.2, 1.2, 0.9, f.yaw, '#7a6a52');
      if (i < n && j < m) k.glow.box(...f.at(((i + 0.5) / n - 0.5) * (b.l - 1), ((j + 0.5) / m - 0.5) * (b.w - 1), 7), 1.4, 0.3, 0.07, f.yaw, '#fff1d0');
    }
  k.frame.box(...f.at(0, 0, 7.3), b.l + 2, b.w + 2, 0.7, f.yaw, '#d9ccb0');
  ring(k, f, b.l + 1.6, b.w + 1.6, 8, 1, 0.2, '#e2d6bb');
  gable(k, frame(...f.at(0, 0), f.yaw + Math.PI / 2), b.w * 0.9, b.l * 0.3, 8, 1.6, TILES, { end: '#d9ccb0' });
}
/** the plain tall office block of 1957 over the head of Churchgate station */
function churchgate(k, f, b) {
  const top = walls(k, f, { l: b.l, w: b.w, storeys: 7, high: 3.7, bay: 4.2, wall: '#ddd4c2', ground: 'arch', band: '#a9685a' });
  flat(k, f, b.l, b.w, top, b.r, '#ddd4c2');
  k.frame.box(...f.at(-b.l * 0.36, 0), 9, b.w + 2.4, top + 6, f.yaw, '#e6dcc6');
  for (const s of [-1, 1]) {
    plate(k.name, f.at(0, s * (b.w / 2 + 0.5), 4.2), facing(f, s), 18, 2.2, own.title);
    porch(k, f, s, b.w, 0, 30, 4, '#c8c2b2', '#8f979b');
  }
}
function oldOffices(k, f, b) {
  const wall = '#8a8074';
  const top = walls(k, f, { l: b.l, w: b.w, storeys: 3, high: 5, bay: 4.4, wall, ground: 'arch', upper: 'arch', band: '#d8cdb4' });
  hipped(k, f, b.l, b.w, top, 7, '#8a5a48');
  const [x, y, z] = f.at(0, b.f * (b.w / 2 - 5));
  k.frame.box(x, y, z, 11, 11, top + 9, f.yaw, wall);
  k.frame.tube(x, y, z + top + 9, 5.2, 2.4, '#d8cdb4', 12);
  k.frame.dome(x, y, z + top + 11.4, 5, 7.5, '#cfc6b2', { n: 14, rings: 7, belly: 0.12 });
  for (const a of [-1, 1]) {
    const p = f.at((a * b.l) / 2 - a * 4, b.f * (b.w / 2 - 4));
    k.frame.box(...p, 8, 8, top + 4, f.yaw, wall);
    k.frame.dome(p[0], p[1], p[2] + top + 4, 3.4, 5, '#cfc6b2', { n: 12, rings: 6, belly: 0.12 });
  }
}
/** the concrete terminus of 1930: stepped middle, tall windows, clock, and the little red engine in its garden */
function mumbaiCentral(k, f, b) {
  const wall = '#dfd3bd';
  const top = walls(k, f, { l: b.l, w: b.w, storeys: 3, high: 5, bay: 5, wall, ground: 'arch', upper: 'glass', band: '#b9a68a' });
  flat(k, f, b.l, b.w, top, b.r, wall);
  const out = b.f * (b.w / 2 - 3);
  for (const [l, h] of [
    [34, 3.5],
    [22, 7],
    [11, 10.5],
  ])
    k.frame.box(...f.at(0, out), l, 7.5, top + h, f.yaw, wall);
  const face = facing(f, b.f);
  const front = b.f * (b.w / 2 + 0.85);
  for (let a = -14; a <= 14; a += 4) plate(k.sign, f.at(a, front, 5.5), face, 2.6, 11, uv('glass'), '#cfdde0');
  plate(k.sign, f.at(0, front, top + 4.6), face, 4.2, 4.2, uv('clock'));
  plate(k.name, f.at(0, front + b.f * 0.05, 4), face, 20, 2.4, own.title);
  porch(k, f, b.f, b.w + 1.7, 0, 30, 6, '#cbbfa6', '#8a6f55');
  toyEngine(k, frame(...f.at(-22, b.f * (b.w / 2 + 12)), f.yaw), '#a8262c', 0);
}
/** Bandra: low cottage with steep red tiles, a row of small gables, fretwork eaves and a porch tower with a pointed cap */
function bandra(k, f, b) {
  const wall = '#d6b98c';
  const red = '#9c4632';
  const high = walls(k, f, { l: b.l, w: b.w * 0.72, storeys: 1, high: 4.6, bay: 3.4, wall, ground: 'arch' });
  hipped(k, f, b.l, b.w * 0.72, high, 6.4, red);
  for (const s of [-1, 1])
    for (let a = -b.l / 2 + 5; a < b.l / 2 - 3; a += 7.4) {
      if (s === b.f && Math.abs(a) < 5) continue;
      const g = frame(...f.at(a, s * b.w * 0.25), f.yaw + Math.PI / 2);
      gable(k, g, b.w * 0.26, 3.6, high + 0.9, 2.3, red, { end: '#e9dcc0', eave: 0.35 });
      plate(k.sign, f.at(a, s * (b.w * 0.38 + 0.03), high + 1), facing(f, s), 1.5, 1.5, uv('window'), '#e9dcc0');
    }
  for (const s of [-1, 1]) for (let a = -b.l / 2; a < b.l / 2; a += 0.8) k.small.box(...f.at(a, s * (b.w * 0.36 + 0.75), high - 0.5), 0.36, 0.05, 0.5, f.yaw, '#f1e8d2');
  const p = f.at(0, b.f * b.w * 0.42);
  for (const a of [-1, 1])
    for (const o of [-1, 1])
      k.frame.box(
        p[0] + Math.cos(f.yaw) * a * 2.4 + Math.sin(f.yaw) * o * 2.4,
        p[1] + Math.sin(f.yaw) * a * 2.4 - Math.cos(f.yaw) * o * 2.4,
        p[2],
        0.7,
        0.7,
        5,
        f.yaw,
        wall,
      );
  k.frame.box(p[0], p[1], p[2] + 5, 5.8, 5.8, 4.6, f.yaw, wall);
  for (let i = 0; i < 4; i++) {
    const e = f.yaw + (i * Math.PI) / 2;
    plate(k.sign, [p[0] + Math.cos(e) * 2.93, p[1] + Math.sin(e) * 2.93, p[2] + 5.6], e, 3, 3.4, uv('arch'), wall);
  }
  hipped(k, frame(p[0], p[1], p[2], f.yaw), 5.8, 5.8, 9.6, 7, red);
  k.frame.bar([p[0], p[1], p[2] + 16.4], [p[0], p[1], p[2] + 18.4], 0.12, '#4a3a2c');
  plate(k.name, f.at(0, b.f * (b.w * 0.42 + 3), 4.9), facing(f, b.f), 5, 0.62, own.title);
}
/** Byculla: black basalt with pale trim and a wide carriage porch */
function byculla(k, f, b) {
  const wall = '#6a655f';
  const pale = '#d9ccae';
  const top = walls(k, f, { l: b.l, w: b.w, storeys: 2, high: 4.8, bay: 4, wall, ground: 'arch', upper: 'arch', band: pale });
  hipped(k, f, b.l, b.w, top, 5.5, '#a0523c');
  for (const s of [-1, 1]) for (let a = -b.l / 2; a <= b.l / 2 + 0.1; a += 8) k.frame.box(...f.at(a, s * (b.w / 2 + 0.12)), 0.6, 0.3, top, f.yaw, pale);
  const o = b.f * (b.w / 2 + 3.6);
  for (let a = -11; a <= 11; a += 5.5) k.frame.box(...f.at(a, o + b.f * 3), 1.1, 1.1, 4.8, f.yaw, wall);
  k.frame.box(...f.at(0, o, 4.8), 24.5, 8, 0.9, f.yaw, pale);
  for (let a = -8.25; a <= 8.3; a += 5.5) plate(k.sign, f.at(a, o + b.f * 3.6, 0.2), facing(f, b.f), 4.4, 4.6, uv('arch'), pale);
  plate(k.name, f.at(0, o + b.f * 4.1, 4.85), facing(f, b.f), 9, 0.8, own.title);
}
/** white tent roof with a scalloped edge, sixteen folds round a tall mast */
function tent(k, f, r, z, h, n = 16) {
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
    const m = (a + b) / 2;
    const at = (e, q, y) => f.at(Math.cos(e) * q, Math.sin(e) * q, y);
    // each fold sags between two ribs and draws in at the rim
    const J = [0.06, 0.25, 0.5, 0.75, 1];
    const up = (t) => z + h * (1 - t) ** 1.7;
    for (let j = 0; j < 4; j++) {
      const [s, t] = [J[j], J[j + 1]];
      const [q, u] = [s * (1 - 0.1 * s), t * (1 - 0.1 * t)];
      for (const e of [a, b])
        k.frame.quad(at(e, r * s, up(s)), at(e, r * t, up(t)), at(m, r * u, up(t) - 0.9 * t), at(m, r * q, up(s) - 0.9 * s), i % 2 ? '#f4f0e4' : '#ebe5d6');
    }
    k.frame.bar(at(a, r * 0.06, up(0.06) + 0.05), at(a, r * 0.5, up(0.5) + 0.05), 0.2, '#d8d2c2');
    k.frame.bar(at(a, r * 0.5, up(0.5) + 0.05), at(a, r, up(1) + 0.05), 0.2, '#d8d2c2');
    if (r > 15 && i % 2 === 0) k.frame.tube(...at(a, r * 0.92), 0.3, z + 0.2, '#e4e0d4', 8);
    if (i % 2) k.glow.box(...at(m, r * 0.6, up(0.6) - 1.3), 0.8, 0.8, 0.1, f.yaw, '#fff2d6');
  }
  k.frame.tube(...f.at(0, 0), r > 15 ? 0.7 : 0.2, z + h + 2, '#e4e0d4', 10, 0.15);
}
function thaneDome(k, f, b) {
  tent(k, f, Math.min(b.l, b.w) / 2, 6.8, 11);
  plate(k.name, f.at(0, -b.f * (b.w / 2 - 2), 4.4), facing(f, -b.f), 12, 1.5, own.title);
}
function tents(k, f, b) {
  const along = b.l >= b.w;
  const [long, short] = along ? [b.l, b.w] : [b.w, b.l];
  const n = Math.max(2, Math.round(long / Math.max(6, short)));
  for (let i = 0; i < n; i++) {
    const s = -long / 2 + (long * (i + 0.5)) / n;
    tent(k, frame(...(along ? f.at(s, 0) : f.at(0, s)), f.yaw), Math.min(short, long / n) * 0.56, 3.4, 2.6, 8);
  }
}
/** Kalyan's west front: a long round silver tube carried along the edge of the roof */
function kalyan(k, f, b) {
  const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(1, b.h), high: 3.8, bay: 4.4, wall: '#b9bcc0', ground: 'glass', upper: 'glass' });
  flat(k, f, b.l, b.w, top, b.r, '#aeb2b6');
  const n = 12;
  const at = (a, i) => f.at(a, b.f * (b.w / 2 + 0.6) + Math.cos((i / n) * 6.2832) * 1.9, top + 0.8 + Math.sin((i / n) * 6.2832) * 1.9);
  const cuts = Math.round(b.l / 5);
  for (let j = 0; j < cuts; j++)
    for (let i = 0; i < n; i++)
      k.frame.quad(
        at(-b.l / 2 + (b.l * j) / cuts, i),
        at(-b.l / 2 + (b.l * (j + 1)) / cuts, i),
        at(-b.l / 2 + (b.l * (j + 1)) / cuts, i + 1),
        at(-b.l / 2 + (b.l * j) / cuts, i + 1),
        j % 2 ? '#c9ced2' : '#b9bfc4',
      );
  const o = b.f * (b.w / 2 + 2.62);
  plate(k.name, f.at(0, o, top + 0.1), facing(f, b.f), 14, 1.75, own.title);
  plate(k.sign, f.at(-9.5, o, top - 0.4), facing(f, b.f), 2.4, 2.4, uv('clock'));
  porch(k, f, b.f, b.w, 0, b.l * 0.7, 4, '#aab0b4', '#8f979b');
}
/** what is left of a line that was never finished: bare columns with their cross-beams */
function columns(k, f, b) {
  for (let a = -b.l / 2 + 3; a < b.l / 2; a += 12) {
    k.frame.box(...f.at(a, 0), 1.6, 1.8, 7.4, f.yaw, '#b3aea2');
    k.frame.box(...f.at(a, 0, 7.4), 2, Math.min(9, b.w), 1.5, f.yaw, '#bdb8ac');
    for (const o of [-1, 0, 1]) k.small.bar(f.at(a, o * 2, 8.9), f.at(a, o * 2.1, 10), 0.08, '#7a4a34');
  }
}
/** a narrow-gauge engine with one or more little coaches, 2 ft gauge */
export function toyEngine(k, f, hex, coaches = 2) {
  const n = 1 + coaches;
  for (const o of [-0.31, 0.31]) k.small.bar(f.at(-4, o, 0.05), f.at(n * 7.4, o, 0.05), 0.09, '#6b5f52');
  k.frame.box(...f.at(0, 0, 0.5), 5, 1.7, 1.2, f.yaw, hex);
  k.frame.box(...f.at(-1.2, 0, 1.7), 2, 1.8, 1.1, f.yaw, shade(hex, 1.2));
  k.frame.box(...f.at(-1.2, 0, 2.8), 2.4, 2, 0.12, f.yaw, '#e8e2d0');
  for (const a of [-1.6, 0, 1.6]) k.small.box(...f.at(a, 0, 0.1), 0.7, 1.1, 0.5, f.yaw, '#1f1d1b');
  for (let i = 1; i <= coaches; i++) {
    const a = i * 7.4;
    k.frame.box(...f.at(a, 0, 0.55), 6.6, 1.8, 1.9, f.yaw, i % 2 ? '#2f6fa8' : '#b5382a');
    k.frame.box(...f.at(a, 0, 2.45), 6.8, 2, 0.16, f.yaw, '#e9e4d6');
    for (const s of [-1, 1]) for (let j = 0; j < 5; j++) plate(k.sign, f.at(a - 2.6 + j * 1.3, s * 0.92, 1.35), facing(f, s), 0.95, 0.8, uv('glass'));
  }
}
const KNOWN = [
  [/^Chhatrapati Shivaji Maharaj Terminus, central/, csmt],
  [/^North wing \(Star Chamber/, starChamber],
  [/^(Suburban|Main line) concourse/, concourse],
  [/^Churchgate station building/, churchgate],
  [/^Western Railway old headquarters/, oldOffices],
  [/^Mumbai Central main station/, mumbaiCentral],
  [/^Bandra station building/, bandra],
  [/^Byculla station building/, byculla],
  [/^Thane Station Dome/, thaneDome],
  [/tensile canopy|^Mumbra entrance canopy/, tents],
  [/^Kalyan west entrance/, kalyan],
  [/^Unfinished columns/, columns],
];
/** builds a known landmark in place of an ordinary building; false when it is not one */
export function landmark(k, f, b, style) {
  const known = KNOWN.find(([name]) => name.test(b.n || ''));
  if (!known) return false;
  known[1](k, f, b, style);
  return true;
}
/** small things that belong to one station only, named in its style */
export function extras(k, style, islands, builds, info) {
  const list = style.extra || [];
  if (list.includes('toy-train')) {
    const b = builds.find((o) => /^Neral toy/.test(o.n || ''));
    if (b) toyEngine(k, frame(...frame(b.x, b.y, info.ground(b.x, b.y), b.a).at(-b.l / 2, b.f * (b.w / 2 + 2.6)), b.a), '#2f7d52', 3);
  }
  if (list.includes('flowers'))
    for (const isl of islands)
      for (let d = isl.from + 14; d < isl.to - 10; d += 9) {
        if (isl.edges[1] && isl.edges[0]) break;
        const p = isl.at(d, isl.edges[0] ? isl.row(d).w - 0.7 : 0.7);
        k.small.box(...p, 3.4, 0.6, 0.4, isl.yaw(d), '#a8553c');
        for (let i = 0; i < 9; i++) {
          const a = -1.5 + i * 0.37;
          k.small.box(
            p[0] + Math.cos(isl.yaw(d)) * a,
            p[1] + Math.sin(isl.yaw(d)) * a,
            p[2] + 0.4,
            0.26,
            0.4,
            0.2 + 0.25 * chance(d, i),
            isl.yaw(d),
            i % 3 ? '#4f8a3c' : ['#d8406a', '#f0c21a', '#e8e4f0'][Math.floor(chance(i, d) * 3)],
          );
        }
      }
}
