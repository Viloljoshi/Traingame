// The set of parts a cab is put together with: solid shapes, printed things, and lists of what moves or lights up.
import { Build, FINISH as F, frame, stuff } from './build.js';
import { Sheet } from './sheet.js';

/** lamps by name: their number goes with the surfaces they light, their brightness is set every frame */
export const LAMP = Object.fromEntries(
  ['none', 'tube', 'openL', 'openR', 'shutL', 'shutR', 'ato', 'head', 'horn', 'fault', 'strip', 'aux', 'ready', 'lens', 'wiper'].map((k, i) => [k, i]),
);
export const LAMPS = 16;
/** printed things float this far above what they are printed on */
export const LIFT = 0.0009;

/** everything one cab is put together from */
export class Kit {
  constructor(look) {
    this.look = look;
    this.body = new Build();
    this.print = new Build();
    this.sheet = new Sheet();
    this.parts = [];
    this.screens = [];
    this.slabs = []; // the desk top, cut into boxes
    this.boxes = []; // what stands in the way of the light: [x0, y0, z0, x1, y1, z1]
    this.mat = materials(look.tone);
  }
  /** runs fn(kit) with solid shapes and print placed in frame f (car space) */
  at(f, fn) {
    this.body.in(f, () => this.print.in(f, () => fn(this)));
    return this;
  }
  /** a part that turns about the line through `o` along `axis`; its shapes are given in car space as they stand at rest */
  part(name, o, axis, fn) {
    const build = new Build();
    fn(build);
    this.parts.push({ name, o, axis, build });
  }
  /** a screen of w by h metres in frame f */
  screen(kind, f, w, h) {
    const build = new Build();
    build.in(f, (b) => b.picture(0, 0, 0, w, h, stuff('#050607', 0.16), { u0: 0, u1: 1, v0: 0, v1: 1 }));
    this.screens.push({ kind, build, w, h });
  }
  /** a line or two of small lettering centred on (x, y) of the present frame */
  text(words, x, y, high, ink = '#e8ebea', o = {}) {
    const t = this.sheet.text(words, high, ink, o);
    this.print.picture(x, y, (o.z ?? 0) + LIFT, t.w, t.h, stuff('#ffffff', 0.55, 0, 0, o.lamp ?? 0), t.r);
  }
}
/** surfaces used all over a cab */
function materials(t) {
  return {
    desk: stuff(t.desk, 0.5, 0, F.grp),
    top: stuff(t.top, 0.62, 0, F.paint),
    face: stuff(t.face, 0.5, 0, F.paint),
    pad: stuff(t.pad, 0.6, 0, F.leather),
    shroud: stuff(t.shroud, 0.92, 0, F.paint),
    accent: stuff(t.accent, 0.42, 0, F.grp),
    glow: stuff(t.accent, 0.4, 0, F.plain, LAMP.strip),
    wall: stuff(t.wall, 0.55, 0, F.grp),
    low: stuff(t.low, 0.6, 0, F.paint),
    pillar: stuff(t.pillar, 0.62, 0, F.paint),
    ceiling: stuff(t.ceiling, 0.6, 0, F.grp),
    floor: stuff(t.floor, 0.78, 0, F.floor),
    seat: stuff(t.seat, 0.85, 0, F.cloth),
    rubber: stuff('#141516', 0.8, 0, F.rubber),
    black: stuff('#15171a', 0.45, 0, F.paint),
    gloss: stuff('#07090b', 0.1),
    steel: stuff('#c3c7c9', 0.28, 1, F.brushed),
    dull: stuff('#7e8386', 0.5, 0.8, F.brushed),
    seam: stuff('#2a2c2e', 0.9),
    red: stuff('#c4161c', 0.35),
    yellow: stuff('#e9b90f', 0.45),
    white: stuff('#e9ebe8', 0.5),
    tube: stuff('#fff6e6', 0.4, 0, F.plain, LAMP.tube),
  };
}
/** a frame in car space standing at o: u to the driver's right, v up, facing back at the driver; `back` leans the top away, `turn` swings it to face left */
export function facing(o, back = 0, turn = 0) {
  const [cb, sb, ct, st] = [Math.cos(back), Math.sin(back), Math.cos(turn), Math.sin(turn)];
  return frame(o, [-st, 0, ct], [ct * sb, cb, st * sb]);
}
/** a frame lying flat at o, seen from above: u to the driver's right, v ahead */
export const flat = (o) => frame(o, [0, 0, 1], [1, 0, 0]);
/** the same seen from below: u to the driver's left, v ahead */
export const under = (o) => frame(o, [0, 0, -1], [1, 0, 0]);
