// Powered doors: the warning, the leaves sliding, and the rubber edges meeting.
const CHIME = [784, 659]; // Hz, the two notes of the AC rakes
const LEAVES = [0, 0.05, 0.13, 0.19]; // seconds between the doors of a coach: no two start together

/** @param {object} desk the sound desk @param {{open: boolean, ac: boolean}} how the way they move, and whether it is an AC rake with its chime */
export function moveDoors(desk, { open, ac }) {
  const begin = warn(desk, open, ac);
  const slide = open ? 1.7 : 2.3;
  for (const [i, late] of LEAVES.entries()) {
    const t = begin + late;
    const k = 1 / (1 + i * 0.9);
    desk.whir(t, slide, { from: open ? 150 : 128, to: open ? 212 : 176, level: 0.022 * k });
    desk.hit(620, slide, 0.05 * k, t, 0.7, desk.white, slide * 0.3);
    desk.hit(150, 0.16, 0.3 * k, t + slide, 1.1); // against the stop
    if (!open) desk.hit(900, 0.07, 0.09 * k, t + slide + 0.03, 1.4, desk.white); // the lock drops in
  }
}
function warn(desk, open, ac) {
  if (ac) {
    const rounds = open ? 1 : 3;
    for (let i = 0; i < rounds; i++)
      CHIME.forEach((hz, n) => {
        desk.tone(hz, 0.75, 0.05, i * 0.95 + n * 0.32);
        desk.tone(hz * 2.76, 0.25, 0.008, i * 0.95 + n * 0.32);
      });
    return rounds * 0.95;
  }
  const beeps = open ? 2 : 5;
  for (let i = 0; i < beeps; i++) desk.tone(1250, 0.12, 0.035, i * 0.27, 'triangle');
  return beeps * 0.27;
}
