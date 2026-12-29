// Painted boards with figures: one small picture of all the letters serves every board, so a hundred of them cost no more than one.
import * as THREE from 'three';
import { canvasTex, Mesher } from '../mesher.js';

const LETTERS = '0123456789/LWसीफा TPGKMNDC';
const CELLS = [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(LETTERS)].map((x) => x.segment);
const COLS = 8;
const ROWS = Math.ceil(CELLS.length / COLS);
const CELL = 64;
let paint = null;
/** the material all boards share */
export function lettering() {
  if (paint) return paint;
  const map = canvasTex(COLS * CELL, ROWS * CELL, (g) => {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${CELL * 0.92}px "Barlow Condensed", "Mukta", sans-serif`;
    CELLS.forEach((c, i) => g.fillText(c, ((i % COLS) + 0.5) * CELL, (Math.floor(i / COLS) + 0.54) * CELL));
  });
  paint = new THREE.MeshLambertMaterial({ map, vertexColors: true, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
  return paint;
}
/** @param {string} text @returns {number[]} the pictures of its letters, leaving out what cannot be painted */
export const lettersOf = (text) => [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(text)].map((x) => CELLS.indexOf(x.segment)).filter((i) => i >= 0);

/** width of a letter against its height: Devanagari is about twice as wide as the narrow figures */
const breadth = (k) => (/[\u0900-\u097f]/.test(CELLS[k]) ? 0.8 : 0.5);

/** boards of one stretch of line, gathered into a single mesh */
export class Plates {
  constructor(ox, oy) {
    this.m = new Mesher(ox, oy);
  }
  /**
   * Letters on a board that faces a train coming along (tx, ty).
   * @param {{x: number, y: number, z: number, tx: number, ty: number}} p middle of the board @param {string} text @param {number} high metres of a letter @param {string} hex
   */
  write(p, text, high, hex) {
    const list = lettersOf(text);
    let from = -list.reduce((a, k) => a + breadth(k), 0) / 2;
    list.forEach((k) => {
      const b = breadth(k);
      const wide = high * b;
      const o = (from + b / 2) * high;
      from += b;
      const [x, y] = [p.x + p.ty * o - p.tx * 0.03, p.y - p.tx * o - p.ty * 0.03];
      const corner = (e, f) => [x + p.ty * e * wide, y - p.tx * e * wide, p.z + f * high];
      const [u, v] = [(k % COLS) / COLS, 1 - Math.floor(k / COLS) / ROWS];
      const [u0, u1, v0] = [u + (0.5 - b / 2) / COLS, u + (0.5 + b / 2) / COLS, v - 1 / ROWS];
      this.m.quad(corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5), hex, [[u0, v0], [u1, v0], [u1, v], [u0, v]]); // prettier-ignore
    });
  }
  /** adds what has been written to a group */
  into(group) {
    if (!this.m.empty) group.add(this.m.mesh(lettering()));
  }
}
