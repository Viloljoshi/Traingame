// Keys at moments when they must do nothing, so that no drive gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';

const heard = {};
globalThis.window = { addEventListener: (type, f) => (heard[type] = f), removeEventListener() {} };
const { Keys } = await import('../src/game/keys.js');

function game(o = {}) {
  const done = [];
  const say = (what) => (...a) => (done.push([what, ...a]), null); // prettier-ignore
  const g = {
    go: true,
    paused: false,
    renderer: { domElement: { addEventListener() {}, removeEventListener() {} } },
    cams: { view: 'cab', press: say('camera') },
    hud: { told: say('told'), toggle: say('toggle'), view() {} },
    sound: { horn: say('horn') },
    p: { mode: 'ATP', stopHere: null, openDoors: say('open'), doorSide: () => 'left' },
    run: { phase: 'run', close: say('close') },
    pause: say('pause'),
    done,
    ...o,
  };
  g.keys = new Keys(g);
  return g;
}
const type = (key) => {
  let stopped = false;
  heard.keydown({ key, target: { tagName: 'BODY' }, preventDefault: () => (stopped = true) });
  return stopped;
};
const names = (g) => g.done.map((d) => d[0]);

test('D closes at a stop, opens on the way, and does nothing while the doors close or the train turns', () => {
  for (const [phase, does] of [
    ['dwell', ['close']],
    ['run', ['open']],
    ['closing', []],
    ['turn', []],
    ['walk', []],
  ]) {
    // prettier-ignore
    const g = game();
    g.run.phase = phase;
    type('d');
    assert.deepEqual(names(g), does, phase);
  }
});
test('no key does anything before the drive has been laid out', () => {
  const g = game({ go: false });
  for (const k of ['Escape', 'j', 'h', 'd', '3']) type(k);
  assert.deepEqual(g.done, []);
});
test('Space is the horn while driving and presses the button of a card', () => {
  const g = game();
  assert.ok(type(' '));
  assert.deepEqual(g.done, [['horn', true]]);
  for (const o of [{ paused: true }, { ended: 'night' }]) {
    const h = game(o);
    assert.ok(!type(' '));
    assert.deepEqual(h.done, []);
  }
});
