# Mumbai Local Simulator

Drive the suburban trains of Mumbai in the browser: Central from CSMT to Khopoli and Kasara, Western from Churchgate to Virar and Dahanu Road, Harbour from CSMT to Panvel and to Goregaon, Trans-Harbour from Thane to Vashi and Panvel.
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
| M                  | mute                                                        | K      | save the game                                                                           |
| Esc                | pause, everything goes silent                               |        |                                                                                         |

In the outside views, `I` (or a click on a train) shows one quiet line over it: number, where it comes from and where it goes. `I` again takes it away.

### Along the track

Points have long sleepers, blades, rods, a motor and a crossing with check rails (`src/world/trackwork`). Rail joints are drawn where the wheels knock. Yellow boards give the speed allowed from there on, W/L and सी/फा ask for the whistle before tunnels and long bridges, small posts tell the slope, and each mast carries its kilometre and number. The kilometres are counted from the start of each line in the game, not from the railway's own posts.

### Saving

`K`, or "Save the game" while paused, keeps the game as it is: your train, the desk, every other train, the signals and who waits on the platforms. The first page then lists it under "Go on with". Up to five games are kept by hand, and the last run is kept by itself every 30 seconds and when the page is closed. They lie in the browser's own storage on this computer. A game saved in a version with another timetable or other tracks is refused with a message.

The game does not stop when another tab is in front: trains, sound and announcements go on, only the pictures are left out. `Esc` is the pause.

## What is real and what is modelled

| Taken from data                                                                                                                                                                                                                                           | Modelled                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Track positions, buildings, water and roads: OpenStreetMap (ODbL)                                                                                                                                                                                         | Signal positions, spacing 400 to 900 m by section                                              |
| Locals: Central timetable of 05.10.2024 with its 54 services of 15 coaches as of 15.08.2026 and its AC trains as of 29.06.2026 (92 from Monday to Saturday), Western of 01.09.2026, and the Harbour and Trans-Harbour tables in `data-src/stop_times.csv` | Express timings between their published stops, how their delays are spread                     |
| Terrain: Terrarium elevation tiles                                                                                                                                                                                                                        | Crowds by hour and direction, boarding times, delays and faults                                |
| Station roofs, bridges and buildings: read off satellite pictures                                                                                                                                                                                         | Where the map is empty: filler buildings, trees, streets                                       |
| Platform numbers: etrain.info, station articles and people who ride the line                                                                                                                                                                              | Platforms with no published number, given by the traffic rules in `tools/assign_platforms.mjs` |

Trains fill up from the traffic itself: each station has a daily number of passengers, spread over the hours and directions, and the people for a far station crowd into the few trains that go there. That is why Badlapur and Karjat trains leave Thane packed in the evening. The numbers follow press reports of station footfall.

Everybody on board has a destination (`src/sim/load.js`), and hardly anybody takes a train for one or two stations. In the rush a train crams in up to 1.3 times its crush load at its first stations, 6,240 people in twelve coaches, and from then on takes only the few who find a foothold; the others stay on the platform. So the 08:10 from Badlapur is jammed when it leaves, hardly takes anybody at Ambarnath, Ulhasnagar and Vithalwadi and a few at Kalyan. That pattern comes from people who ride it: no count by station is published. Trains with closing doors take no more than the crush load.

### First come, first served

At the junctions of the Central line neither locals nor expresses are favoured: the train that would reach the rails first goes first, reckoned from where it is, how fast it runs and how long it still stands at its platform. When two would be there within twenty seconds of each other, chance decides, differently every day. A train is kept for others at most three minutes at one place, at two places and for four minutes in all on one run; after that it goes. The display names the train that goes first, for example "Waiting: 95323 fast local goes first". Between two trains of the same kind that join one line, the timetable still settles who leads. The rules are in `src/sim/precedence.js`; how the real controllers decide is not published, so the numbers are modelled.

### Expresses from Pune and the south

Expresses by way of Lonavala come in and go out on the two real tracks through Palasdhari, beside the single track to Khopoli (`tools/ghat.mjs`), so they pass Karjat among its locals. Their calls at Karjat are those of [etrain.info](https://etrain.info/trains/Karjat-KJT-to-Kalyan-Jn-KYN) as of December 2026, for example Mahalaxmi 05:10, Bidar or Latur 05:50, Indrayani 07:13 and Sinhagad 08:03. By the timetable no express for Mumbai calls there between 05:50 and 08:03; those that meet the fast local of 07:19 are nearly all night trains running late, on about every second morning.

How late a Central express is on average comes from its running history on etrain.info (one month, read in December 2026; `src/sim/lateness.js`): 17 minutes for the Sinhagad, 48 for the Bidar, more than three hours for the Chennai Mail. Trains whose page was not read get the middle one of those figures, 35 minutes. Modelled: how the delay is spread around its average (many days nearly on time, a few very late, four hours at most), and that a train leaves Mumbai with four tenths of its average delay at Kalyan. All expresses call at platform 2 in Karjat; the real ones for Pune use platform 1, where the locals begin and end here.

The Western and Harbour lines have no such rule of their own: there a train gets the points in the order it asks for them.

### The other railways

Whichever railway you drive on, the other two run beside it by their own timetables: Central trains beside the Harbour line at CSMT, Kurla and Thane, Western ones at Dadar and from Mahim to Goregaon. They have their own signals, crowds, indicators, horns and announcements. Each is a simulation of its own (`src/sim/neighbours.js`), run in small steps where its tracks are in view and in half-second steps elsewhere. From Mahim to Goregaon the Harbour line has two tracks and platforms of its own, and crosses over the Western tracks on the flyover at Khar. Only platform 2 at Goregaon is used by both: Harbour trains turn round at platform 1 and go to 2 when another Harbour train still stands there, and the points of both railways take account of each other (`src/sim/shared.js`).

### Harbour and Trans-Harbour

874 locals a day on four pairs of tracks: CSMT to Panvel, Wadala Road to Goregaon, Thane to Nerul, and the link from Turbhe to Vashi. The rails follow the OpenStreetMap track map, and the bridges on it: the viaduct through Sandhurst Road, the flyover of the up line at Wadala Road, the bridges either side of King's Circle, the flyover at Khar, the crossing of Thane creek before Vashi (1.9 km), the creek between Kharghar and Mansarovar, and those on the way out of Thane.

- A train between Goregaon and Panvel changes direction at Wadala Road. It has a number for each half; at the end of the first the game offers to go on with the second.
- The limit is 80 km/h, and 95 beyond Tilak Nagar since June 2024. Nothing was found about a higher one on the Trans-Harbour line.
- Which sort of rake works which train, and how many people use each station, is modelled: no list of either was found.
- Where the lines run beside another railway its tracks are there, but no trains run on them. The line to Uran is not built.
- Marathi and Hindi names of the Harbour stations are spoken by a voice of the Mac (Lekha) until the SYSPIN voice has said them.

At Kalyan the fast trains share platforms 4 to 7. Platform 4 is one way, from Mumbai; 5, 6 and 7 take trains in both directions, and for one from Mumbai platform 5 is the up fast line run the other way (`src/sim/lent.js`). The timetable books a platform; on the day (`src/sim/platforming.js`) a train that would have to wait for it is sent to an emptier one, the train nearest to the entry signal first, whether it is a local or an express. So nobody queues behind a late train at platform 4, and an express can pass it there. What counts is the waiting it saves, the running lines it has to cross, and the trains it keeps waiting itself, those of the rush direction most. Queues, faults and delays in the rush remain. Who may use which platform is as a regular passenger describes it; how the signalmen choose is modelled. The guard of the local you drive rings about 75 seconds after you stop at the latest.

At Dadar, Borivali and Vasai Road fast trains share platforms too (`src/sim/hubs.js` holds the table of all these stations): on Central at Dadar 10 and 11 away from Mumbai, 12 and 11 towards it; on Western at Dadar 4 and 5 towards Churchgate, at Borivali 5 and 6 towards Virar and 7, 8 and 6 towards Churchgate, at Vasai Road 5 and 6 towards Churchgate. A fast train due while the one before it still stands is booked at the second platform (`tools/hubs.mjs`), so the one runs in while the other loads; and on the day trains are moved as at Kalyan. Which train really uses which of these platforms is not published train by train: this is modelled.

Fifteen coaches at Dadar on Western: the island of platform 4 has room for twelve, so long trains for Churchgate are booked at 5, and at 4 only while a train that begins or ends its run stands at 5. [Free Press Journal, September 2026](https://www.freepressjournal.in/mumbai/dadar-station-platform-4-to-be-extended-for-15-coach-fast-locals-under-western-railway-expansion-plan): 15-coach fast locals use platform 5 until platform 4 is lengthened. Those away from Mumbai are booked at platform 1 when no slow train needs it, 20 of 26 on a weekday, and at 3 otherwise; platform 1 is the choice of the player this game is made for, not a published one.

A delay is handed on, and no train is taken away because of it. Those behind a train that stands still queue at the signals and run late, however long it takes; one that finds no room at its first station leaves when there is some. A local also waits for its own rake (`pairUp` in `src/sim/turnaround.js`): the train the timetable names, or else the first one from the other direction with as many coaches that ends at the same platform in good time, or elsewhere in the station where trains come in and leave at different platforms. So a late down train makes a late up train. Between Karjat and Khopoli there is one track with one platform for its trains at each end: a train is kept out while another comes towards it (`src/sim/branch.js`), or the two would face each other for ever.

In the rush the trains that run with the crowd (to Mumbai before noon, home after it) stand longer where everybody changes: Dadar most of all, also Kurla, Ghatkopar, Thane, Bandra, Andheri and Borivali (`CRUSH` in `src/sim/nodes.js`). Fast locals that are early do not race ahead to these stations either, but use up the time the timetable allows them. So they close up, and the fast lines queue on the way into Dadar. How long the stops are is modelled, not measured.

Kalyan's platforms have the length and width of their outlines on OpenStreetMap from end to end (`AS_MAPPED` in `tools/station_config.mjs`). Satellite pictures show platform 6/7 some 100 m longer towards Mumbai than the map; that part is not built, as the 5th and 6th lines join there. The points towards Mumbai lie beyond the ends of the platforms as they are drawn, and no train may cut into a platform anywhere (`tests/platformEnds.test.js`).

The tunnels between Kalwa and Mumbra have closed bores: the light fades inside, and the outside cameras stay under the roof.

The scenery of the whole run is fetched in the background while the train sets off, so the line stays complete even if the game server stops on the way. If scenery is missing all the same, the game asks again until it comes and says so on the screen. Lanes and drains under the Western line are short bridges, measured on satellite pictures (`tools/short_bridges.mjs`).

Many first trains of the day come in empty from a siding or car shed, stand at the platform, and only then become a local; many last ones go back there: Vangani, Badlapur, Ambernath, Karjat, Thakurli, Kalyan, Kalva and Vidyavihar on Central, Mumbai Central, Andheri, Goregaon, Kandivli, Dahisar, Bhayandar, Nallasopara and Virar on Western, Wadala, Goregaon, Sanpada, Belapur and Panvel on Harbour. When you choose such a train you begin on the siding and bring it in; under "Take over at" you can begin at the platform instead. The 06:15 and 08:10 from Badlapur come from Vangani and leave from platform 3; the rest is worked out from the timetable and the tracks on the map (`tools/empties`), as no list is published. CSMT, Kasara, Asangaon, Titwala and Khopoli have none: the map shows no siding there that a rake could reach.

There are no goods trains. The announcer's phrases in `public/audio/voice/real` are cut from recordings; those in `made` are computer voices put through
the same loudspeaker sound: Marathi and Hindi by the SYSPIN VITS Marathi voice ([VoiceAPI-Models](https://huggingface.co/Harshil748/VoiceAPI-Models), CC BY 4.0), English by the Mac's Indian English voice, Tara.
Every call is made in Marathi first, then Hindi, then English. The Western Railway has the words of its own announcer, taken from the second half of the first recording ("the local arriving on platform ...", then the stretches it is fast between); the Central one names the stops.
Every local is announced with the stops it makes and the longest stretches it runs through. A sentence is always in one voice: the recorded announcer wherever its words are on tape, otherwise the computer. In the Central list of stops the few names that are not on tape are computer names in `fit`, brought to the announcer's pitch, pace and echo, as long as most names of the list are recorded. In the train every stop is named before it comes, and a fast train says after each stop between which stations it does not halt. A station is only heard at your own stops. Track, motor, brake and horn sounds are worked out as you drive from speed, rail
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

1. `tools/lines.mjs`, `tools/build_net.mjs`, `tools/space_lines.mjs`, `tools/level_lines.mjs`: the running lines. `tools/harbour/trace.mjs`, `tools/harbour/build.mjs`: those of the Harbour and Trans-Harbour lines
2. `tools/platform_faces.mjs`, `tools/build_loops.mjs`, `tools/short_bridges.mjs`, `tools/ghat.mjs`: platforms, station tracks, lanes under the line and the two lines to Pune beyond Karjat
3. `tools/build_trips.mjs`, `tools/assign_platforms.mjs`: services and their platforms. What changed on the Central main line since 05.10.2024 is in `data-src/changes_2026.json`, with its sources, and put in by `tools/changes_2026.mjs`
4. `tools/yards.mjs`, `tools/yard_roads.mjs` and `tools/assign_platforms.mjs` once more: sidings, those that empty rakes run from, and their runs. `tools/yards.mjs` again, so that nothing stands on their points, and `tools/clear_points.mjs` after the next step. Then `node --max-old-space-size=6000 tools/build_world.mjs` (about 2 minutes): city and land
5. `tools/build_station_looks.mjs`: stations
6. `tools/make_voices.mjs` (macOS, ffmpeg): announcer clips. Marathi and Hindi phrases from `tools/announcer/script.mjs` have to be said beforehand with the SYSPIN models, one wav each (until then Lekha, a voice of the Mac, says them); then `tools/announcer/clear_names.py`, once, swaps slurred station names for the best take, and `tools/announcer/fit_names.mjs` fits the missing names of the Central stop lists to the recorded ones

## Checking

- `node tools/drive_all.mjs CR 0 4` drives a quarter of all Central route patterns from end to end on autopilot and reports collisions and long stops. `tools/drive_all.sh <folder>` does all of them, on all three railways.
- `node tools/shot.mjs "train=95316&auto=1" steps.mjs out/` takes pictures of the running game.
- `node tools/render_sound.mjs` writes the sound of a real stretch to a file.

Timetable data licence: `data-src/TIMETABLE_DATA_LICENSE.md`. This is an unofficial fan project, not connected with Indian Railways.
