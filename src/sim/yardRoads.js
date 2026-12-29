// The sidings that trains really run out of and into: tracks like the platform loops, but without a platform, and with a place name of their own.
// They are drawn with the rest of the yards (world/yards), from the same points.

const FIRST = [80, 200]; // metres at the ends kept free of a standing train, for the points and the signal: the longer the siding the more, as that makes the points gentler
const BUFFER = 15; // metres kept free where the track ends at a buffer
const RAKE = 280; // metres left for a train of twelve coaches

/**
 * One siding as the running lines see it in direction dir.
 * @param {{sys: string, code: string, no: string, bay: number, n: number, pts: number[]}} road points in centimetres, 20 m apart, in the down direction; out: the way trains leave for service; bay: 1 or -1 for the end with a buffer
 * @param {1|-1} dir
 */
export function yardData(road, dir) {
  const pts = dir > 0 ? road.pts : Array.from({ length: road.n }, (_, i) => road.pts.slice((road.n - 1 - i) * 3, (road.n - i) * 3)).flat();
  const mid = ((road.n - 1) * 20) / 2;
  const reach = mid - Math.max(FIRST[0], Math.min(FIRST[1], mid - RAKE / 2));
  return {
    sys: road.sys,
    dir,
    n: road.n,
    pts,
    fl: '0'.repeat(road.n),
    st: { [road.code]: mid },
    ends: { [road.code]: [road.bay * dir < 0 ? mid - BUFFER : reach, road.bay * dir > 0 ? mid - BUFFER : reach] },
    loop: true,
    yard: true,
    out: road.out === dir, // trains leave for service this way
    bay: road.bay * dir,
    no: '',
  };
}
/** @returns {string} id of the line over a siding or platform loop in one direction, e.g. C_U_VGIY1 */
export const twinLine = (road, dir) => `${road.sys[0]}_${dir > 0 ? 'D' : 'U'}_${road.code}${road.no}`;

/**
 * Gives the sidings a name in the list of stations without making them stations: nothing that goes through the list comes across them.
 * @param {object} stations @param {{code: string, name: string, mr: string, x: number, y: number}[]} yards
 */
export function nameYards(stations, yards) {
  for (const { code, name, mr, x, y } of yards) Object.defineProperty(stations, code, { value: { n: name, mr, hi: mr, x, y }, enumerable: false, configurable: true });
}
