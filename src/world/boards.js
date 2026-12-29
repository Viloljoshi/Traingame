// Destination boards on the cab front: amber dot-matrix behind the windscreens, roller blinds on the oldest rakes.
import * as THREE from 'three';
import { canvasTex } from './mesher.js';
import { STYLE } from './livery.js';
import { surface } from './frontShape.js';
import { ORIGIN } from './rolling/kind.js';

const LATIN = '"Barlow Condensed","Helvetica Neue",Arial,sans-serif';
const DEV = '"Mukta","Kohinoor Devanagari",sans-serif';
const DOT = 5; // pixels of the texture per lamp
const COLS = 144;
const ROWS = 26;
const W = COLS * DOT * 2;
const H = ROWS * DOT;
const KEEP = 90; // boards kept ready
const DRAWN = 24; // boards drawn at once

/** what the boards call the two city terminals */
const SHORT = {
  CSMT: { en: 'Mumbai CSMT', dev: 'मुंबई छशिमट', plate: 'CSMT' },
  CCG: { en: 'Churchgate', dev: 'चर्चगेट', plate: 'CCG' },
};
/** where the board says a train goes: an empty rake shows the next train it runs as */
const goesTo = (trip) => trip?.as?.[0] ?? trip?.to;
/** @returns {{en: string, dev: string, plate: string, code: string, fast: boolean}} the words for one service */
export function boardWords(station, trip) {
  if (trip?.k === 'E' && !trip.as) return { en: 'Not in service', dev: 'सेवेत नाही', plate: 'EMPTY', code: `${trip.c}`, fast: false };
  const code = goesTo(trip);
  const own = SHORT[code] || { en: station.n, dev: station.mr || station.hi || station.n, plate: station.n.toUpperCase() };
  return { ...own, code: `${trip?.c || 12}${trip?.f ? 'F' : 'S'}`, fast: !!trip?.f };
}

/** wheelchair sign, on the lamp grid, for the coaches kept for disabled passengers */
function wheelchair(g, x) {
  g.lineWidth = 1.7;
  g.strokeStyle = '#fff';
  g.beginPath();
  g.arc(x + 6, 17.5, 4.6, 0, 7);
  g.moveTo(x + 4, 4);
  g.lineTo(x + 5, 13);
  g.lineTo(x + 11.5, 13);
  g.lineTo(x + 14, 21);
  g.moveTo(x + 4.5, 8.5);
  g.lineTo(x + 10, 8.5);
  g.stroke();
  g.beginPath();
  g.arc(x + 3.6, 2.8, 1.7, 0, 7);
  g.fill();
}
/** which lamps are lit: draws on a canvas with one pixel per lamp */
function lampGrid(draw) {
  const c = document.createElement('canvas');
  c.width = COLS;
  c.height = ROWS;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.textBaseline = 'alphabetic';
  draw(g);
  return g.getImageData(0, 0, COLS, ROWS).data;
}
const fitText = (g, text, font, px, x, y, room, align = 'left') => {
  let size = px;
  do g.font = `600 ${size}px ${font}`;
  while (g.measureText(text).width > room && --size > 9);
  g.textAlign = align;
  g.fillText(text, x, y);
  return g.measureText(text).width;
};
function paintLamps(g, x0, lit) {
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const on = lit[(j * COLS + i) * 4 + 3] / 255;
      g.fillStyle = on > 0.42 ? `rgb(255,${Math.round(78 + 52 * on)},${Math.round(14 + 26 * on)})` : '#1d1109';
      const r = on > 0.42 ? 2.25 : 1.3;
      g.beginPath();
      g.arc(x0 + (i + 0.5) * DOT, (j + 0.5) * DOT, r, 0, 7);
      g.fill();
    }
}
function matrixBoard(d) {
  return canvasTex(W, H * 2, (g) => {
    g.fillStyle = '#0a0604';
    g.fillRect(0, 0, W, H * 2);
    paintLamps(
      g,
      0,
      lampGrid((q) => {
        const w = fitText(q, d.code, LATIN, 20, 3, 20, 34);
        const from = 3 + w + 7;
        fitText(q, d.dev, DEV, 19, from, 20, COLS - from - 28);
        wheelchair(q, COLS - 25);
        q.font = `600 11px ${DEV}`;
        q.textAlign = 'left';
        q.fillText('१', COLS - 9, 11);
        q.fillText('६', COLS - 9, 23);
      }),
    );
    paintLamps(
      g,
      W / 2,
      lampGrid((q) => fitText(q, d.en, LATIN, 21, COLS / 2, 20, COLS - 8, 'center')),
    );
    // the enamel plate standing in the window
    g.fillStyle = '#eeebe2';
    g.fillRect(0, H, W / 2, H);
    g.fillStyle = '#b9b4a6';
    g.fillRect(0, H, W / 2, 7);
    g.fillStyle = '#b3201d';
    fitText(g, d.plate, '"Helvetica Neue",Arial,sans-serif', 100, W / 4, H * 2 - 28, W / 2 - 50, 'center');
  });
}
function blind(d) {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#26352c';
    g.fillRect(0, 0, w, h);
    g.save();
    g.scale(2, 1);
    g.fillStyle = '#e9e2b4';
    fitText(g, d.dev, DEV, 170, 256, 185, 470, 'center');
    fitText(g, d.en.toUpperCase(), LATIN, 140, 256, 345, 470, 'center');
    g.fillStyle = d.fast ? '#ff9b7a' : '#b9cfa6';
    fitText(g, d.fast ? 'FAST' : 'SLOW', LATIN, 110, 256, 475, 470, 'center');
    g.restore();
  });
}

const ready = new Map();
function materialFor(kind, d) {
  const key = kind + d.en + d.code;
  const have = ready.get(key);
  if (have) return have;
  if (ready.size > KEEP) {
    const [oldest, m] = ready.entries().next().value;
    m.map.dispose();
    m.dispose();
    ready.delete(oldest);
  }
  const made = new THREE.MeshBasicMaterial({ map: kind === 'blind' ? blind(d) : matrixBoard(d) });
  ready.set(key, made);
  return made;
}

/** where the boards sit on each front: [left, right, bottom, top, u0, u1, v0, v1], left and right as the driver of the next train sees them */
const LED = [0.5, 1];
const PLACES = {
  dome: [[-0.3, 0.3, 2.1, 2.7, -0.1, 1.1, -0.06, 1.06]], // plain cloth runs on under the frame
  sie: [
    [-1.4, -0.32, 2.9, 3.095, 0, 0.5, ...LED],
    [0.32, 1.4, 2.9, 3.095, 0.5, 1, ...LED],
    [-0.74, -0.34, 2.17, 2.31, 0, 0.5, 0, 0.5],
  ],
  icf: [
    [-1.31, -0.31, 3.215, 3.4, 0, 0.5, ...LED],
    [0.31, 1.31, 3.215, 3.4, 0.5, 1, ...LED],
  ],
  ac: [
    [-1.12, -0.02, 2.88, 3.08, 0, 0.5, ...LED],
    [0.02, 1.12, 2.88, 3.08, 0.5, 1, ...LED],
  ],
};
function build(kind, length, width, halfW) {
  const X = surface(kind, length / 2, width, halfW);
  const lift = -0.045; // just behind the glass
  const [p, uv, ix] = [[], [], []];
  const N = 5;
  for (const [y0, y1, z0, z1, u0, u1, v0, v1] of PLACES[kind] || PLACES.ac)
    for (let i = 0; i < N; i++) {
      const k = p.length / 3;
      for (const [f, z, v] of [
        [i / N, z0, v0],
        [(i + 1) / N, z0, v0],
        [(i + 1) / N, z1, v1],
        [i / N, z1, v1],
      ]) {
        const y = y0 + (y1 - y0) * f;
        p.push(X(y, z) + lift, z, -y);
        uv.push(u0 + (u1 - u0) * f, v);
      }
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  return g;
}

const AXES = [
  [12, 'x'],
  [13, 'y'],
  [14, 'z'],
];
/** draws the boards of every cab near the camera; call begin, put for each cab, then end */
export class Boards {
  constructor(group, stations) {
    this.group = group;
    this.stations = stations || {};
    this.pool = [];
    this.shapes = new Map();
    this.n = 0;
  }
  begin() {
    this.n = 0;
  }
  put(matrix, rake, length, width, halfW, trip) {
    if (this.n >= DRAWN) return;
    const kind = STYLE[rake].face;
    if (!this.shapes.has(rake)) this.shapes.set(rake, build(kind, length, width, halfW));
    const words = boardWords(this.stations[goesTo(trip)] || { n: 'Thane', mr: 'ठाणे' }, trip);
    const mesh = this.pool[this.n] || this.spare();
    this.n++;
    mesh.visible = true;
    mesh.geometry = this.shapes.get(rake);
    mesh.material = materialFor(kind === 'dome' ? 'blind' : 'led', words);
    mesh.matrix.copy(matrix);
    for (const [k, axis] of AXES) mesh.matrix.elements[k] -= ORIGIN[axis];
    mesh.matrixWorldNeedsUpdate = true;
  }
  spare() {
    const mesh = new THREE.Mesh();
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.userData.shared = true;
    this.group.add(mesh);
    this.pool.push(mesh);
    return mesh;
  }
  end() {
    for (let i = this.n; i < this.pool.length; i++) this.pool[i].visible = false;
  }
}
