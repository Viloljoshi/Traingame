// The working timetable card: the next ten stops of the own train with their times, the present one marked.
import * as THREE from 'three';
import { BARLOW, wear } from './art.js';

const [W, H] = [384, 512];
const SHOWN = 10;
const hm = (s) => {
  const m = Math.floor(s / 60) % 1440;
  return `${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** the picture of the timetable card */
export class Card {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
  }
  /** writes the card again when the train has moved on to another stop */
  write(p, net) {
    const t = p.t;
    const key = `${t.id} ${t.si} ${t.state}`;
    if (this.key === key) return;
    this.key = key;
    const g = this.canvas.getContext('2d');
    g.fillStyle = '#efe9d6';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#7a1f24';
    g.fillRect(0, 0, W, 58);
    g.fillStyle = '#fff';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = `700 34px ${BARLOW}`;
    g.fillText(`${t.id}  ${t.trip.f ? 'FAST' : 'SLOW'}  ${t.cars} CAR`, 16, 41);
    const a = Math.max(0, Math.min(t.stops.length - SHOWN, t.si - 2));
    t.stops.slice(a, a + SHOWN).forEach((s, i) => this.row(g, s, 98 + i * 44, a + i - t.si, net));
    wear(g, W, H, 77, 0.7);
    this.tex.needsUpdate = true;
  }
  /** one stop; ahead is 0 for the present one, negative for those behind */
  row(g, s, y, ahead, net) {
    if (ahead === 0) {
      g.fillStyle = '#f2c114';
      g.fillRect(6, y - 33, 372, 43);
    }
    g.strokeStyle = 'rgba(60,40,30,.25)';
    g.lineWidth = 1;
    g.strokeRect(6, y - 33, 372, 44);
    g.fillStyle = ahead < 0 ? '#9d9684' : '#1b1712';
    g.font = `${ahead === 0 ? 700 : 500} 33px ${BARLOW}`;
    g.fillText(net.stations[s.c].n, 16, y, 262);
    g.fillText(hm(s.d), 296, y);
  }
}
