# Work sounds

Footsteps on ten kinds of ground, tools, doors and splashes for any game with people in it: 80 clips for 22 cues.

[Listen to them](https://moenarch-games.github.io/kit-effects/).

## Using it

The kit is made for [game-audio](https://github.com/moritzbrantner/game-audio). Take one of the two forms:

- **On a page:** `work-sounds.ogg.json` with the `work-sounds.<clip>.ogg` files it names, 1 MB in all. Fetch only the clips that the game plays.
- **In a native game:** `work-sounds.tar`, 5.4 MB of WAV, with `sound-manifest.json` inside. It is an [audio package](https://github.com/moritzbrantner/asset-tooling/blob/main/docs/asset-bundles.md#audio-wav-profile).

Both manifests are what `SoundManifest::from_json` reads. Every clip peaks at −3 dBFS, and the manifest's `gain_db` makes the mix. `work-sounds.descriptor.json` says for each clip which part of which recording it is.

**Steps:** play one `step.<ground>` each time a foot comes down. The [humanoid animation kit](https://github.com/moenarch-games/kit-characters/blob/main/kits/humanoid-animations.md) says when, in the `contacts` of each clip. One of the clips is picked each time and its pitch varies a little, so nobody sounds like a machine. Play a run louder than a walk.

**Work:** play one `work.…` for each blow, at the moment the catalogue's `events` name.

## Sounds

| Cue | When | What | Clips | Gain in dB |
| --- | --- | --- | ---: | ---: |
| `step.grass` | a foot comes down on grass | a soft step in grass | 2 | -12 |
| `step.leaves` | a foot comes down on leaves | dry leaves | 3 | -12 |
| `step.dirt` | a foot comes down on dirt | a boot on earth | 4 | -12 |
| `step.mud` | a foot comes down on mud | a boot in mud | 4 | -12 |
| `step.gravel` | a foot comes down on gravel | gravel under a shoe | 5 | -12 |
| `step.snow` | a foot comes down on snow | deep snow | 5 | -12 |
| `step.stone` | a foot comes down on stone | a hard heel on stone | 4 | -12 |
| `step.paving` | a foot comes down on paving | a shoe on paving | 4 | -12 |
| `step.wood` | a foot comes down on wood | leather soles on boards | 4 | -12 |
| `step.water` | a foot comes down on water | a foot in shallow water | 4 | -12 |
| `work.chop` | an axe hits a tree or a log | an axe in wood | 5 | -8 |
| `work.hammer` | a hammer hits a nail or a stake | iron on iron | 5 | -8 |
| `work.chisel` | a chisel is struck | a mallet on a chisel | 4 | -8 |
| `work.mine` | a pick hits rock | iron on stone | 5 | -8 |
| `work.dig` | a spade goes in and throws | a shovel in earth | 4 | -8 |
| `work.stone` | a stone is dropped or a wall falls | stone on stone | 3 | -8 |
| `door.open` | a door opens | a wooden door | 2 | -8 |
| `door.close` | a door closes | a wooden door falls shut | 2 | -8 |
| `door.latch` | a door is locked or will not open | a latch | 1 | -8 |
| `door.knock` | somebody knocks | knuckles on a door | 3 | -8 |
| `door.gate` | a heavy gate moves | a big wooden gate | 2 | -8 |
| `water.splash` | something falls or jumps into water | a splash | 5 | -8 |

Mono, 44.1 kHz.

## Changing it

`bun kits/work-sounds.ts` needs FFmpeg and Kenney's footsteps from asset-tooling (there: `git lfs pull --include="assets/canonical/kenney.impact-sounds*"`). It fetches the other recordings once, checks them against the checksums in [`work-sounds.ts`](work-sounds.ts), cuts and levels them, and writes each clip to `target/kits/work-sounds/review/` for listening.

## Sources

All recordings are CC0. The cutting and the mix are under this repository's licence.

| Recording | By |
| --- | --- |
| [Impact Sounds](https://kenney.nl/assets/impact-sounds) | Kenney (www.kenney.nl) |
| [40 CC0 water / splash / slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | rubberduck |
| [R11-01-Footsteps on Gravel](https://archive.org/details/Red_Library_Footsteps_3) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R10-44-Footsteps in Leaves](https://archive.org/details/Red_Library_Footsteps_2) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R10-35-Footsteps in Deep Snow](https://archive.org/details/Red_Library_Footsteps_2) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R19-19-Slow Footsteps Deep Dirt](https://archive.org/details/Red_Library_Footsteps_4) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R19-07-Footsteps on wood with Leather](https://archive.org/details/Red_Library_Footsteps_4) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R10-50-Footsteps On Hard Stone](https://archive.org/details/Red_Library_Footsteps_2) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R10-31-Walking in Water](https://archive.org/details/Red_Library_Footsteps_2) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R25-21-Muddy Footsteps with Bridle Rattles](https://archive.org/details/Red_Library_Footsteps_4) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [WOODImpt_Two people chopping a tree with axes_CS_USC](https://archive.org/details/SSE_Library_WOOD) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R08-57-Digging with Shovel](https://archive.org/details/Red_Library_Tools) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [TOOLHand_Chiseling; Striking chisel with wooden hammer_CS_USC](https://archive.org/details/SSE_Library_TOOLS) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R26-21-Metal Hand Tools on Stone](https://archive.org/details/Red_Library_Tools) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R28-41-Hammer Metal Stakes or Nails](https://archive.org/details/Red_Library_Tools) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [ROCKCrsh_Heavy stone falling onto stone_CS_USC](https://archive.org/details/SSE_Library_ROCKS) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [DOORWood_Wooden door opens and closes_CS_USC](https://archive.org/details/SSE_Library_DOORS) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [DOORWood_Light wooden door open & close_CHS_USC](https://archive.org/details/SSE_Library_DOORS) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [DOORHdwr_Short door latch_CS_USC](https://archive.org/details/SSE_Library_DOORS) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R26-04-Castle Door or Gate](https://archive.org/details/Red_Library_Doors) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R09-25-Door Knocks](https://archive.org/details/Red_Library_Doors) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
