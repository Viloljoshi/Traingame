# Mumbai Metro

The metro is a game of its own beside the locals: its page is `metro.html`, its code is in this folder, its data in `public/metro`. It shares no code with the locals (a test checks this). The first page, `index.html` with `welcome/`, only asks which of the two to play.

`npm run dev`, then http://localhost:5230/metro.html. An address can start a drive: `?line=3&at=BKC&dir=-1&h=18&day=5&watch&wet&q=low` (day 0 is Monday; `watch` lets the train drive itself).

## Lines

Thirteen routes: 1, 2A with 2B, 3, 4 with 4A, 5, 6, 7 with 7A and 9, 8, 10, 11, 12, 13 and 14. All of them can be driven, built or not. Each has its own train.

| Taken from data                                                                                                      | Modelled                                                                                               |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Built and approved routes, roads, buildings, water: OpenStreetMap                                                    | Lines 8, 13 and 14: laid along roads between approximate places, as no exact route was found           |
| Station names and order: published lists where there is one                                                          | Heights of track, pillars, tunnels, turnbacks and depots other than their place                        |
| Ground: Terrarium elevation tiles                                                                                    | Headways, crowds and road traffic by hour and day, shaped after press reports of passenger numbers     |
| Trains of lines 1, 2, 3, 4, 7 and 9: after photographs; line 6: after its maker's picture                            | The look of the trains of lines 5, 8, 10, 11, 12, 13 and 14; the menu says so                          |
| Some 2,800 towers and public buildings: outlines and names from OpenStreetMap, heights from there and from Wikipedia | Heights of towers without a figure; towers on building sites; the houses on plots the map leaves empty |
| Roof colours where they are mapped (some 16,000), colours of the best known landmarks after photographs              | All other colours                                                                                      |

## Keys

`H` shows them while driving. W and S power and brake, D doors, A automatic driving, C or 1 to 9 cameras, J stops, T faster time, Esc pause.

## Where things are

| Folder      | What                                                           |
| ----------- | -------------------------------------------------------------- |
| `src/sim`   | lines, trains, signalling, timetable, passengers, road traffic |
| `src/game`  | the drive: player, cameras, keys, the world around the train   |
| `src/world` | track, viaducts, tunnels, stations, depots, city, trains, cab  |
| `src/audio` | train and station sound, announcements                         |
| `src/ui`    | menu and display                                               |
| `src/kit`   | drawing helpers                                                |
| `data-src`  | what the data is made from                                     |
| `tools`     | make the data, the sound and pictures for checking             |

`node --test metro/tests/*.test.js` runs the tests. `DESIGN.md` has the measures and conventions. Recordings and their authors: `data-src/sound/CREDITS.md`.

## The city

`tools/build_city.mjs` makes the tiles, the skyline, roads and columns. What is known about single buildings is in `tools/city/landmarks.mjs`: to correct a height, a colour or a name, change it there and build again.

Nothing that carries the metro stands where cars drive. The build looks after that in this order, each step in `tools/city/`:

| File         | What it does                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `roads.mjs`  | heights of the roads: over a ramp of the metro, down to the ground under a station               |
| `meet.mjs`   | a junction with signals where two roads cross at the same height                                 |
| `median.mjs` | moves roads by a few metres, so that a median is left for the columns                            |
| `piers.mjs`  | columns (`piers.json`): on the median, beside it with an arm, astride the road, or a longer span |
| `halls.mjs`  | the parts of a station that no column and no road may cut                                        |
| `ways.mjs`   | places for stairs, lifts, entrances and legs of footbridges (`ways.json`), off the road          |

`tests/roads.test.js` checks the result for all lines.

Map data © OpenStreetMap contributors, Open Database Licence. Heights: Wikipedia, "List of tallest buildings in Mumbai" and "List of tallest buildings in Thane", CC BY-SA 4.0.
