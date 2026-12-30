# Mumbai Metro: how it is put together

The metro is a second game beside the suburban one. It shares the web page they are both reached from and nothing else:
code in `metro/src`, map tools in `metro/tools`, map data in `metro/data-src`, baked files in `public/metro`, tests in `metro/tests`.
Nothing in here may import from `src/`, and nothing in `src/` may import from here. Useful parts of the older game were copied into `metro/src/kit`.

## Space

Metres. Map: x east, y north, z up. three.js: `X = x, Y = z, Z = -y`.
A car is modelled about its own middle at rail level: +x towards the front of the train, y up, z to the right. Track gauge 1.435.

## Lines (`public/metro/net.json`, read by `sim/line.js`)

One centre line per corridor; two tracks, trains keep left. `dir = +1` runs from the first station to the last.
`line.at(s, dir, side)` gives `{x, y, z, tx, ty, grade, kind}`; `s` is metres along the centre line in either direction.
Kinds: `via` (viaduct), `ramp`, `bore` (tunnel). Stations: side platforms on viaducts, an island between the bores underground.

## Trains (`sim/rakes.js`)

Every line has its own rake: size, doors, livery, nose, speeds, motor sound. Lines not yet open carry an "expected" train.

## Modules and who calls them

| Module                                                      | Offers                                                                                                         |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `world/rake/index.js`                                       | `buildRake(rake) -> { cars: Object3D[], update(state), dispose() }`                                            |
| `world/cab/index.js`                                        | `buildCab(rake) -> { group, eye, update(state), dispose() }`, in the frame of the front car                    |
| `audio/sound.js`                                            | `class MetroSound { start(), setRake(rake), update(state), doorChime(), doors(open), horn(on), stop() }`       |
| `audio/announcer.js`                                        | `class Announcer { say(event, data) }` plays Marathi, Hindi, English in that order                             |
| `world/city.js`                                             | streams 1 km city tiles, `height(x, y)`                                                                        |
| `world/skyline/index.js`                                    | `class Skyline`: real towers and landmarks from `skyline.json`, plain bodies to 6.5 km, all parts within 950 m |
| `world/greenery.js`                                         | `class Greenery`: leafy trees, bushes, hedges and grass round the camera                                       |
| `world/hinterland.js`                                       | plain blocks where the city is too far from a line for its houses to be known                                  |
| `game/pace.js`                                              | `class Pace`: coarser pictures before jerky ones                                                               |
| `world/traffic.js`                                          | road vehicles near the camera by hour and day                                                                  |
| `world/street/index.js`                                     | `class Pavements`: people on foot, stalls, bus shelters, parked vehicles, hoardings beside the main roads      |
| `world/guideway.js`, `world/stations.js`, `world/tunnel.js` | viaduct, piers, stations, tunnels                                                                              |
| `world/stations/ways.js`                                    | places of stairs, lifts and entrances from `ways.json`; without it, those of an empty field                    |
| `sim/service.js`                                            | trains on the line by headway, peaks and day; turnbacks                                                        |

## Style

Prettier (single quotes, 170 columns), files under 800 lines, small functions, JSDoc on exports, no console.log.

## What the modules are told every frame

Rake `update({ dt, v, a, doors, night, dir, lit })`: `v` m/s, `a` m/s2, `doors` = `{ left: 0..1, right: 0..1 }` (sides as seen looking towards +x of the train),
`night` 0..1, `front` true when the +x end leads (white lamps there, red at the back), `dest` = `{ mr, en }` for the destination signs, `next` = next station name.
Cab `update({ dt, v, notch, mode, doors, next, dest, dist, clock, night, tunnel, volts, brake, alarm })`: speeds in km/h, `notch` -1..1, `mode` 'ATO' | 'ATP' | 'OFF'.
Sound `update({ dt, v, a, notch, kind, curve, grade, inside, load, station, gap, camDist })`: `kind` 'via' | 'ramp' | 'bore' | 'yard'; `inside` 'cab' | 'saloon' | 'out'.

## Pictures for checking

`node metro/tools/shot.mjs <page> <steps.mjs> <out-prefix> [w h]`. Small test pages live in `metro/tools/preview/`; never more than one run at a time per person.
