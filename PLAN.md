# Mumbai Local Simulator: build plan

Browser game (Three.js + WebAudio, no paid assets). Everything is generated from real data or procedurally.

## Principles
1. **Real where data exists.** Rails, stations, building footprints, terrain, timetables and express timings come from data.
2. **Modelled where it doesn't.** Crowds, signal posts, delays and rake performance are models tuned to known behaviour. The README says which is which.
3. **One simulation.** Your train and every other train obey the same signals, junctions and physics, so delays emerge instead of being scripted.

## Phase 1: Data
| Layer | Source |
|---|---|
| 17 running lines (DS/US/DF/UF/5th/6th, Karjat, Kasara, Khopoli single line, Western) | OpenStreetMap track geometry, traced rail by rail |
| Local trains | Central Railway PTT (05.10.2024) and Western Railway PTT 79 (01.09.2026) via community GTFS |
| Mail/express | Listed times at CSMT, Dadar, LTT, Kalyan, Mumbai Central, Bandra T, Borivali |
| Terrain | Terrarium elevation tiles |
| Buildings, creeks, parks, roads, platforms | OpenStreetMap |

## Phase 2: Simulation core (runs without graphics, unit tested)
- Longitudinal physics: tractive effort curve, constant power region, Davis resistance, gradient, curve drag, passenger mass, brake build-up lag, wet-rail adhesion.
- 4-aspect automatic block signalling with home signals at junctions, 38 km/h yellow and 15 km/h red AWS rules, acknowledge within 4 s.
- Junction interlocking: a train crossing from slow to fast blocks the line it cuts across.
- Traffic: every timetabled local plus expresses on the 5th/6th and fast lines, driven by an AI motorman.
- Passengers: hourly demand by station and direction; peak flow to CSMT/Churchgate in the morning, reversed in the evening; crowding lengthens dwell.
- Chaos: signal failure, chain pulling, trespass, cattle, waterlogging, late expresses.

## Phase 3: World
- Streamed scenery, real rail curves, OHE masts and wires, signals, platforms, roofs, footbridges, name boards in Marathi/Hindi/English.
- Rakes: old BHEL/ICF yellow-maroon, Siemens white-purple, Bombardier, Medha, AC local; expresses with WAP-7 and Vande Bharat.
- Crowds on platforms and at the doors. Day, night, monsoon.

## Phase 4: Cab, sound, interface
- W/S combined power-brake handle, V wipers, H horn, headlight, bell, doors, cameras.
- Traction whine per rake type, joint and crossover clatter, bridge and tunnel tone, brakes, horn, rain, crowd.
- Next-station announcements in Marathi, Hindi, English.
- Timetable browser for every service, scoring, delay tracking.

## Phase 5: Order of delivery
1. Central: CSMT to Khopoli, then the Kasara branch. 2. Western: Churchgate to Virar. 3. Test drives on both, then tuning.
