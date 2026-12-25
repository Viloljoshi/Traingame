// The measured looks of all stations, fetched once and shared by everything that needs them.
const FILE = './data/station_looks.json';
let asked;
/** @returns {Promise<Record<string, object>>} looks by station code */
export function stationLooks() {
  asked ||= fetch(FILE).then((r) => {
    if (!r.ok) throw new Error(`${FILE}: HTTP ${r.status}`);
    return r.json();
  });
  return asked;
}
