import test from 'node:test';
import assert from 'node:assert/strict';
import { Stock, along } from '../src/world/stock.js';

const reply = (text) => ({ ok: true, text: async () => text });

test('the squares of a route are named once each, in the order the train comes to them', () => {
  const at = (p) => ({ x: p, y: 500 });
  const keys = along({ len: 3000, at }, { from: 0, has: () => true, size: 1000, reach: 0 });
  assert.deepEqual(keys, ['0_0', '1_0', '2_0', '3_0']);
  const wide = along({ len: 3000, at }, { from: 0, has: (k) => k !== '0_1', size: 1000, reach: 1900 });
  assert.equal(new Set(wide).size, wide.length);
  assert.ok(wide.includes('1_1') && !wide.includes('0_1'), 'only squares that exist');
});

test('scenery taken in at the start is there when the server is gone', async () => {
  let up = true;
  const stock = new Stock((k) => (up ? Promise.resolve(reply(`{"k":"${k}"}`)) : Promise.reject(new TypeError('Failed to fetch'))));
  await stock.fill(['a', 'b', 'c']);
  up = false;
  assert.deepEqual(await stock.get('b'), { k: 'b' });
  await assert.rejects(stock.get('z'), /Failed to fetch/, 'what was never taken in still fails, and is asked for again later');
});

test('a piece that does not come does not stop the others, and is not kept as an empty one', async () => {
  const stock = new Stock((k) => Promise.resolve(k === 'b' ? { ok: false, status: 404 } : reply('{}')));
  await stock.fill(['a', 'b', 'c']);
  assert.deepEqual([...stock.kept.keys()].sort(), ['a', 'c']);
  await assert.rejects(stock.get('b'), /404/);
});

test('a server that is away for a moment is asked again until everything is there', async () => {
  let away = 5;
  const waits = [];
  const stock = new Stock(
    async (k) => {
      if (away-- > 0) throw new TypeError('Failed to fetch');
      return reply(`{"k":"${k}"}`);
    },
    async (ms) => void waits.push(ms),
  );
  await stock.fill(['a', 'b', 'c']);
  assert.deepEqual([...stock.kept.keys()].sort(), ['a', 'b', 'c']);
  assert.equal(waits.length, 5);
  assert.ok(Math.max(...waits) > Math.min(...waits), 'longer each time');
});

test('an error page is not taken for scenery', async () => {
  let wrong = true;
  const stock = new Stock(
    async () => reply(wrong ? '<html>Sign in</html>' : '{"b":1}'),
    async () => void (wrong = false),
  );
  await stock.fill(['a']);
  assert.deepEqual(await stock.get('a'), { b: 1 });
});

test('leaving the game ends the taking in', async () => {
  let asked = 0;
  const stock = new Stock(async () => {
    asked++;
    stock.stop();
    return reply('{}');
  });
  await stock.fill(['a', 'b', 'c', 'd', 'e', 'f']);
  assert.ok(asked <= 2, `asked ${asked} times`);
});
