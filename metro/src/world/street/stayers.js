// Those who do not walk: buyers and sellers, people in the bus shelters, two who stopped to talk.
import { someone } from '../../kit/people/wardrobe.js';
import { rng } from '../../kit/random.js';
import { THINGS } from './things.js';

const [IN, OUT] = [Math.PI / 2, -Math.PI / 2]; // facing the houses, facing the road
/** who stands where round a thing: [along, across, facing, sits] */
const buyers = (n, y, facing, span) => Array.from({ length: n }, (_, i) => [((i + 0.5) / n - 0.5) * span, y, facing]);
const CART = { sell: [1.32, -0.05, Math.PI * 0.75], buy: buyers(4, 0.8, OUT, 1.9) };
const PLACES = {
  snack: CART,
  chai: { sell: [1.2, -0.05, Math.PI * 0.8], buy: buyers(4, 0.78, OUT, 2.0) },
  fruit: CART,
  veg: CART,
  juice: { sell: [1.35, 0, Math.PI * 0.8], buy: buyers(4, 0.8, OUT, 2.0) },
  coconut: CART,
  flowers: { sell: [1.0, -0.05, Math.PI * 0.75], buy: buyers(2, 0.72, OUT, 1.1) },
  tapri: { buy: buyers(3, -1.0, IN, 1.5) },
  spread: { sell: [0.1, 0.42, OUT], buy: buyers(3, -0.85, IN, 1.5) },
  stop: { buy: [...buyers(4, 0.35, OUT, 3.4), ...buyers(2, 0.75, OUT, 2)] },
  chat: { buy: [[-0.36, 0, 0], [0.36, 0.05, Math.PI]] }, // prettier-ignore
  shelter: { buy: [...[-0.7, -0.15, 0.9, 1.45, 2.0].map((x) => [x, 0.17, OUT, true]), ...buyers(6, -0.42, OUT, 5.2), ...buyers(3, -0.85, OUT, 3.6)] },
};
const FLOOR = { shelter: 0.1 };
const COVER = new Set(['shelter', 'snack', 'chai', 'juice', 'veg', 'tapri']); // dry under its roof

/** @typedef {{who: number, x: number, y: number, z: number, yaw: number, sits: boolean, dry: boolean, trade: string, own: number}} Stayer own: they are there while the trade is busier than this */
/** everybody who may stand round the things of one piece. @returns {Stayer[]} */
export function stayersOf(piece) {
  const R = rng(piece.key * 131 + 5);
  const out = [];
  for (const q of piece.things) {
    const places = PLACES[q.kind];
    if (!places) continue;
    const add = ([u, v, facing, sits = false], own, who) => {
      const [c, s] = [Math.cos(q.yaw), Math.sin(q.yaw)];
      const [a, b] = [u + (sits ? 0 : (R() - 0.5) * 0.25), v + (sits ? 0 : (R() - 0.5) * 0.12)];
      const turn = q.kind === 'chat' ? 0 : (R() - 0.5) * (sits ? 0.3 : 0.9);
      out.push({
        who,
        x: q.x + a * c - b * s,
        y: q.y + a * s + b * c,
        z: q.z + (FLOOR[q.kind] || 0),
        yaw: q.yaw + facing + turn,
        sits,
        dry: COVER.has(q.kind),
        trade: THINGS[q.kind].trade,
        own,
        near: null,
      });
    };
    if (places.sell) add(places.sell, 0.001, someone(R(), q.kind === 'flowers' || q.kind === 'spread' ? 'women' : 'men'));
    const pair = R() * 0.9;
    for (const p of places.buy) add(p, q.kind === 'chat' ? pair : 0.05 + R() * 0.95, someone(R()));
  }
  return out;
}
