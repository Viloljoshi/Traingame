// The skyline: every real tower for kilometres round, and the landmarks beside the line. Far ones are plain bodies, near ones have all their parts.
import * as THREE from 'three';
import { facade } from '../../kit/facade.js';
import { dispose, canvasTex } from '../../kit/mesher.js';
import { Shell, middle, sidesOf, rgb } from '../../kit/shell.js';
import * as towers from './towers.js';
import * as marks from './marks.js';

const DRAW = { ...towers, ...marks };
const CELL = 700; // metres of a square whose towers are drawn at once
const SEE = { high: 6500, low: 3200 };
const NEAR = { high: 950, low: 420 }; // metres within which towers have all their parts
const KEEP = 260; // further than that before the parts go again
const LAMP = 90; // metres from which a building carries red lamps
const LETTERS = 64; // height of a line of the sheet of names
const SHADE = 420;

/** @param {{styles: string[], colours: string[], signs: string[], rows: number[][]}} d the file made by tools/build_city.mjs */
export function read(d) {
  return d.rows.map(([style, h, z, seed, c, g, sign, face, ...flat]) => {
    const P = [];
    for (let i = 0; i < flat.length; i += 2) P.push([flat[i] / 10 + (P.at(-1)?.[0] ?? 0), flat[i + 1] / 10 + (P.at(-1)?.[1] ?? 0)]);
    const [x, y] = middle(P);
    const front = sidesOf(P)[face];
    return { style: d.styles[style], h: h / 10, z: z / 10, n: seed, r: seed / 255, c: d.colours[c], g: d.colours[g], sign: d.signs[sign], front, P, x, y };
  });
}
/** one mesh of all these buildings. @param {boolean} fine with all their parts */
export function draw(list, x, y, fine) {
  const m = new Shell(x, y);
  for (const b of list) {
    m.tone = rgb(b.g);
    DRAW[b.style](m, b, fine);
  }
  return m;
}
/** the names of malls, hospitals, hotels and colleges, lit at night */
function names(list) {
  const own = list.filter((b) => b.sign && b.front.L > 5);
  if (!own.length) return null;
  const tex = canvasTex(1024, Math.max(64, own.length * LETTERS), (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    own.forEach((b, i) => {
      g.fillStyle = b.style === 'mall' ? b.g : b.n % 3 ? '#f1efe6' : '#1f3f6e';
      g.fillRect(0, i * LETTERS, 1024, LETTERS);
      g.fillStyle = b.style === 'mall' || !(b.n % 3) ? '#ffffff' : ['#9c2a22', '#1f4a86', '#22613f'][(b.n % 7) % 3];
      g.font = '700 46px "Barlow Condensed","Arial Narrow",sans-serif';
      g.fillText(b.sign, 512, i * LETTERS + 34, 990);
    });
  });
  const mat = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0 });
  const m = new Shell(own[0].x, own[0].y);
  own.forEach((b, i) => {
    const s = b.front;
    const wide = Math.min(s.L * 0.8, 6 + b.sign.length * 0.95);
    const high = Math.min(b.h * 0.24, wide / Math.min(12, Math.max(4, b.sign.length * 0.62)));
    const z = b.z + (b.style === 'mall' ? b.h * 0.66 : b.h - high * 0.4);
    const at = (a, e) => [s.p[0] + s.tx * (s.L / 2 + a) + s.nx * 0.75, s.p[1] + s.ty * (s.L / 2 + a) + s.ny * 0.75, e];
    const share = Math.min(1, (b.sign.length * 25 + 60) / 1024);
    const [u0, u1, v0, v1] = [0.5 - share / 2, 0.5 + share / 2, 1 - (i + 1) / own.length, 1 - i / own.length];
    m.quad(at(-wide / 2, z), at(wide / 2, z), at(wide / 2, z + high), at(-wide / 2, z + high), '#ffffff', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); // prettier-ignore
  });
  const mesh = m.mesh(mat, { receive: false });
  mesh.userData.ownMat = true;
  return mesh;
}
export class Skyline {
  /** @param {THREE.Scene} scene, @param {{quality?: string}} o */
  constructor(scene, { quality = 'high' } = {}) {
    this.see = SEE[quality] || SEE.high;
    this.fine = NEAR[quality] || NEAR.high;
    this.group = new THREE.Group();
    this.cells = [];
    scene.add(this.group);
  }
  /** @param {object} data the parsed skyline.json */
  fill(data) {
    const by = new Map();
    for (const b of read(data)) {
      const k = `${Math.floor(b.x / CELL)}_${Math.floor(b.y / CELL)}`;
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(b);
    }
    for (const list of by.values()) {
      const [x, y] = [0, 1].map((a) => list.reduce((s, b) => s + (a ? b.y : b.x), 0) / list.length);
      this.cells.push({ list, x: Math.round(x), y: Math.round(y), far: null, near: null });
    }
    this.lamps(this.cells.flatMap((c) => c.list).filter((b) => b.h > LAMP));
  }
  /** does a tower stand within r metres? */
  at(x, y, r) {
    for (const c of this.cells) if (Math.abs(c.x - x) < CELL + r && Math.abs(c.y - y) < CELL + r && c.list.some((b) => Math.hypot(b.x - x, b.y - y) < r)) return true;
    return false;
  }
  /** outlines of all that stands in a square with this corner */
  outlines(x, y, size) {
    return this.cells.flatMap((c) => c.list).filter((b) => b.x >= x && b.x < x + size && b.y >= y && b.y < y + size).map((b) => b.P); // prettier-ignore
  }
  /** red lamps on high roofs */
  lamps(list) {
    const at = list.flatMap((b) => [b.x, b.z + b.h + (b.style === 'spire' ? 2 : 6.5), -b.y]);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    this.red = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ff2412', size: 3.4, sizeAttenuation: false, transparent: true, depthWrite: false, opacity: 0 }));
    this.red.frustumCulled = false;
    this.group.add(this.red);
  }
  /** @param {number} x, @param {number} y where the camera is, @param {number} night 0..1, @param {number} [n] squares to build now */
  update(x, y, night, n = 1) {
    let left = n;
    this.red.material.opacity = Math.min(1, night * 1.2);
    this.red.visible = night > 0.05;
    const order = this.cells.map((c) => ({ c, d: Math.hypot(c.x - x, c.y - y) })).sort((a, b) => a.d - b.d);
    this.waiting = 0;
    for (const { c, d } of order) {
      if (d < this.fine && !c.near) {
        this.waiting++;
        if (left-- > 0) this.near(c);
      }
      if (c.near && d > this.fine + KEEP) this.drop(c, 'near');
      if (d < this.see && !c.far) {
        this.waiting++;
        if (left-- > 0) this.far(c);
      }
      if (c.far) c.far.visible = !c.near && d < this.see + 400;
      if (c.near) {
        c.near.children[0].castShadow = d < SHADE + CELL / 2;
        if (c.near.children[1]) c.near.children[1].material.emissiveIntensity = night * 0.9;
      }
    }
  }
  get ready() {
    return this.waiting === 0;
  }
  near(c) {
    c.near = new THREE.Group();
    c.near.add(draw(c.list, c.x, c.y, true).built(facade, true));
    const s = names(c.list);
    if (s) c.near.add(s);
    this.group.add(c.near);
  }
  far(c) {
    c.far = draw(c.list, c.x, c.y, false).built(facade, false);
    this.group.add(c.far);
  }
  drop(c, k) {
    this.group.remove(c[k]);
    dispose(c[k]);
    c[k] = null;
  }
  show(on) {
    this.group.visible = on;
  }
  dispose() {
    for (const c of this.cells) for (const k of ['near', 'far']) if (c[k]) this.drop(c, k);
    this.red?.geometry.dispose();
    this.red?.material.dispose();
    this.group.removeFromParent();
  }
}
