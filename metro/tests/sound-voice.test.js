import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeOf, compose, labelOf } from '../src/audio/announcer/compose.js';
import { callTone, doorTone } from '../src/audio/announcer/chime.js';
import { interchanges, linesOf } from '../src/sim/line.js';
import { moved, spoken } from '../tools/voice/indic.mjs';
import { script } from '../tools/voice/script.mjs';

const PUBLIC = fileURLToPath(new URL('../../public/metro/', import.meta.url));
const AUDIO = join(PUBLIC, 'audio');
const net = JSON.parse(readFileSync(join(PUBLIC, 'net.json')));
const index = JSON.parse(readFileSync(join(AUDIO, 'voice/index.json')));
const lines = linesOf(net);
const there = (lang, id) => existsSync(join(AUDIO, 'voice', lang, `${id}.mp3`));
const megabytes = (dir) => readdirSync(dir, { recursive: true }).reduce((sum, f) => sum + (statSync(join(dir, f)).isFile() ? statSync(join(dir, f)).size : 0), 0) / 1e6;

test('everything is said in Marathi first, then Hindi, then English', () => {
  const line = lines['3'];
  const [stop, dest] = [line.stops[3], line.stops.at(-1)];
  for (const event of ['welcome', 'next', 'arriving', 'stop', 'terminus', 'turn', 'reversed', 'doors', 'platform']) {
    const { parts, missing } = compose(index, event, { line, stop, dest, side: 'left', last: false, change: [], mins: 3 });
    assert.deepEqual(parts.map((p) => p.lang), ['mr', 'hi', 'en'], event); // prettier-ignore
    assert.deepEqual(missing, [], event);
    for (const p of parts) assert.ok(p.text.length > 5 && p.clips.every((id) => there(p.lang, id)), `${event} ${p.lang}`);
  }
});
test('every station of every line has its name in all three languages on disk', () => {
  const gaps = [];
  let stations = 0;
  for (const line of Object.values(lines))
    for (const stop of line.stops) {
      stations++;
      for (const event of ['next', 'arriving']) {
        const { parts, missing } = compose(index, event, { line, stop, side: 'right' });
        gaps.push(...missing, ...parts.flatMap((p) => p.clips.filter((id) => !there(p.lang, id)).map((id) => `${p.lang}/${id}`)));
        if (parts.length !== 3) gaps.push(`${event} ${stop.c}`);
      }
    }
  assert.ok(stations > 200, `${stations}`);
  assert.deepEqual([...new Set(gaps)], []);
});
test('trains can be announced to both ends of every line', () => {
  for (const line of Object.values(lines))
    for (const dest of [line.stops[0], line.stops.at(-1)])
      for (const event of ['welcome', 'platform', 'reversed'])
        assert.deepEqual(compose(index, event, { line, dest, mins: 0 }).missing, [], `${line.name} ${event} ${dest.en}`);
});
test('a change of line is announced from the pairs the game passes, each line once', () => {
  const group = interchanges(lines).find((g) => new Set(g.map((q) => q.stop.l)).size > 2);
  const [first, ...change] = group;
  const { parts } = compose(index, 'next', { line: first.line, stop: first.stop, change });
  const said = parts[0].clips.slice(1);
  assert.match(said[0], /^i-/);
  assert.ok(said.slice(1).every((id) => id.startsWith('k-')));
  assert.equal(new Set(said.map((id) => id.slice(2))).size, said.length);
  assert.ok(said.length <= 3);
});
test('no clip is wanted that is not there, and what is unknown stays unsaid', () => {
  const lost = script(net).filter(({ id, lang }) => !there(lang, id));
  assert.deepEqual(lost.map(({ id, lang }) => `${lang}/${id}`), []); // prettier-ignore
  assert.deepEqual(compose(index, 'no such event').parts, []);
  const { parts, missing } = compose(index, 'arriving', { stop: { c: '???', en: 'Nowhere' } });
  assert.deepEqual([parts.length, missing], [0, ['a-Nowhere']]);
  assert.equal(codeOf(index, null), null);
  assert.equal(labelOf(index, 'Aqua Line'), '3');
});
test('a clip that could not be made is left out and reported', () => {
  const stop = lines['1'].stops[2];
  const code = codeOf(index, stop);
  const { parts, missing } = compose({ ...index, missing: [`mr/a-${code}`] }, 'arriving', { stop });
  assert.deepEqual(parts.map((p) => p.lang), ['hi', 'en']); // prettier-ignore
  assert.deepEqual(missing, [`mr/a-${code}`]);
});
test('the voice is given words as they are spoken, not as they are written', () => {
  assert.equal(spoken('स्थानक'), 'स्थानक्');
  assert.equal(moved(spoken('नगर'), 'kn'), 'ನಗರ್');
});
test('chimes are short, soft and end in silence', () => {
  for (const operator of ['mmopl', 'mmrc', 'mmmocl'])
    for (const tone of [callTone(operator), doorTone(operator)]) {
      const most = tone.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      assert.ok(tone.length / 22050 < 2.6 && most < 0.7 && most > 0.05, `${operator} ${most}`);
      assert.ok(Math.abs(tone[0]) < 0.01 && Math.abs(tone.at(-1)) < 0.01);
    }
});
test('the sound stays small', () => {
  const [all, voice] = [megabytes(AUDIO), megabytes(join(AUDIO, 'voice'))];
  assert.ok(voice < 14, `voice ${voice}`);
  assert.ok(all - voice < 4, `beds ${all - voice}`);
});
