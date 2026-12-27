// Station tracks of the Harbour and Trans-Harbour lines. Platform numbers and outlines are those of the OpenStreetMap map unless noted.
// Like tools/station_config.mjs, which these tables are added to.

/** the rails in front of a terminus are left to its platforms: metres from the stopping place at which the running lines end or begin */
export const ENDS = {
  CSMT: { lines: ['H_DM', 'H_UM'], at: 110 },
  PNVL: { lines: ['H_DM', 'H_UM'], at: 150 },
  GMN: { lines: ['H_DA', 'H_UA'], at: 150 },
  TNA: { lines: ['H_DT', 'H_UT'], at: 140 },
  VSH: { lines: ['H_DV'], at: 150 },
};
/** platform tracks that lie side by side with an older line, at its height */
export const LEVEL_WITH = { TNA: 'C_U6' };
/** separate tracks: number, metres along the line from the station, metres to the right of the line `on` */
export const TRACED = {
  CSMT: [
    ['1', 0, 0, 'H_DM'],
    ['2', 0, 0, 'H_UM'],
  ],
  VDLR: [
    ['1', 0, -5.3, 'H_DM'],
    ['3', 0, 12.2, 'H_DM'],
  ],
  VSH: [
    ['1', 0, 0, 'H_DV'],
    ['3', 0, 14.3, 'H_DM'],
  ],
  BEPR: [['2', 0, 13.5, 'H_DM']],
  PNVL: [
    ['1', 0, 0, 'H_DM'],
    ['2', 0, 15.2, 'H_DM'],
    ['3', 0, 0, 'H_UM'],
  ],
  GMN: [
    ['1', 0, 0, 'H_DA'],
    ['2', 0, 0, 'H_UA'],
  ],
  TNA: [
    ['9', 0, 0, 'H_DT'],
    ['10', 0, 0, 'H_UT'],
  ],
};
/** which end stops at a buffer: -1 the end the line's trains come from, 1 the end they run to, 0 neither */
export const BAY = { CSMT1: -1, CSMT2: -1, VDLR1: 0, VDLR3: 0, VSH1: 1, VSH3: 0, BEPR2: 0, PNVL1: 1, PNVL2: 1, PNVL3: 1, GMN1: 0, GMN2: 0, TNA9: 0, TNA10: 0 };
/** numbers the map leaves out */
export const KNOWN = {
  SNRD: { H_DM: '1', H_UM: '2' },
  DKRD: { H_DM: '1', H_UM: '2' },
  CTGN: { H_DM: '1', H_UM: '2' },
  SVE: { H_DM: '1', H_UM: '2' },
  GTBN: { H_DM: '1', H_UM: '2' },
  CMBR: { H_DM: '1', H_UM: '2' },
  GV: { H_DM: '1', H_UM: '2' },
  MNKD: { H_DM: '1', H_UM: '2' },
  DIGH: { H_DT: '1', H_UT: '2' },
  AIRL: { H_DT: '1', H_UT: '2' },
  RABE: { H_DT: '1', H_UT: '2' },
  GNSL: { H_DT: '1', H_UT: '2' },
  TUH: { H_DT: '1', H_UT: '2', H_DV: '3', H_UV: '4' },
  MM: { H_DA: '5', H_UA: '6' },
  BA: { H_DA: '6', H_UA: '7' },
  KHAR: { H_DA: '1', H_UA: '2' },
  STC: { H_DA: '1', H_UA: '2' },
  VLP: { H_DA: '1', H_UA: '2' },
  ADH: { H_DA: '1', H_UA: '2' },
  JOS: { H_DA: '1', H_UA: '2' },
  RMAR: { H_DA: '1', H_UA: '2' },
};
/** platforms the map leaves out, like UNMAPPED in tools/station_config.mjs: Digha Gaon opened in 2024 with a platform on either side */
export const UNMAPPED = {
  BA: [{ left: 'H_DA', right: 'H_UA', refs: ['6', '7'], u: [-150, 130] }],
  DIGH: [
    { right: 'H_DT', width: 7, refs: ['1'], u: [-135, 135] },
    { left: 'H_UT', width: 7, refs: ['2'], u: [-135, 135] },
  ],
};
/** Vashi 1 keeps the rails up to where the two lines of Thane's trains come together, 300 m before the platform */
export const LONG = { VSH1: [420, 130] };
/** metres the platforms lie further along than the place the map gives for the station: Jogeshwari's Harbour platforms are north of the others */
export const FURTHER = { JOS: 508 };
