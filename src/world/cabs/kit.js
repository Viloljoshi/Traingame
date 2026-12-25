// The set of parts a cab is put together with: solid shapes, printed pictures, and lists of everything that moves or lights up.
import { Build, facing, nested, placed, stuff, FINISH as F } from './build.js';
import { Sheet, dirt, lettering } from './art.js';

/** lamps by name: their number is stored with the surfaces they light, their brightness is set every frame by cab.js */
export const LAMP = Object.fromEntries(
  [
    'none',
    'dial',
    'awsYellow',
    'awsRed',
    'awsBlue',
    'doors',
    'braking',
    'emergency',
    'panto',
    'breaker',
    'head',
    'wiper',
    'bell',
    'tube',
    'power',
    'motoring',
    'slip',
    'speed',
    'spot',
    'awsService',
    'awsEmergency',
  ].map((k, i) => [k, i]),
);
/** room for this many lamps in the shader */
export const LAMPS = 24;
const LIFT = 0.0007; // printed things float this far above what they are printed on

/** everything one cab is put together from: solid shapes, print, glass covers, moving parts, needles, screens */
export class Kit {
  constructor() {
    this.body = new Build();
    this.print = new Build();
    this.covers = new Build();
    this.shine = [];
    this.sheet = new Sheet();
    this.needles = [];
    this.knobs = [];
    this.screens = [];
    this.parts = {};
    this.shade = []; // boxes that keep light off what is behind them: [x0, x1, y0, y1, z0, z1]
    this.f = this.body.f;
  }
  /** runs fn(kit) with everything placed in frame f */
  in(f, fn) {
    const was = this.f;
    this.f = nested(was, f);
    this.body.f = this.print.f = this.covers.f = this.f;
    fn(this);
    this.f = this.body.f = this.print.f = this.covers.f = was;
    return this;
  }
  at(o, back, turn, fn) {
    return this.in(facing(o, back, turn), fn);
  }
  /** a part that turns about a line through o; its shapes are given in car space as they stand at rest */
  part(name, o, axis, fn) {
    const b = new Build();
    b.f = this.f;
    fn(b);
    const list = (this.parts[name] ||= { build: new Build(), o: placed(this.f, o), axis: placed({ ...this.f, o: [0, 0, 0] }, axis) });
    list.build.join(b);
  }
  picture(u0, u1, v0, v1, z, r, s = PRINT) {
    this.print.picture(u0, u1, v0, v1, z + LIFT, s, r);
  }
  /** small print centred on u, v */
  text(u, v, z, words, high, ink, o) {
    const t = lettering(this.sheet, words, high, ink, o);
    const k = o?.scale ?? 1;
    this.picture(u - (t.w * k) / 2, u + (t.w * k) / 2, v - (t.h * k) / 2, v + (t.h * k) / 2, z, t.r, o?.lamp ? stuff('#ffffff', 0.6, 0, 0, o.lamp) : PRINT);
  }
  /** use and age, drawn thinly over a surface */
  soil(kind, u0, u1, v0, v1, z = 0) {
    this.picture(u0, u1, v0, v1, z + 0.0002, dirt(this.sheet, kind), SOIL);
  }
  /** a dial's printed face, lit from inside at night */
  dialFace(u, v, z, r, region, lamp) {
    const n = 32;
    const s = stuff('#ffffff', 0.5, 0, 0, LAMP[lamp]);
    const at = (a, q) => [u + Math.cos(a) * r * q, v + Math.sin(a) * r * q, z];
    const uv = (a, q) => [region.u0 + (region.u1 - region.u0) * (0.5 + Math.cos(a) * 0.5 * q), region.v0 + (region.v1 - region.v0) * (0.5 + Math.sin(a) * 0.5 * q)];
    const mid = this.print.vert([u, v, z], [0, 0, 1], s, uv(0, 0));
    const ring = Array.from({ length: n }, (_, i) => this.print.vert(at((i / n) * 2 * Math.PI, 0.995), [0, 0, 1], s, uv((i / n) * 2 * Math.PI, 0.995)));
    ring.forEach((a, i) => this.print.tri(mid, a, ring[(i + 1) % n]));
  }
  /** a hand on a dial: `what` names the reading it follows */
  needle(o) {
    this.needles.push({ ...o, o: placed(this.f, [o.u, o.v, o.z]), x: this.f.u, y: this.f.v, n: this.f.n });
  }
  /** the glass over a dial */
  cover(u, v, z, r) {
    this.covers.turn(
      u,
      v,
      [
        [r, z],
        [r * 0.6, z + r * 0.035],
        [0, z + r * 0.05],
      ],
      M.white,
      { n: 28 },
    );
    this.shine.push({ o: placed(this.f, [u, v, z]), r });
  }
  screen(u, v, z, w, h, kind) {
    this.screens.push({ kind, w, h, c: placed(this.f, [u, v, z]), x: this.f.u, y: this.f.v, n: this.f.n });
  }
  shadeBox(x0, x1, y0, y1, z0, z1) {
    this.shade.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1), z0, z1]);
  }
}
const PRINT = stuff('#ffffff', 0.62);
const SOIL = stuff('#ffffff', 0.85);

/** metals and plastics every cab has */
export const M = {
  chrome: stuff('#d3d5d6', 0.16, 0.95),
  steel: stuff('#a4a7a8', 0.34, 0.85, F.brushed),
  dullSteel: stuff('#85888a', 0.5, 0.7, F.brushed),
  dark: stuff('#2a2c2e', 0.55, 0.5),
  brass: stuff('#b4966a', 0.27, 1, F.brushed),
  black: stuff('#141516', 0.42),
  rubber: stuff('#17181a', 0.82, 0, F.rubber),
  crinkle: stuff('#1b1c1e', 0.62, 0, F.crinkle),
  white: stuff('#dcdcd6', 0.45),
  red: stuff('#b01c17', 0.36),
  yellow: stuff('#e3b312', 0.4),
  glassBlack: stuff('#060708', 0.12),
  hole: stuff('#050505', 0.95),
};
