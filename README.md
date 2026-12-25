# Mumbai Local Simulator

Drive the Central and Western Railway suburban trains of Mumbai in the browser: CSMT to Khopoli and Kasara, Churchgate to Virar and Dahanu Road.
Every local in the timetable runs around you, with the expresses between them, all under the same signals and points as your own train.

**Play it in the browser: https://viloljoshi.github.io/Traingame/** (a computer with a keyboard and a graphics card)

## Start

To run it on your own computer:

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5230. `npm run build` writes a static copy to `dist/` that also runs from a subfolder, as on GitHub Pages; the branch `gh-pages` holds such a copy. `npm test` runs the tests.
`?train=95316` opens a service straight away, `&auto=1` with the autopilot.

## Keys

| Key                | Does                                                        | Key    | Does                                                                                    |
| ------------------ | ----------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------- |
| W / S or up / down | one notch more power / more brake, hold to run through them | 1 to 9 | cab, train, last coach, close-up, middle coach, trackside, overhead, free, other trains |
| X                  | shut off                                                    | C      | next camera                                                                             |
| E                  | emergency brake                                             | [ ]    | other train before / after                                                              |
| Space              | horn                                                        | J      | stops of the journey                                                                    |
| Q                  | acknowledge the warning                                     | N      | map of the trains nearby                                                                |
| D                  | doors (AC trains)                                           | H      | hide the display                                                                        |
| L / V / B          | headlight / wipers / bell                                   | A / T  | autopilot / faster time                                                                 |
| M                  | mute                                                        | Esc    | pause, everything goes silent                                                           |

In the outside views, `I` (or a click on a train) shows one quiet line over it: number, where it comes from and where it goes. `I` again takes it away.

## What is real and what is modelled

| Taken from data                                                                               | Modelled                                                                                       |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Track positions, buildings, water and roads: OpenStreetMap (ODbL)                             | Signal positions, spacing 400 to 900 m by section                                              |
| Locals: Central timetable of 05.10.2024, Western of 01.09.2026, Central AC list of 16.04.2025 | Express timings between their published stops                                                  |
| Terrain: Terrarium elevation tiles                                                            | Crowds by hour and direction, boarding times, delays and faults                                |
| Station roofs, bridges and buildings: read off satellite pictures                             | Where the map is empty: filler buildings, trees, streets                                       |
| Platform numbers: etrain.info, station articles and people who ride the line                  | Platforms with no published number, given by the traffic rules in `tools/assign_platforms.mjs` |

Trains fill up from the traffic itself: each station has a daily number of passengers, spread over the hours and directions, and the people for a far station crowd into the few trains that go there. That is why Badlapur and Karjat trains leave Thane packed in the evening. The numbers follow press reports of station footfall.

Kalyan's platforms have the length and width of their outlines on OpenStreetMap from end to end (`AS_MAPPED` in `tools/station_config.mjs`). Satellite pictures show platform 6/7 some 100 m longer towards Mumbai than the map; that part is not built, as the 5th and 6th lines join there.

The tunnels between Kalwa and Mumbra have closed bores: the light fades inside, and the outside cameras stay under the roof.

If scenery stops loading, the game asks again until it comes and says so on the screen. Lanes and drains under the Western line are short bridges, measured on satellite pictures (`tools/short_bridges.mjs`).

There are no goods trains. The announcer's phrases in `public/audio/voice/real` are cut from recordings; those in `made` are computer voices put through
the same loudspeaker sound: Marathi and Hindi by the SYSPIN VITS Marathi voice ([VoiceAPI-Models](https://huggingface.co/Harshil748/VoiceAPI-Models), CC BY 4.0), English by the Mac's Indian English voice, Tara.
Every call is made in Marathi first, then Hindi, then English. The Western Railway has the words of its own announcer, taken from the second half of the first recording ("the local arriving on platform ...", then the stretches it is fast between); the Central one names the stops.
Every local is announced with the stops it makes and the longest stretches it runs through. A sentence is always in one voice: the recorded announcer wherever all its words are on tape, otherwise the computer. In the train every stop is named before it comes, and a fast train says after each stop between which stations it does not halt. A station is only heard at your own stops. Track, motor, brake and horn sounds are worked out as you drive from speed, rail
joints, points, curves and the rake, balanced against recordings made aboard the trains (most of a knock lies between 200 and 800 Hz), so they do not loop: every kind of train has its own knocks and floor, and every stretch of track its own sleepers and joints.

## Licences

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0; the map files in `public/data` and `data-src` are derived from it and stay under that licence. Timetable data: see `data-src/TIMETABLE_DATA_LICENSE.md`. Made voices: SYSPIN VITS, CC BY 4.0. Libraries: Three.js (MIT), Barlow Condensed and Mukta (OFL).
This is a fan-made game, not connected with Indian Railways.

## Where things are

| Folder        | Holds                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------ |
| `src/sim`     | lines, signals, points, timetable keeping, train physics. Needs no browser                 |
| `src/game`    | the running game: your train, cameras, platform calls                                      |
| `src/world`   | everything you see: `rolling` trains, `cabs`, `stations`, `people`, `yards`, land and city |
| `src/audio`   | sound engine and announcer                                                                 |
| `src/ui`      | menu, display, driving bar                                                                 |
| `data-src`    | source data                                                                                |
| `public/data` | what the game loads, made by `tools`                                                       |

## Building the data again

Only needed when the track or timetable data changes. Run from this folder, in this order; `net.json` must be finished before the later steps.

1. `tools/lines.mjs`, `tools/build_net.mjs`, `tools/space_lines.mjs`, `tools/level_lines.mjs`: the running lines
2. `tools/platform_faces.mjs`, `tools/build_loops.mjs`: platforms and station tracks
3. `tools/yards.mjs`, then `node --max-old-space-size=6000 tools/build_world.mjs` (about 2 minutes): sidings, city and land
4. `tools/build_station_looks.mjs`: stations
5. `tools/build_trips.mjs`, `tools/assign_platforms.mjs`: services and their platforms
6. `tools/make_voices.mjs` (macOS, ffmpeg): announcer clips. Marathi and Hindi phrases from `tools/announcer/script.mjs` have to be said beforehand with the SYSPIN models, one wav each; then `tools/announcer/clear_names.py`, once, swaps slurred station names for the best take

## Checking

- `node tools/drive_all.mjs CR 0 4` drives a quarter of all Central route patterns from end to end on autopilot and reports collisions and long stops. `tools/drive_all.sh <folder>` does all of them.
- `node tools/shot.mjs "train=95316&auto=1" steps.mjs out/` takes pictures of the running game.
- `node tools/render_sound.mjs` writes the sound of a real stretch to a file.

Timetable data licence: `data-src/TIMETABLE_DATA_LICENSE.md`. This is an unofficial fan project, not connected with Indian Railways.
