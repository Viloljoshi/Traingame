# Sound of the metro: sources

Everything in `public/metro/audio` comes from the recordings and voices below, or is made by the code in `metro/src/audio`.

## Recordings

The public previews (mp3) of these were used. `metro/tools/sound/cut.py` cuts them: a short stretch, low and high ends trimmed, dropouts and ticks taken out, whistles and swells evened out, end joined to the beginning, one level for all.

| In the game                                                        | Stretch                            | Recording                                                                                             | Author       | Licence                                                                                 |
| ------------------------------------------------------------------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------- |
| `saloon.mp3` (rolling), `air.mp3` (ventilation)                    | 13–43 s, 96–117 s                  | [singapore-mrt1.wav](https://freesound.org/people/DrSpirograph/sounds/77093/)                         | DrSpirograph | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/): **the author must be named** |
| `cruise.mp3` (rolling)                                             | 46–84 s                            | [11 Jor Bagh metro station, Delhi](https://archive.org/details/aporee_51433_58688)                    | Piotrek Zyla | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/)            |
| `hall.mp3` (station hall)                                          | 20–46 s                            | [(-34) Rajiv Chowk Metro Station, Delhi](https://archive.org/details/aporee_52842_60374)              | Piotrek Zyla | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/)            |
| `tunnel.mp3` (rolling in a tunnel), `open.mp3`, `shut.mp3` (doors) | 96–124 s, 58.2–59.3 s, 69.5–70.2 s | [Vienna U6 Metro – Onboard & Platform Ambience](https://freesound.org/people/Marschal/sounds/835507/) | Marschal     | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)                           |
| `beside.mp3` (a train passing), `street.mp3` (traffic)             | 26–44 s, 0.5–21 s                  | [Delhi Metro Exterior](https://freesound.org/people/kalhan/sounds/620300/)                            | kalhan       | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)                           |

Line for the game's credits: "singapore-mrt1.wav" by DrSpirograph (freesound.org), CC BY 3.0, cut and filtered.

None of these is a recording of the Mumbai Metro.

## Made by the code

Motors and inverters, gears, rail gaps, flange squeal, friction brakes, compressor, tunnel pressure, rain, horn, and the chimes of the operators. The chimes are our own and copy no real one.

## Announcers

**Every voice is a computer voice.** No announcer was recorded or imitated. `metro/tools/voice/make.mjs` makes the clips with `say`, the speech program of macOS, and voices that were already on the Mac:

| Language | Voice  |                                                                     |
| -------- | ------ | ------------------------------------------------------------------- |
| Marathi  | Soumya | Apple's **Kannada** voice, given Marathi written in Kannada letters |
| Hindi    | Soumya | the same, given Hindi written in Kannada letters                    |
| English  | Tara   | Apple's Indian English voice                                        |

macOS has no Marathi voice. The Hindi one that is on this Mac (Lekha, small version) says ट and त, ड and द, ण and न, ळ and ल alike; Soumya keeps them apart. Against 80 station names spoken by a Marathi speech model, a computer comparison found the right name first for 38 of Soumya's, 27 of Geeta's (Telugu) and 23 of Lekha's. Soumya will still sound southern to a Marathi or Hindi speaker.

Apple's licence for macOS allows its system voices for personal, non-commercial use. Before the game is sold, or published in any way that goes beyond that, these clips should be replaced.

`voice.json` keeps what each clip says and how it was made, so that only changed ones are made again.
