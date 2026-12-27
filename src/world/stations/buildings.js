// Buildings at and around a station, each kind built so that it can be told apart: booking offices, temples, mosques, cinemas, sheds, markets.
import { chance, frame, mix, plate, shade } from './paint.js';
import { ADVERTS, STALLS, own, uv } from './signs.js';
import { facing, flat, gable, hipped, porch, stone, vault, walls } from './walls.js';
import { landmark } from './landmarks.js';

const has = (b, tag) => b.s?.includes(tag);
/** the roof its notes speak of */
function roofed(k, f, b, z) {
  const rise = Math.min(4.5, b.w * 0.24);
  if (has(b, 'gable') || has(b, 'sheet')) gable(k, f, b.l, b.w, z, has(b, 'sheet') ? rise * 0.6 : rise, b.r, { end: shade(b.c, 0.92) });
  else if (has(b, 'tile')) hipped(k, f, b.l, b.w, z, rise * 1.1, b.r);
  else if (has(b, 'round')) vault(k, f, b.l, b.w, z, Math.min(4, b.w * 0.25), b.r);
  else flat(k, f, b.l, b.w, z, b.r, b.c);
}
const title = (k, f, b, z, wide = 6) =>
  plate(k.name, f.at(0, b.f * (b.w / 2 + 0.16), z), facing(f, b.f), Math.min(wide, b.l * 0.8), Math.min(wide, b.l * 0.8) / 8, own.title);

const KINDS = {
  booking(k, f, b, style, info) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(1, b.h), wall: b.c, ground: 'grille', band: shade(b.c, 0.8) });
    roofed(k, f, b, top);
    porch(k, f, b.f, b.w, 0, Math.min(b.l * 0.9, 12), 2.4, style.col, style.col, info.free);
    title(k, f, b, 3.55);
    const face = facing(f, b.f);
    ['tickets', 'atvm', 'master'].forEach((name, i) => plate(k.sign, f.at((i - 1) * Math.min(3.2, b.l * 0.3), b.f * (b.w / 2 + 0.06), 2.35), face, 1.5, 0.75, uv(name)));
    k.frame.box(...f.at(0, b.f * (b.w / 2 + 0.25)), b.l * 0.8, 0.5, 1, f.yaw, style.skirt);
  },
  entrance(k, f, b, style, info) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(1, b.h), high: 3.8, wall: b.c, ground: 'arch', upper: 'glass' });
    roofed(k, f, b, top);
    porch(k, f, b.f, b.w, 0, Math.min(b.l, 14), 3.4, b.r, style.col, info.free);
    title(k, f, b, 3.75, 9);
  },
  cabin(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(1, b.h), high: 3, wall: b.c, ground: 'door' });
    roofed(k, f, b, top);
  },
  toilet(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: 1, high: 2.9, wall: b.c, ground: 'jaali' });
    roofed(k, f, b, top);
    plate(k.sign, f.at(0, b.f * (b.w / 2 + 0.05), 2.1), facing(f, b.f), 1.4, 0.7, uv('toilet'));
  },
  heritage(k, f, b) {
    const top = walls(k, f, {
      l: b.l,
      w: b.w,
      storeys: Math.max(1, b.h),
      high: 4.4,
      bay: 3.9,
      wall: b.c,
      ground: 'arch',
      upper: has(b, 'arch') ? 'arch' : 'french',
      band: stone(b.c),
    });
    roofed(k, f, b, top);
    if (b.l < 12) return;
    // a taller middle with its own gable marks the way in
    const g = frame(...f.at(0, b.f * (b.w / 2 - 1)), f.yaw + Math.PI / 2);
    k.frame.box(g.x, g.y, g.z, 3, 6.5, top + 1.2, f.yaw + Math.PI / 2, b.c);
    gable(k, { ...g, at: g.at }, 3.2, 6.5, top + 1.2, 2.6, b.r, { end: b.c });
    plate(k.sign, f.at(0, b.f * (b.w / 2 + 0.56)), facing(f, b.f), 4, 4.2, uv('arch'), b.c);
    plate(k.sign, f.at(0, b.f * (b.w / 2 + 0.56), top - 1), facing(f, b.f), 1.5, 1.5, uv('clock'));
    title(k, f, { ...b, w: b.w + 1 }, 4.6);
  },
  temple(k, f, b) {
    const hall = Math.min(4.2, 3 + b.l * 0.04);
    walls(k, f, { l: b.l, w: b.w, storeys: 1, high: hall, wall: b.c, ground: 'arch', bay: 3 });
    flat(k, { ...f, x: f.x + 0.01 }, b.l, b.w, hall, b.r, '#e8d9b8');
    const r = Math.max(1.4, Math.min(5, Math.min(b.l, b.w) * 0.32));
    const [x, y] = f.at(-b.l * 0.18, 0);
    let z = f.z + hall;
    const paint = ['#e9a13b', '#f4e6c8', '#d9604a'];
    for (let i = 0; i < 7; i++) {
      const s = r * 2 * (1 - i * 0.115);
      k.frame.box(x, y, z, s, s, r * 0.42, f.yaw, paint[i % 3]);
      z += r * 0.42;
    }
    k.frame.dome(x, y, z, r * 0.42, r * 0.5, '#e2b51c', { n: 10, rings: 4, belly: 0.3 });
    k.frame.bar([x, y, z + r * 0.4], [x, y, z + r * 0.4 + 2.6], 0.07, '#8a6a3c');
    k.small.quad([x, y, z + r * 0.4 + 1.7], [x + 1.3, y + 0.3, z + r * 0.4 + 2], [x + 1.3, y + 0.3, z + r * 0.4 + 2.05], [x, y, z + r * 0.4 + 2.5], '#ee7a1c');
  },
  mosque(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(2, b.h), high: 3.8, wall: '#eef0e6', ground: 'arch', upper: 'arch', band: '#2f7d52' });
    flat(k, f, b.l, b.w, top, '#d9dcd0', '#eef0e6');
    const r = Math.min(4.5, Math.min(b.l, b.w) * 0.24);
    k.frame.tube(...f.at(0, 0, top), r, 1.2, '#eef0e6', 14);
    k.frame.dome(...f.at(0, 0, top + 1.2), r, r * 1.35, '#2f8f5a', { n: 14, rings: 7, belly: 0.22 });
    for (const a of [-1, 1]) {
      const p = f.at((a * b.l) / 2 - a * 1.1, b.f * (b.w / 2 - 1.1));
      k.frame.tube(...p, 0.95, top + 7, '#f2f3ea', 10, 0.75);
      k.frame.tube(p[0], p[1], p[2] + top + 7, 1.3, 0.45, '#2f7d52', 10);
      k.frame.dome(p[0], p[1], p[2] + top + 7.45, 0.8, 1.7, '#2f8f5a', { n: 10, rings: 5, belly: 0.25 });
    }
  },
  church(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: 1, high: 6.4, wall: '#efeadc', ground: 'arch', bay: 4.2 });
    gable(k, f, b.l, b.w, top, Math.min(5, b.w * 0.4), '#a8553c', { end: '#efeadc' });
    const p = f.at(b.l / 2 - 2, 0);
    k.frame.box(...p, 4, 4, top + 7, f.yaw, '#efeadc');
    k.frame.tube(p[0], p[1], p[2] + top + 7, 2.7, 4.6, '#a8553c', 4, 0.05);
    k.frame.box(p[0], p[1], p[2] + top + 11.4, 0.16, 0.16, 1.9, f.yaw, '#efeadc');
    k.frame.box(p[0], p[1], p[2] + top + 12.4, 0.16, 1.1, 0.16, f.yaw, '#efeadc');
  },
  theatre(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(2, b.h), high: 4, wall: b.c, ground: 'shutter', upper: 'jaali', bay: 5 });
    roofed(k, f, b, top);
    const face = facing(f, b.f);
    k.frame.box(...f.at(0, b.f * (b.w / 2 + 1.1), 3.7), b.l * 0.6, 2.2, 0.8, f.yaw, '#a8262c');
    for (const s of [-1, 1]) plate(k.sign, f.at(s * b.l * 0.2, b.f * (b.w / 2 + 0.1), 4.7), face, Math.min(6, b.l * 0.34), 3, uv(ADVERTS[s > 0 ? 4 : 5]));
    k.frame.box(...f.at(b.l * 0.42, b.f * (b.w / 2 + 0.3), 3), 1.4, 0.7, top, f.yaw, '#d8a21e');
  },
  factory(k, f, b, style) {
    const high = has(b, 'big') ? 7 : 5;
    walls(k, f, { l: b.l, w: b.w, storeys: 1, high, bay: 6, wall: mix(b.c, '#8d969a', 0.4), ground: 'shutter' });
    const n = Math.max(1, Math.round(b.w / 18));
    for (let i = 0; i < n; i++)
      gable(k, frame(...f.at(0, -b.w / 2 + (b.w * (i + 0.5)) / n), f.yaw), b.l, b.w / n, high, Math.min(3, (b.w / n) * 0.18), b.r, { eave: 0.1, end: style.col });
    for (let a = -b.l / 2 + 6; a < b.l / 2 - 4; a += 12) k.small.tube(...f.at(a, 0, high + 1.4), 0.5, 1, '#aeb4b4', 8);
  },
  market(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(1, b.h), wall: b.c, ground: 'shutter' });
    roofed(k, f, b, top);
    const n = Math.max(1, Math.round(b.l / 4));
    const cloth = ['#c4502f', '#2f6f8f', '#3f7a4a', '#d8a21e', '#7a3f78'];
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const a = -b.l / 2 + (b.l * (i + 0.5)) / n;
        const o = s * (b.w / 2 + 0.06);
        plate(k.sign, f.at(a, o), facing(f, s), (b.l / n) * 0.92, 2.6, uv(STALLS[(i + (s > 0 ? 0 : 2)) % 4]));
        k.sheet.quad(
          f.at(a - b.l / n / 2, o, 2.9),
          f.at(a + b.l / n / 2, o, 2.9),
          f.at(a + b.l / n / 2, o + s * 1.5, 2.35),
          f.at(a - b.l / n / 2, o + s * 1.5, 2.35),
          cloth[(i * 3 + (s > 0 ? 1 : 0)) % 5],
        );
      }
  },
  mall(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(3, b.h), high: 4, bay: 5, wall: b.c, ground: 'shutter', upper: 'glass', band: '#d9d6cc' });
    roofed(k, f, b, top);
    for (const s of [-1, 1])
      plate(
        k.sign,
        f.at(s * b.l * 0.28, b.f * (b.w / 2 + 0.2), top - 4.4),
        facing(f, b.f),
        Math.min(9, b.l * 0.3),
        Math.min(4.4, b.l * 0.15),
        uv(ADVERTS[(Math.floor(chance(b.x) * 8) + s + 8) % 8]),
      );
  },
  flats(k, f, b) {
    const storeys = Math.max(3, b.h);
    const top = walls(k, f, { l: b.l, w: b.w, storeys, high: 3.1, bay: 3.3, wall: b.c, ground: 'shutter' });
    for (const s of [-1, 1])
      for (let i = 1; i < storeys; i++)
        for (let a = -b.l / 2 + 3; a < b.l / 2 - 1.5; a += 6.6) k.small.box(...f.at(a, s * (b.w / 2 + 0.5), i * 3.1), 2.6, 1, 0.95, f.yaw, shade(b.c, 0.86));
    flat(k, f, b.l, b.w, top, b.r, b.c);
  },
  /** the office blocks beside Vashi and Belapur: glass between white fins, the top cut off at a slant */
  office(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(4, b.h), high: 3.6, bay: 4, wall: b.c, ground: 'shutter', upper: 'glass', band: '#ece9e0' });
    for (const s of [-1, 1]) k.frame.box(...f.at((s * b.l) / 2, 0), 1, b.w + 1.2, top + 1.5, f.yaw, '#ece9e0');
    const at = (a, o, z) => f.at((a * b.l) / 2, (o * b.w) / 2, top + z);
    k.sheet.quad(at(-1, 1, 0.2), at(1, 1, 5.5), at(1, -1, 5.5), at(-1, -1, 0.2), '#d9dedd');
    k.frame.quad(at(1, -1, 0), at(1, 1, 0), at(1, 1, 5.5), at(1, -1, 5.5), '#ece9e0');
    for (const o of [-1, 1]) k.frame.quad(at(-1, o, 0), at(1, o, 0), at(1, o, 5.5), at(-1, o, 0.2), '#ddd9ce');
  },
  /** the head of a stair that goes down to a passage below the tracks */
  subway(k, f, b) {
    const [l, w] = [b.l, Math.min(b.w, 3.4)];
    for (const s of [-1, 1]) {
      k.frame.box(...f.at(0, (s * w) / 2), l, 0.22, 1.05, f.yaw, '#cfc8b8');
      k.small.bar(f.at(-l / 2, (s * w) / 2, 1.2), f.at(l / 2, (s * w) / 2, 1.2), 0.07, '#a9b0b4');
    }
    k.frame.box(...f.at(l / 2, 0), 0.22, w, 1.05, f.yaw, '#cfc8b8');
    const n = Math.max(4, Math.round(l / 0.6));
    for (let i = 0; i < n; i++) k.frame.box(...f.at(-l / 2 + (l * (i + 0.5)) / n, 0), l / n, w - 0.2, 0.015, f.yaw, shade('#8d867a', 1 - (0.92 * i) / n));
    for (const o of [-1, 1]) k.small.box(...f.at(-l / 2, (o * w) / 2), 0.16, 0.16, 2.9, f.yaw, '#7d8a90');
    k.small.box(...f.at(-l / 2, 0, 2.4), 0.12, w, 0.6, f.yaw, '#1f3f7a');
  },
  hospital(k, f, b) {
    KINDS.flats(k, f, { ...b, c: '#e9ebe6' });
    const at = (z, l, h) => k.frame.box(...f.at(0, b.f * (b.w / 2 + 0.2), z), l, 0.3, h, f.yaw, '#c8261c');
    at(5.4, 2.4, 0.8);
    at(4.6, 0.8, 2.4);
  },
  school(k, f, b) {
    const top = walls(k, f, { l: b.l, w: b.w, storeys: Math.max(2, b.h), wall: b.c, ground: 'grille', upper: 'grille', band: '#a8553c' });
    roofed(k, f, b, top);
    k.frame.bar(f.at(b.l * 0.3, b.f * (b.w / 2 + 3)), f.at(b.l * 0.3, b.f * (b.w / 2 + 3), 8), 0.1, '#d8d8d4');
  },
};
/** one building of public/data/station_looks.json */
export function* building(k, b, style, info) {
  const f = frame(b.x, b.y, b.i === undefined ? b.z : info.ground(b.x, b.y), b.a);
  k.light(0.35);
  if (b.p) {
    // a hall on stilts over the tracks
    for (let i = 0; i < b.p.length; i += 2)
      k.frame.box(b.p[i], b.p[i + 1], info.ground(b.p[i], b.p[i + 1]), 0.6, 0.6, f.z - info.ground(b.p[i], b.p[i + 1]), b.a, '#b9b2a3', '');
    k.frame.box(...f.at(0, 0, 0.35), b.l + 1, b.w + 1, 0.65, b.a, '#a49d8f');
    f.z += 1;
    f.at = frame(b.x, b.y, f.z, b.a).at;
  }
  if (b.i === undefined && !b.p) k.frame.box(...f.at(0, 0, -1.5), b.l + 0.5, b.w + 0.5, 1.7, b.a, '#8d867a');
  if (landmark(k, f, b, style)) return;
  (KINDS[b.k] || KINDS.cabin)(k, f, b, style, info);
  yield;
}
