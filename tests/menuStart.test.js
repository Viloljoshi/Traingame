// Where a train chosen in the menu is taken over: on the sidings if its rake comes from there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Menu } from '../src/ui/menu.js';
import { isEmpty } from '../src/sim/empties.js';
import { net, trips } from './helpers.js';

/** the menu without its page */
function menu(day = 0) {
  const m = Object.create(Menu.prototype);
  const o = {
    net: net(),
    trips: trips.filter((t) => !isEmpty(t) && t.k !== 'X'),
    empties: trips.filter(isEmpty),
    st: { day, startStop: 0 },
    cb: { preview() {} },
    draw() {},
  };
  return Object.assign(m, o);
}
const of = (n) => trips.find((t) => t.n === n);

test('the 08:10 and the 06:15 from Badlapur start on the sidings at Vangani, and the platform can still be chosen', () => {
  for (const n of ['95204', '96204']) {
    const m = menu();
    m.choose(of(n));
    assert.equal(m.chosen(false).trip.n, `E${n}`);
    assert.equal(m.chosen(false).startStop, 0);
    assert.deepEqual(m.places(of(n)).slice(0, 2).map(([i]) => i), [-1, 0]); // prettier-ignore
    m.set({ startStop: 0 });
    assert.equal(m.chosen(false).trip.n, n);
  }
});
test('a train whose rake is there already starts at its first station', () => {
  const m = menu();
  const t = m.trips.find((q) => q.d & 1 && !m.bringing(q));
  m.choose(t);
  assert.deepEqual([m.chosen(false).trip, m.chosen(false).startStop], [t, 0]);
});
test('on a day without the empty run the train starts at its first station', () => {
  const m = menu();
  let tried = 0;
  for (const t of m.trips) {
    for (let day = 0; day < 7; day++) {
      m.st.day = 0;
      m.choose(t);
      if (m.st.startStop === 0) break;
      m.set({ day });
      tried++;
      assert.ok(m.chosen(false).trip, `${t.n} on day ${day}`);
    }
  }
  assert.ok(tried > 300);
});
test('on another day the train of the same number that runs then is taken, with its own rake unless another was chosen', () => {
  const [week, sunday] = [63, 64].map((d) => trips.find((t) => t.n === '96612' && t.d === d));
  const m = menu(0);
  m.choose(week);
  m.set({ day: 6 });
  assert.deepEqual([m.st.trip, m.st.rake], [sunday, sunday.r]);
  m.set({ day: 0, rake: 'retro' });
  assert.deepEqual([m.st.trip, m.st.rake], [week, 'retro']);
});
