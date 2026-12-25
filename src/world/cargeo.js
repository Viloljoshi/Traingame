// Puts whole vehicles together: coaches of every rake, and the locomotives of the long-distance trains.
// Car space: x forward, y left, z up from the rail top, origin in the middle of the car. The parts are in rolling/.
import { buildFace, cutFor } from './faces.js';
import { STYLE, dress } from './livery.js';
import { bogie, underframe } from './rolling/bogies.js';
import { endPanel } from './rolling/ends.js';
import { layoutFor as layout } from './rolling/layout.js';
import { locomotive } from './rolling/locos.js';
import { Marks } from './rolling/marks.js';
import { roof } from './rolling/roofs.js';
import { saloon } from './rolling/saloon.js';
import { Shape } from './rolling/shape.js';
import { sideMarks, sides } from './rolling/sides.js';

export { halfW } from './rolling/skin.js';
export const layoutFor = layout;

const GAP = 0.24; // daylight between two bodies
const ROUND = [0.5, 0.6, 1]; // share of the segments of round things at each level of detail
/** distance of a bogie's middle from the middle of the car */
export const bogieAt = (L) => L / 2 - 3.1;

/**
 * One coach at one level of detail: 2 beside the camera, 1 up to some 200 m, 0 beyond.
 * @param {object} r rake, @param {string} id its key, @param {'cab'|'motor'|'trailer'|'first'|'ladies'} part
 * @param {{fine?: number, sys?: string}} o
 * @returns {{body: object, glass: object|null, marks: object|null, layout: object[], H: number, triangles: number}} geometries, where doors and windows are, body length
 */
export function buildCar(r, id, part, { fine = 2, sys = 'CR' } = {}) {
  const st = dress(id, sys);
  const H = r.carLen - GAP;
  const cab = part === 'cab';
  const lay = layout(r, H, cab, id);
  const S = new Shape(ROUND[fine]);
  const G = new Shape(1);
  const M = new Marks();
  const xa = -H / 2;
  const xb = H / 2 - (cab ? cutFor(st.face) : 0);
  const ctx = { S, G, M: fine ? M : null, st, r, id, sys, part, cab, W: r.width, H, L: H, lay, xa, xb, fine };
  sides(ctx);
  if (fine) sideMarks(ctx);
  roof(ctx, xa, xb);
  saloon(ctx, xa + 0.06, cab ? H / 2 - (id === 'vande' ? 4.7 : 2.4) : H / 2 - 0.06);
  underframe(ctx, xa, xb);
  const b = bogieAt(r.carLen);
  for (const x of [-b, b]) bogie(ctx, x, part === 'motor');
  endPanel(ctx, -1);
  if (cab) buildFace({ S, G, M: ctx.M }, ctx);
  else endPanel(ctx, 1);
  return finish({ S, G, M, lay, H });
}
function finish({ S, G, M, lay, H }) {
  return {
    body: S.geometry(),
    glass: G.triangles ? G.geometry() : null,
    marks: M.empty ? null : M.geometry(),
    layout: lay,
    H,
    triangles: S.triangles + G.triangles + M.i.length / 3,
  };
}
/** the locomotive at the head of a hauled train, at one level of detail; same answer as buildCar */
export function buildLoco(r, id = 'express', { fine = 2 } = {}) {
  const S = new Shape(ROUND[fine]);
  const G = new Shape(1);
  const M = new Marks();
  locomotive({ S, G, M: fine ? M : null, r, id, fine, st: STYLE[id] });
  return finish({ S, G, M, lay: [], H: 20.4 });
}
