// The displays of one train: amber destination signs and the screens over the doors, on one small canvas redrawn only when the words change.
import * as THREE from 'three';

const [W, H] = [1024, 272];
const SPLIT = 136;
/** parts of the canvas as texture rectangles [u0, v0, u1, v1] */
export const SIGN = { dest: [0, 1 - SPLIT / H, 1, 1], next: [0, 0, 1, 1 - SPLIT / H] };
const MARATHI = "600 PX 'Mukta', 'Kohinoor Devanagari', 'Devanagari MT', 'Nirmala UI', sans-serif";
const LATIN = "600 PX 'Barlow Condensed', 'Mukta', 'Arial Narrow', sans-serif";

/** writes `text` in the box, as large as fits */
function fit(g, font, text, x, y, w, size, align = 'center') {
  let px = size;
  do {
    g.font = font.replace('PX', `${px}px`);
    px -= 2;
  } while (g.measureText(text).width > w && px > 12);
  g.textAlign = align;
  g.fillText(text, align === 'center' ? x + w / 2 : x, y);
}
const pair = (q) => (typeof q === 'string' ? { mr: '', en: q } : { mr: q?.mr ?? '', en: q?.en ?? '' });

export class Signs {
  /** @param {string} line label of the line @param {string} colour of the line, for the screens */
  constructor(line, colour) {
    Object.assign(this, { line, colour, key: null });
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    this.g = c.getContext('2d');
    this.texture = new THREE.CanvasTexture(c);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.set(null, null);
  }
  /** @param {{mr: string, en: string}} dest @param {string | {mr: string, en: string}} next */
  set(dest, next) {
    const [d, n] = [pair(dest), pair(next)];
    const key = `${d.mr}|${d.en}|${n.mr}|${n.en}`;
    if (key === this.key) return;
    this.key = key;
    this.words = [d, n];
    this.draw();
    // the first time a script is used its font may still be on its way
    const words = `${d.mr}${n.mr}`;
    if (words && document.fonts && !document.fonts.check('600 40px Mukta', words))
      document.fonts.load('600 40px Mukta', words).then(() => this.key === key && this.draw());
  }
  draw() {
    const { g } = this;
    const [d, n] = this.words;
    g.textBaseline = 'middle';
    g.fillStyle = '#060504';
    g.fillRect(0, 0, W, SPLIT);
    g.fillStyle = '#ff9d1e';
    if (d.mr) {
      fit(g, LATIN, this.line, 18, SPLIT / 2 + 4, 92, 108);
      fit(g, MARATHI, d.mr, 128, SPLIT / 2 + 8, 420, 92);
      fit(g, LATIN, d.en, 566, SPLIT / 2 + 4, 440, 96);
    } else fit(g, LATIN, d.en || 'MUMBAI METRO', 30, SPLIT / 2 + 4, W - 60, 96);
    // the lamps of the sign are dots: a fine dark grid over the words
    g.fillStyle = 'rgba(6,5,4,.42)';
    for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1.4, SPLIT);
    for (let y = 0; y < SPLIT; y += 5) g.fillRect(0, y, W, 1.4);
    this.screen(n);
    this.texture.needsUpdate = true;
  }
  screen(n) {
    const { g } = this;
    g.save();
    g.translate(0, SPLIT);
    g.fillStyle = '#f3f6f7';
    g.fillRect(0, 0, W, H - SPLIT);
    g.fillStyle = this.colour;
    g.fillRect(0, 0, 150, H - SPLIT);
    g.fillRect(150, 104, W - 150, 10);
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(210 + i * 93, 109, i === 2 ? 15 : 10, 0, 7);
      g.fillStyle = i < 2 ? '#9aa3a8' : this.colour;
      g.fill();
      g.beginPath();
      g.arc(210 + i * 93, 109, i === 2 ? 8 : 5, 0, 7);
      g.fillStyle = '#fff';
      g.fill();
    }
    g.fillStyle = '#fff';
    fit(g, LATIN, this.line, 10, 70, 130, 110);
    g.fillStyle = '#14191d';
    const words = n.en || n.mr;
    if (n.mr) fit(g, MARATHI, `पुढील स्थानक  ${n.mr}`, 170, 50, 410, 46, 'left');
    fit(g, LATIN, words ? `Next station  ${n.en || n.mr}` : 'Welcome to Mumbai Metro', n.mr ? 600 : 170, 48, n.mr ? 410 : 830, 54, 'left');
    g.restore();
  }
  dispose() {
    this.texture.dispose();
  }
}
