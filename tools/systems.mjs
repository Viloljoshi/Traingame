// The three railways of the network: how their lines are named, and which line gives a station its frame.

/** first letter of a line's name -> the railway */
export const SYSTEMS = { C: 'CR', W: 'WR', H: 'HB' };
const LEADERS = { C: ['C_DF', 'C_DS'], W: ['W_DF', 'W_DS'], H: ['H_DM', 'H_DA', 'H_DT', 'H_DV'] };

/** the line a station's frame follows: the first of the railway's leading lines that serves it @returns {object|undefined} */
export const leaderOf = (lines, code, sys) => LEADERS[sys].map((id) => lines[id]).find((l) => l?.st[code] !== undefined);
