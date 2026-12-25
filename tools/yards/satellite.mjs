// Sidings the track map lacks, measured on the satellite pictures: offsets in metres to the right of a running line, seen going away from Mumbai.
// `u` is the distance along line `beside` from the point `zero` on the map, which lies in the station; the pictures were laid over the mapped main lines first.

/** [u, offset] pairs; the first and last are on the track the siding leaves and joins */
export const SEEN = {
  ABH: {
    name: 'Ambernath yard, Badlapur side',
    zero: { C_DF: [19420, 12180.1], C_UF: [19444.8, 12163.9] },
    sure: 'four tracks left of the main lines and a loop on the right are plain on the picture; the points at both ends are estimated',
    tracks: [
      {
        id: 'L1',
        beside: 'C_DF',
        holds: 'emu',
        P: [
          [330, 0],
          [430, -5.25],
          [560, -5.25],
          [900, -5.25],
          [1060, -5.25],
          [1160, 0],
        ],
      },
      {
        id: 'L2',
        beside: 'C_DF',
        holds: 'emu',
        P: [
          [425, -5.25],
          [520, -11],
          [620, -11.7],
          [900, -11.2],
          [1172, -9.7],
          [1330, -7],
          [1440, 0],
        ],
      },
      {
        id: 'L3',
        beside: 'C_DF',
        holds: 'emu',
        P: [
          [500, -10.4],
          [600, -18.6],
          [700, -20.1],
          [900, -19],
          [1172, -16.1],
          [1290, -12.4],
          [1360, -5.4],
        ],
      },
      {
        id: 'L4',
        beside: 'C_DF',
        holds: 'none',
        P: [
          [580, -17.4],
          [660, -24],
          [740, -25.3],
          [900, -23.8],
          [1172, -20.9],
          [1240, -20],
        ],
        stop: true,
      },
      {
        id: 'R1',
        beside: 'C_UF',
        holds: 'none',
        P: [
          [400, 0],
          [500, 5.25],
          [780, 5.25],
          [860, 7.4],
          [960, 13],
          [1037, 15.4],
          [1080, 13],
          [1147, 5.25],
          [1240, 0],
        ],
      },
    ],
  },
  BUD: {
    name: 'Badlapur sidings, Karjat side',
    zero: { C_DF: [25173, 7391.7], C_UF: [25248.6, 7375.9] },
    sure: 'one siding on either side of the two main lines is plain between 900 and 1500 m, a train of 12 coaches stood on the right one; the rest is estimated',
    tracks: [
      {
        id: 'L1',
        beside: 'C_DF',
        holds: 'emu',
        P: [
          [600, 0],
          [700, -5.25],
          [1000, -5.25],
          [1470, -5.25],
          [1570, 0],
        ],
        stand: [765, 1017],
      },
      {
        id: 'R1',
        beside: 'C_UF',
        holds: 'emu',
        P: [
          [560, 0],
          [660, 5.25],
          [1000, 5.25],
          [1440, 5.25],
          [1540, 0],
        ],
        stand: [782, 1034],
      },
    ],
  },
};
