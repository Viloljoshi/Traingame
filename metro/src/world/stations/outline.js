// The plain shape of a station for the distance: roof, boxes and columns, a few hundred triangles.
import { Kits } from './kit.js';
import { BOX, CEIL, TOP } from './plan.js';
import { roof, roofOf } from './via/roofs.js';
import { groundAt } from './via/structure.js';

/** @returns {Generator<void, Kits|null>} nothing for a station below ground, which cannot be seen from afar */
export function* outline(p) {
  if (p.kind === 'bore') return null;
  const k = new Kits(p.frame, { x: p.x, y: p.y, z: p.z }, ['main', 'glow'], false);
  yield* roof(k, p, roofOf(p), { coarse: true });
  const { L, back, bay, colour } = p;
  const m = k.main;
  for (const s of [-1, 1]) {
    m.look({ lit: 0.35, rough: 0.6, grime: 0.2 });
    m.wall(-L, L, s * back, BOX, TOP + 2.5, s, '#c9cecf', bay * 2);
    m.wall(-L, L, s * (back + 0.03), BOX, BOX + 0.35, s, colour, bay * 2);
    m.slab(-L, L, s * p.edge, s * back, TOP, 1, '#a8a49b', bay * 2);
    m.slab(-L, L, s * 4.78, s * back, BOX, -1, '#9b988f', bay * 2);
    k.glow.beam(-L + 1, L - 1, s * (p.edge + 2.6), TOP + 3.15, 0.2, 0.05, '#fff4e0', bay * 3, 'b');
  }
  yield;
  if (p.low) return k;
  m.look({ lit: 0.9, rough: 0.2, grime: 0.05 });
  for (const s of [-1, 1]) {
    m.wall(-p.C, p.C, s * (back - 0.1), p.hall, CEIL, s, '#7f9391', bay * 2);
    m.end(s * p.C, -back, back, p.hall, CEIL, s, '#7f9391');
    m.wall(-p.C, p.C, s * back, p.hall - 0.55, p.hall + 0.3, s, colour, bay * 2);
    m.wall(-p.C, p.C, s * back, CEIL, BOX, s, '#d3d7d8', bay * 2);
  }
  m.slab(-p.C, p.C, -back, back, p.hall - 0.5, -1, '#97948c', bay * 2);
  m.look({ lit: 0.3, rough: 0.8, grime: 0.5 });
  for (const q of p.legs)
    for (const o of q.left || q.right ? new Set([q.left, q.right]) : [0]) {
      const g = groundAt(p, q.d, o);
      m.tube(q.d, o, g - 1, 1.1, -3 - g + 1, '#b9b5ab', 8);
      m.box(q.d, 0, -3.9, 1.8, back * 2 - 1.4, 1.4, '#b9b5ab', 'b');
    }
  yield;
  return k;
}
