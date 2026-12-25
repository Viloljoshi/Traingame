// The lit screens of the desk: the train management screen, the plain speed screen of the older trains, the door cameras and the radio.
import * as THREE from 'three';
import { BARLOW, DEV, SANS } from './art.js';

const [W, H] = [1024, 1024];
/** size in pixels of each kind */
const SIZE = { main: [640, 480], mono: [640, 480], speed: [700, 415], cctv: [370, 290], radio: [300, 97], aws: [300, 97] };
/** where each kind is drawn on the shared canvas */
const SPOT = { main: [0, 0], mono: [0, 0], speed: [0, 490], radio: [650, 0], cctv: [650, 110], aws: [720, 420] };
const two = (n) => String(n).padStart(2, '0');
const clock = (s) => `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(Math.floor(s) % 60)}`;
const text = (g, t, x, y, px, col, o = {}) => {
  g.fillStyle = col;
  g.font = `${o.w ?? 600} ${px}px ${o.font || SANS}`;
  g.textAlign = o.a || 'left';
  g.textBaseline = 'middle';
  g.fillText(t, x, y, o.room);
};
const slab = (g, x, y, w, h, col) => {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
};

/** the management screen: cyan heading, a row for the train, readings, amber foot */
function main(g, w, h, s) {
  slab(g, 0, 0, w, h, '#0b1220');
  slab(g, 0, 0, w, 44, '#27b4c6');
  text(g, 'OVERVIEW', 14, 23, 25, '#06202a', { w: 700 });
  text(g, s.clock, w - 14, 23, 27, '#06202a', { a: 'right', w: 700 });
  text(g, s.id, w / 2, 23, 25, '#06202a', { a: 'center', w: 700 });
  const n = s.cars;
  const cw = (w - 28) / n;
  for (let i = 0; i < n; i++) {
    const x = 14 + i * cw;
    slab(g, x + 2, 58, cw - 4, 34, s.open ? '#d8a21c' : '#2f8f56');
    text(g, String(i + 1), x + cw / 2, 76, 18, '#071018', { a: 'center', w: 700 });
    if (i % 3 === 1) slab(g, x + cw / 2 - 5, 48, 10, 8, '#e6e6e6');
  }
  const cell = (i, name, value, unit, col = '#f2f5f7') => {
    const x = 14 + (i % 3) * ((w - 28) / 3);
    const y = 108 + Math.floor(i / 3) * 86;
    g.strokeStyle = '#31506b';
    g.lineWidth = 2;
    g.strokeRect(x + 3, y, (w - 28) / 3 - 6, 78);
    text(g, name, x + 13, y + 17, 17, '#8fb6cf');
    text(g, value, x + (w - 28) / 3 - 66, y + 50, 36, col, { a: 'right', w: 700 });
    text(g, unit, x + (w - 28) / 3 - 60, y + 54, 17, '#8fb6cf');
  };
  cell(0, 'SPEED', String(s.kmh), 'km/h');
  cell(1, 'OHE', s.kv, 'kV', '#7fe0a4');
  cell(2, 'TE / BE', String(s.effort), 'kN', s.effort < 0 ? '#f0b13a' : '#7fe0a4');
  cell(3, 'BRAKE PIPE', s.bp, 'kg/cm²');
  cell(4, 'BRAKE CYL', s.bc, 'kg/cm²', s.bc > 0.2 ? '#f0b13a' : '#f2f5f7');
  cell(5, 'NOTCH', s.notch, '', '#ffd257');
  slab(g, 14, 286, w - 28, 96, '#13233a');
  text(g, 'NEXT STATION', 28, 306, 17, '#8fb6cf');
  text(g, s.next, 28, 348, 42, '#ffffff', { w: 700, room: w - 250 });
  text(g, s.due, w - 28, 326, 34, '#ffd257', { a: 'right', w: 700 });
  text(g, s.away, w - 28, 362, 24, '#8fb6cf', { a: 'right' });
  slab(g, 0, h - 88, w, 40, s.alarm ? '#c9301f' : s.open ? '#d98a1c' : '#2f8f63');
  text(g, s.alarm || s.status, 14, h - 67, 24, '#14100a', { w: 700 });
  ['MAIN', 'TRACT', 'BRAKE', 'DOORS', 'HVAC', 'FAULT', 'MAINT', 'ACK'].forEach((t, i) => {
    slab(g, 6 + (i * (w - 8)) / 8, h - 42, (w - 8) / 8 - 5, 36, i === 0 ? '#27b4c6' : '#2a3d52');
    text(g, t, 6 + ((i + 0.48) * (w - 8)) / 8, h - 23, 17, i === 0 ? '#06202a' : '#dfe8ee', { a: 'center' });
  });
}
/** a green-on-black screen as fitted in the first three-phase trains */
function mono(g, w, h, s) {
  slab(g, 0, 0, w, h, '#071009');
  const c = '#8df0a0';
  const d = '#4f9a5e';
  text(g, `TRAIN ${s.id}`, 22, 30, 28, c);
  text(g, s.clock, w - 22, 30, 28, c, { a: 'right' });
  slab(g, 16, 52, w - 32, 2, d);
  [
    ['SPEED', `${s.kmh} km/h`],
    ['LINE VOLTAGE', `${s.kv} kV`],
    ['TRACTIVE EFFORT', `${s.effort} kN`],
    ['BRAKE PIPE', `${s.bp} kg/cm2`],
    ['BRAKE CYLINDER', `${s.bc} kg/cm2`],
    ['CONTROLLER', s.notch],
  ].forEach(([a, b], i) => {
    text(g, a, 26, 84 + i * 40, 25, d);
    text(g, b, w - 26, 84 + i * 40, 28, c, { a: 'right' });
  });
  slab(g, 16, 312, w - 32, 2, d);
  text(g, 'NEXT', 26, 340, 23, d);
  text(g, s.next.toUpperCase(), 116, 340, 32, c, { room: 340 });
  text(g, s.due, w - 26, 340, 30, c, { a: 'right' });
  for (let i = 0; i < s.cars; i++) {
    g.strokeStyle = c;
    g.lineWidth = 2;
    g.strokeRect(24 + (i * (w - 48)) / s.cars, 372, (w - 48) / s.cars - 6, 26);
  }
  if (s.alarm) slab(g, 16, 412, w - 32, 44, c);
  text(g, s.alarm || s.status, 26, 435, 26, s.alarm ? '#071009' : c);
}
/** the driver's display of the newest trains: a drawn dial, the limit, distance to the signal ahead */
function speed(g, w, h, s) {
  slab(g, 0, 0, w, h, '#05070c');
  const [cx, cy, r] = [w * 0.33, h * 0.53, h * 0.43];
  const at = (v) => ((-225 + (270 * Math.min(v, 126)) / 120) * Math.PI) / 180;
  g.lineWidth = 15;
  g.strokeStyle = '#2b3240';
  g.beginPath();
  g.arc(cx, cy, r, at(0), at(120));
  g.stroke();
  g.strokeStyle = s.kmh > s.limit + 2 ? '#e8412c' : '#c9ced6';
  g.beginPath();
  g.arc(cx, cy, r, at(0), at(Math.max(0.4, s.kmh)));
  g.stroke();
  g.strokeStyle = '#ffb11f';
  g.beginPath();
  g.arc(cx, cy, r, at(s.limit) - 0.02, at(s.limit) + 0.02);
  g.stroke();
  for (let v = 0; v <= 120; v += 20) text(g, String(v), cx + Math.cos(at(v)) * (r - 32), cy + Math.sin(at(v)) * (r - 32), 23, '#e7ebf0', { a: 'center' });
  text(g, String(s.kmh), cx, cy, 92, '#ffffff', { a: 'center', w: 700, font: BARLOW });
  text(g, 'km/h', cx, cy + 56, 23, '#8fa3b5', { a: 'center' });
  const x = w * 0.65;
  text(g, s.clock, w - 18, 34, 32, '#e7ebf0', { a: 'right', w: 700 });
  text(g, 'LIMIT', x, 92, 20, '#8fa3b5');
  text(g, String(s.limit), w - 18, 92, 36, '#ffb11f', { a: 'right', w: 700 });
  text(g, 'NOTCH', x, 140, 20, '#8fa3b5');
  text(g, s.notch, w - 18, 140, 36, '#ffffff', { a: 'right', w: 700 });
  text(g, 'BP / BC', x, 188, 20, '#8fa3b5');
  text(g, `${s.bp} / ${s.bc}`, w - 18, 188, 30, '#ffffff', { a: 'right', w: 700 });
  slab(g, x - 8, 220, w - x - 4, 2, '#2b3240');
  text(g, s.next, x, 250, 32, '#ffffff', { w: 700, room: w - x - 14 });
  text(g, `${s.due}   ${s.away}`, x, 288, 24, '#8fd0ff');
  slab(g, x - 4, h - 88, w - x - 10, 64, s.open ? '#c9301f' : '#1f8a4c');
  text(g, s.open ? 'DOORS OPEN' : 'DOORS CLOSED', (x + w - 16) / 2, h - 66, 24, '#ffffff', { a: 'center', w: 700 });
  text(g, s.open ? 'दरवाज़े खुले' : 'दरवाज़े बंद', (x + w - 16) / 2, h - 40, 21, '#ffffff', { a: 'center', font: DEV });
}
/** four pictures from the cameras over the doors, coarse and grey-green as such pictures are */
function cctv(g, w, h, s) {
  slab(g, 0, 0, w, h, '#020303');
  for (let i = 0; i < 4; i++) {
    const [x, y] = [6 + (i % 2) * (w / 2 - 2), 6 + Math.floor(i / 2) * (h / 2 - 2)];
    const [cw, ch] = [w / 2 - 10, h / 2 - 10];
    const q = g.createLinearGradient(0, y, 0, y + ch);
    q.addColorStop(0, '#6d7772');
    q.addColorStop(1, '#3a423f');
    g.fillStyle = q;
    g.fillRect(x, y, cw, ch);
    slab(g, x + cw * 0.36, y + ch * 0.12, cw * 0.28, ch * 0.7, s.open ? '#aeb9b2' : '#59625e');
    if (!s.open) slab(g, x + cw * 0.497, y + ch * 0.12, 2, ch * 0.7, '#20302a');
    slab(g, x, y + ch * 0.82, cw, ch * 0.18, '#2b312e');
    for (let k = 0; k < 5; k++) {
      const px = x + ((k * 47 + i * 31) % 100) * 0.01 * cw * 0.9 + 6;
      slab(g, px, y + ch * 0.5, 11, ch * 0.34, ['#2c3a4a', '#5a4038', '#3d4a3a', '#6a675c'][(k + i) % 4]);
      slab(g, px + 1, y + ch * 0.43, 8, 9, '#4a3a30');
    }
    text(g, `CAR ${[1, 4, 8, 12][i]}  ${i % 2 ? 'R' : 'L'}  ${s.clock}`, x + 8, y + 14, 15, '#e9f2ec');
  }
}
function radio(g, w, h, s) {
  slab(g, 0, 0, w, h, '#a9c46c');
  text(g, `CH 04  ${s.clock.slice(0, 5)}`, 12, 28, 30, '#17240a', { w: 700 });
  text(g, `TRN ${s.id}  READY`, 12, 68, 28, '#17240a', { w: 700 });
}
const ASPECT = ['RED', 'YELLOW', 'DBL YELLOW', 'GREEN'];
/** the small amber display of the warning system: the speed it holds the train to, and what the signal ahead shows */
function aws(g, w, h, s) {
  slab(g, 0, 0, w, h, '#120b04');
  text(g, 'AWS', 12, 28, 28, '#c9811d', { w: 700 });
  text(g, `LIMIT ${s.limit}`, w - 12, 28, 30, '#ffb13a', { a: 'right', w: 700 });
  text(g, 'SIG', 12, 70, 24, '#c9811d');
  text(g, s.signal, w - 12, 70, 27, '#ffb13a', { a: 'right', w: 700 });
}
const DRAW = { main, mono, speed, cctv, radio, aws };

/** the canvas all screens of a cab share, redrawn a few times a second and only when a reading has changed */
export class Screens {
  constructor(list) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.kinds = [...new Set(list.map((s) => s.kind))];
    this.wait = 0;
    this.last = '';
  }
  /** part of the canvas a kind of screen is drawn on */
  region(kind) {
    const [x, y] = SPOT[kind];
    const [w, h] = SIZE[kind];
    return { u0: x / W, u1: (x + w) / W, v0: 1 - (y + h) / H, v1: 1 - y / H };
  }
  /** due for a new picture? asked every frame, answers yes at most three times a second */
  due(dt) {
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.wait = 0.33;
    return true;
  }
  draw(s) {
    const key = JSON.stringify(s);
    if (key === this.last) return;
    this.last = key;
    const g = this.canvas.getContext('2d');
    for (const kind of this.kinds) {
      const [x, y] = SPOT[kind];
      const [w, h] = SIZE[kind];
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      DRAW[kind](g, w, h, s);
      g.restore();
    }
    this.tex.needsUpdate = true;
  }
}
/** pull (kN, minus for the electric brake) as the screens give it; the electric brake dies away as the train comes to a stand */
const effortOf = (p, amps) => Math.round((p.power > 0.02 ? amps * 0.9 : -p.brake * 380 * Math.min(1, Math.max(0, p.t.v - 0.6) / 2.4)) / 10) * 10 || 0;
/** what the screens show, from the state of the train */
export function readings(p, net, values) {
  const t = p.t;
  const stop = p.next || t.stops[t.si];
  const n = Math.round(p.lever * 4);
  const far = stop ? Math.max(0, stop.p - t.p) : 0;
  return {
    id: String(t.id),
    cars: t.cars,
    clock: clock(p.sim.t),
    kmh: Math.round(t.v * 3.6),
    kv: (24.6 + 0.4 * Math.sin(t.p * 0.004) - Math.max(0, p.power) * 1.3).toFixed(1),
    effort: effortOf(p, values.amps),
    bp: values.bp.toFixed(1),
    bc: values.bc.toFixed(1),
    notch: p.emergency ? 'EMER' : n > 0 ? `P${n}` : n < 0 ? `B${-n}` : 'COAST',
    next: stop ? net.stations[stop.c].n : 'Terminus',
    due: stop ? clock(stop.a ?? stop.d).slice(0, 5) : '',
    away: far > 950 ? `${(far / 1000).toFixed(1)} km` : `${Math.round(far / 10) * 10} m`,
    open: !!p.doors,
    limit: Math.round(p.limit || 0),
    signal: ASPECT[p.signal?.asp] || 'CLEAR',
    alarm: p.emergency ? 'EMERGENCY BRAKE APPLIED' : p.awsWarn ? 'AWS WARNING: ACKNOWLEDGE' : '',
    status: p.doors ? 'DOORS RELEASED' : t.v < 0.2 ? 'READY TO START' : 'NORMAL RUNNING',
  };
}
