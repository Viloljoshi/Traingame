// Takes away the buildings of public/data/world that stand on the points of sidings which trains use (yard_roads.mjs): the map knows of the tracks there, not of the curves between them.
import fs from 'node:fs';
import { ROOT } from './lib.mjs';
import { railway } from './world/railway.mjs';

const NEAR = 2.4; // metres from a track centre in which nothing may stand
const FIELDS = 9; // numbers for each building: kind, x, y, ground, width, depth, height, turn, shade
const { index } = railway();
const dir = `${ROOT}/public/data/world`;
const spots = [-0.5, 0, 0.5].flatMap((p) => [-0.5, 0, 0.5].map((q) => [p, q]));

/** does any corner, side or the middle of a building lie on a track that is not on a bridge? */
function inTheWay([, x, y, , w, d, , turn], X, Y) {
  const [cos, sin] = [Math.cos(turn / 100), Math.sin(turn / 100)];
  return spots.some(([p, q]) => {
    const [a, b] = [(p * w) / 10, (q * d) / 10];
    let hit = false;
    index.near(X + x / 10 + a * cos - b * sin, Y + y / 10 + a * sin + b * cos, NEAR, (_, z, { flag }) => (hit ||= flag !== 2));
    return hit;
  });
}
let gone = 0;
for (const key of JSON.parse(fs.readFileSync(`${dir}/index.json`)).tiles) {
  const [X, Y] = key.split('_').map((v) => v * 1000);
  const tile = JSON.parse(fs.readFileSync(`${dir}/${key}.json`));
  const all = Array.from({ length: tile.f.length / FIELDS }, (_, i) => tile.f.slice(i * FIELDS, (i + 1) * FIELDS));
  const kept = all.filter((b) => !inTheWay(b, X, Y));
  if (kept.length === all.length) continue;
  gone += all.length - kept.length;
  fs.writeFileSync(`${dir}/${key}.json`, JSON.stringify({ ...tile, f: kept.flat() }));
}
process.stdout.write(`${gone} buildings taken off the points of sidings\n`);
