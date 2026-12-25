// The lie of the land close to the rails: cuttings, embankments and the hill over a tunnel, worked out from where the tracks are.
const HALF = 3.4; // half the width of the formation, from the centre of the outermost track
const CUT = 0.95; // rise of a cutting's side for each metre away from the track
const FILL = 0.62; // fall of an embankment's side
const BED = 0.9; // ground lies this far below the rails
const POINTS = 0.85; // and this far where one track crosses to another, whose rails may differ in height
const REACH = 46; // metres from a track within which the ground is shaped
const COVER = 8.7; // least height of the hill over the rails of a tunnel
const COVERED = 9; // half width of that hill, beyond the tracks

/** @param {import('./trackIndex.js').TrackIndex} index */
export function shapeGround(index, x, y, natural) {
  const bore = index.bore(x, y);
  if (bore !== null) return Math.max(natural, bore + COVER); // no cutting of a track outside ever reaches into it
  let [cut, over] = [Infinity, -Infinity];
  let near = { d: Infinity, z: 0 };
  let bridge = { d: Infinity, limit: Infinity };
  index.near(x, y, REACH, (d, z, { flag, line }) => {
    if (flag === 2) {
      if (d < COVERED) over = Math.max(over, z + COVER);
      return;
    }
    const side = Math.max(0, d - HALF);
    cut = Math.min(cut, z - (line ? BED : POINTS) + side * CUT);
    if (flag === 0 && d < near.d) near = { d, z };
    if (flag === 1 && d < bridge.d) bridge = { d, limit: z - 2.2 + side * CUT };
  });
  let h = Math.max(natural, over);
  if (bridge.d < near.d) return Math.min(h, cut, bridge.limit);
  if (near.d < REACH) h = Math.max(h, near.z - BED - 0.12 - Math.max(0, near.d - HALF) * FILL);
  return Math.min(h, cut);
}
/** does the ground near here need shaping at all */
export const nearTrack = (index, x, y, r) => {
  let hit = false;
  index.near(x, y, r + REACH, () => (hit = true));
  return hit;
};
