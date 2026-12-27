// The measured looks of all stations, fetched once and shared by everything that needs them.
const FILE = './data/station_looks.json';
let asked;
const HARBOUR = 'H:'; // stations Harbour trains share with another railway have a second entry, seen from the Harbour platforms
/**
 * Under which name the look of a station is kept for the trains of one railway.
 * @param {Record<string, object>} looks @param {string} sys 'CR', 'WR' or 'HB' @param {string} code
 * @returns {string}
 */
export const lookName = (looks, sys, code) => (sys === 'HB' && looks[HARBOUR + code] ? HARBOUR + code : code);
/** @param {string} name of an entry @returns {string} the code of its station */
export const codeOf = (name) => name.replace(HARBOUR, '');
/** @returns {Promise<Record<string, object>>} looks by station code */
export function stationLooks() {
  asked ||= fetch(FILE).then((r) => {
    if (!r.ok) throw new Error(`${FILE}: HTTP ${r.status}`);
    return r.json();
  });
  return asked;
}
