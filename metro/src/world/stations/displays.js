// Live displays of the platforms: destination and minutes of the next trains, and the clock. Redrawn only when a word on them changes.
import * as THREE from 'three';
import { fill, fit, marathi } from './brush.js';
import { PANEL } from './cells.js';

const two = (n) => String(n).padStart(2, '0');
const mins = (m) => (m < 1 ? ['येत आहे', 'Arriving'] : [`${marathi(Math.floor(m))} मि.`, `${Math.floor(m)} min`]);

export class Displays {
  /** @param {object} plan */
  constructor(plan) {
    this.plan = plan;
    this.canvas = document.createElement('canvas');
    this.canvas.width = PANEL.w;
    this.canvas.height = PANEL.h;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.shown = [];
    fill(this.canvas.getContext('2d'), '#06090b', 0, 0, PANEL.w, PANEL.h);
    this.update({});
  }
  /** @param {{clock?: number, boards?: Function}} state */
  update({ clock = 0, boards = null }) {
    const id = this.plan.stop.id;
    [1, -1].forEach((dir, i) => {
      const rows = (boards?.(id, dir) || []).slice(0, 2).map((b) => [b.dest?.mr || '', b.dest?.en || '', ...mins(b.mins)]);
      this.write(i, rows.flat().join('|'), (g) => this.rows(g, rows, i));
    });
    const t = Math.floor(clock / 60) % 1440;
    this.write(2, `${two(Math.floor(t / 60))}:${two(t % 60)}`, (g, text) => {
      fill(g, '#05080a', 0, 384, 256, 128);
      g.fillStyle = '#ff9d2e';
      g.textBaseline = 'middle';
      fit(g, text, 128, 452, 104, 240, 600, 'center');
    });
  }
  write(i, text, draw) {
    if (this.shown[i] === text) return;
    this.shown[i] = text;
    draw(this.canvas.getContext('2d'), text);
    this.map.needsUpdate = true;
  }
  rows(g, rows, i) {
    const y = i * PANEL.row;
    fill(g, '#081018', 0, y, PANEL.w, PANEL.row);
    fill(g, this.plan.colour, 0, y, PANEL.w, 30);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    fit(g, `फलाट ${marathi(i + 1)}   Platform ${i + 1}`, 12, y + 16, 25, 300, 600);
    if (!rows.length) {
      g.fillStyle = '#cfe3ee';
      fit(g, 'मुंबई मेट्रोत आपले स्वागत', 256, y + 86, 44, 480, 700, 'center');
      fit(g, 'Welcome to Mumbai Metro', 256, y + 142, 38, 480, 600, 'center');
    }
    rows.forEach(([mr, en, wait, waitEn], k) => {
      const t = y + 34 + k * 79;
      g.fillStyle = k ? '#b9cdd8' : '#ffffff';
      fit(g, mr, 14, t + 26, 40, 350, 700);
      fit(g, en, 14, t + 61, 28, 350, 600);
      g.fillStyle = k ? '#ffd27a' : '#ffb52e';
      fit(g, wait, PANEL.w - 14, t + 26, 38, 130, 700, 'right');
      fit(g, waitEn, PANEL.w - 14, t + 61, 28, 130, 600, 'right');
      if (!k) fill(g, '#22323d', 0, t + 78, PANEL.w, 2);
    });
  }
  dispose() {
    this.map.dispose();
  }
}
