// The game goes on while its tab is not looked at. A hidden page gets no pictures to draw and its own timers sleep, so a worker keeps the time.
const EVERY = 66; // ms between two steps
const STEP = 0.1; // seconds: the longest the railway is moved on at once
const ASLEEP = 5; // seconds without a tick after which the computer itself must have been asleep: that time is not made up for

/**
 * Cuts the time since the last step into pieces that the simulation can take.
 * @param {number} gap seconds @returns {number[]} seconds each
 */
export function slices(gap) {
  if (!(gap > 0)) return [];
  const time = gap > ASLEEP ? STEP : gap;
  const n = Math.ceil(time / STEP - 1e-9);
  return Array(n).fill(time / n);
}
/** a clock that is not slowed down with the page @param {() => void} tick @returns {() => void} stops it */
function clock(tick) {
  const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${EVERY})`], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.onmessage = tick;
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
}
/**
 * Calls `step` with small amounts of time for as long as the page is hidden.
 * @param {(dt: number) => void} step @param {{page?: Document, now?: () => number, start?: (tick: () => void) => () => void}} [o] for tests
 */
export function whileHidden(step, { page = document, now = () => performance.now(), start = clock } = {}) {
  let stop = null;
  let last = 0;
  const tick = () => {
    const t = now();
    const gap = (t - last) / 1000;
    last = t;
    for (const dt of slices(gap)) step(dt);
  };
  const look = () => {
    if (page.hidden && !stop) {
      last = now();
      stop = start(tick);
    } else if (!page.hidden && stop) {
      stop();
      stop = null;
    }
  };
  page.addEventListener('visibilitychange', look);
  look();
}
