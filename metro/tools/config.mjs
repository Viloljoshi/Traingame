// What the map does not say: which OpenStreetMap tracks belong to a line, how high its deck runs, and how it is worked.
/** level: metres of rail above the ground where the line is on a viaduct; way: names of the line's tracks on the map; none = laid along the main roads */
export const CORRIDORS = {
  1: { name: 'Blue Line', colour: '#1f6fc4', way: /Metro Line 1$/, level: 13, cars: 4, carL: 22, top: 80 },
  2: { name: 'Yellow Line', colour: '#f2b61b', way: /Line-2\)|^[Ll]ine 2$/, level: 13, cars: 6, carL: 22.6, top: 80 },
  3: { name: 'Aqua Line', colour: '#17a7b3', way: /Metro Line 3$|Line-3/, level: 0.5, deep: -22, cars: 8, carL: 22.5, top: 85 },
  4: { name: 'Green Line', colour: '#1f9a50', way: /^Line 4A?$/, level: 13, cars: 6, carL: 22.6, top: 80 },
  5: { name: 'Orange Line', colour: '#ee7a1e', way: /Line-5|Metro Line 5/, level: 13, cars: 6, carL: 22.4, top: 80 },
  6: { name: 'Pink Line', colour: '#e0538f', way: /^Line 6$/, level: 21, cars: 6, carL: 22.4, top: 80 },
  7: { name: 'Red Line', colour: '#d6322f', way: /^Line (7A?|9)$/, level: 13, deep: -11, cars: 6, carL: 22.6, top: 80 },
  8: { name: 'Gold Line', colour: '#c69a2b', level: 14, deep: -30, cars: 6, carL: 22.8, top: 110 },
  10: { name: 'Green Line 10', colour: '#4fae3a', way: /^Line 10$/, level: 13, cars: 6, carL: 22.6, top: 80 },
  11: { name: 'Green Line 11', colour: '#0f7f5c', way: /^Line 11$/, level: 12, deep: -19, cars: 6, carL: 22.6, top: 80 },
  12: { name: 'Orange Line 12', colour: '#f39a3c', way: /Kalyan-Taloja|Line-5/, level: 13, cars: 6, carL: 22.4, top: 80 },
  13: { name: 'Purple Line', colour: '#7a4bb5', level: 13, cars: 6, carL: 22.4, top: 80 },
  14: { name: 'Magenta Line', colour: '#b8328f', level: 13, cars: 6, carL: 22.4, top: 90 },
};
export const STEP = 20; // metres between the points a line is stored at
/** metres of track behind each terminus where trains change direction; tunnels need more, as their two tracks first have to draw together */
export const TAIL = { open: 330, bored: 480 };
export const tailOf = (id) => (['3', '7', '8', '11'].includes(String(id)) ? TAIL.bored : TAIL.open);
export const GAP = { open: 2.15, bored: 7.6 }; // half the distance between the two tracks
